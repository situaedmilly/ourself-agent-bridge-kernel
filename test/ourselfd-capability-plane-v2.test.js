import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { CapabilityRegistry, CapabilityLifecycle } from "../runtime/ourselfd/capability-registry.js";
import { MetamoatPolicyEngine } from "../runtime/ourselfd/metamoat-policy-engine.js";

const digest = (value) => crypto.createHash("sha256").update(value).digest("hex");
const stable = (value) => {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(",")}}`;
  return JSON.stringify(value);
};

async function registry() {
  const value = new CapabilityRegistry();
  await value.load();
  return value;
}

function requestFixture(requestId, nonce, root) {
  const parameters = {};
  return {
    request_id: requestId, client_id: "client-a", principal_id: "principal-a",
    runtime_id: "ourselfd-test", host_id: "host-a", session_id: "session-a",
    capability_id: "repo.read", operation_id: "repo.read_file",
    target: { ref: root, path: root, follow_symlinks: false },
    parameters, parameters_digest: digest(stable(parameters)),
    nonce, issued_at: new Date(Date.now() - 1000).toISOString(),
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    execution_context: { local: true }, actuator_id: "actuator-a",
    scope: { allowed_roots: ["/"] },
    identity_binding: {
      client_id: "client-a", principal_id: "principal-a", runtime_id: "ourselfd-test",
      host_id: "host-a", session_id: "session-a", actuator_id: "actuator-a"
    },
    authority_decision: {
      decision: "ADMIT",
      decision_id: `decision-${requestId}`,
      jti: `jti-${requestId}`,
      issued_at: new Date(Date.now() - 1000).toISOString(),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
      request_id: requestId,
      client_id: "client-a",
      principal_id: "principal-a",
      capability_id: "repo.read",
      operation_id: "repo.read_file",
      target_ref: root,
      target_digest: digest(stable({ ref: root, path: root, follow_symlinks: false })),
      parameters_digest: digest(stable(parameters)),
      runtime_id: "ourselfd-test",
      host_id: "host-a",
      audience: "ourselfd-test"
    }
  };
}

function policyEngine(value, usedNonces = new Set()) {
  return new MetamoatPolicyEngine({
    registry: value,
    verifyIdentityBinding: async () => true,
    verifyAuthorityDecision: async () => true,
    consumeNonce: async ({ nonce, decision_jti }) => {
      if (usedNonces.has(nonce) || usedNonces.has(decision_jti)) return false;
      usedNonces.add(nonce);
      usedNonces.add(decision_jti);
      return true;
    },
    resolvePolicy: async () => ({
      enabled: true,
      execution_mode: "LOCAL_ONLY",
      scope: { allowed_roots: [process.cwd()], allow_symlinks: false },
      effect: { observer_id: "observer-a", independent: true, receipt_sink_id: "receipt-store-a" }
    })
  });
}

test("registry declares all ecosystem capability families without enabling high-impact execution", async () => {
  const value = await registry();
  const ids = value.list().map((item) => item.id);
  for (const id of [
    "shell.execute","process.start","process.stop","repo.read","repo.write","repo.commit","repo.diff",
    "file.read","file.write","file.delete","filesystem.inspect","filesystem.manage","network.connect",
    "service.manage","local.witness.create"
  ]) assert.ok(ids.includes(id), `missing ${id}`);
  assert.equal(value.get("shell.execute").runtime.mode, "DISABLED");
  assert.equal(value.get("file.delete").runtime.mode, "DISABLED");
  assert.equal(value.get("local.witness.create").runtime.adapter_id, "CREATE_LOCAL_WITNESS");
  assert.equal(value.get("local.witness.create").runtime.available, false);
});

test("policy engine fails closed when trusted OSOS and identity dependencies are absent", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const engine = new MetamoatPolicyEngine({ registry: value });
  const result = await engine.evaluate({ request_id: "r1" });
  assert.equal(result.decision, "DENY");
});

test("policy scope comes from trusted policy, not caller-supplied scope", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const engine = policyEngine(value);
  const result = await engine.evaluate(requestFixture("r2", "nonce-r2", process.cwd()));
  assert.equal(result.decision, "ADMIT");
  assert.equal(result.code, "POLICY_CHECKS_PASSED");
  assert.ok(result.authorization_digest);
  assert.match(result.note, /No dispatch/);
});

test("nonce replay is rejected after a successful admission evaluation", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const engine = policyEngine(value);
  const request = requestFixture("r3", "nonce-replay", process.cwd());
  assert.equal((await engine.evaluate(request)).decision, "ADMIT");
  const replay = await engine.evaluate(request);
  assert.equal(replay.decision, "DENY");
  assert.equal(replay.code, "NONCE_REPLAY_OR_LEDGER_UNAVAILABLE");
});

test("capability lifecycle rejects skipped states and requires evidence at every transition", () => {
  const lifecycle = new CapabilityLifecycle({ capabilityId: "repo.read", requestId: "lifecycle-1" });
  assert.throws(() => lifecycle.advance("AVAILABLE", { health: "ok" }), /LIFECYCLE_TRANSITION_INVALID/);
  assert.throws(() => lifecycle.advance("CONFIGURED", {}), /LIFECYCLE_EVIDENCE_REQUIRED/);
  lifecycle.advance("CONFIGURED", { schema_digest: "abc" });
  lifecycle.advance("AVAILABLE", { actuator_health: "READY" });
  assert.equal(lifecycle.snapshot().state, "AVAILABLE");
  assert.throws(() => lifecycle.advance("ACTUATED", { receipt: "x" }), /LIFECYCLE_TRANSITION_INVALID/);
});

test("registry overrides cannot elevate a capability above its declared default ceiling", async () => {
  const value = new CapabilityRegistry({ overrides: { "shell.execute": { mode: "LOCAL_ONLY" } } });
  await assert.rejects(() => value.load(), /CAPABILITY_MODE_EXCEEDS_DEFAULT_CEILING/);
});

test("disabled capabilities cannot be marked available", async () => {
  const value = await registry();
  assert.throws(() => value.setAvailability("shell.execute", true), /DISABLED_CAPABILITY_CANNOT_BE_AVAILABLE/);
});

test("trusted policy cannot elevate a capability above its registry mode", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const engine = new MetamoatPolicyEngine({
    registry: value,
    verifyIdentityBinding: async () => true,
    verifyAuthorityDecision: async () => true,
    consumeNonce: async () => true,
    resolvePolicy: async () => ({
      enabled: true,
      execution_mode: "REMOTE_WITH_ADMISSION",
      scope: { allowed_roots: [process.cwd()], allow_symlinks: false },
      effect: { observer_id: "observer-a", independent: true, receipt_sink_id: "receipt-store-a" }
    })
  });
  const request = requestFixture("r4", "nonce-r4", process.cwd());
  assert.equal((await engine.evaluate(request)).code, "POLICY_MODE_EXCEEDS_REGISTRY_CEILING");
});

test("OSOS decision must bind the complete target and parameters", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const engine = policyEngine(value);
  const request = requestFixture("r5", "nonce-r5", process.cwd());
  request.target.path = process.cwd() + "/different-target";
  assert.equal((await engine.evaluate(request)).code, "OSOS_DECISION_SCOPE_MISMATCH");
});
