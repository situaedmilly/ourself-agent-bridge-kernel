import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { CapabilityRegistry } from "../runtime/ourselfd/capability-registry.js";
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

test("policy engine fails closed when no trusted OSOS verifier and policy resolver exist", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const engine = new MetamoatPolicyEngine({ registry: value });
  const result = await engine.evaluate({ request_id: "r1" });
  assert.equal(result.decision, "DENY");
});

test("policy scope is resolved from trusted policy, not caller-supplied scope", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const root = process.cwd();
  const parameters = {};
  const request = {
    request_id: "r2", client_id: "client-a", principal_id: "principal-a",
    runtime_id: "ourselfd-test", host_id: "host-a", session_id: "session-a",
    capability_id: "repo.read", operation_id: "repo.read_file",
    target: { ref: root, path: root, follow_symlinks: false },
    parameters, parameters_digest: digest(stable(parameters)),
    nonce: "nonce-r2", issued_at: new Date(Date.now() - 1000).toISOString(),
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    execution_context: { local: true },\n    actuator_id: "actuator-a",
    scope: { allowed_roots: ["/"] },
    identity_binding: {
      client_id: "client-a", principal_id: "principal-a", runtime_id: "ourselfd-test",
      host_id: "host-a", session_id: "session-a", verified: true
    },
    authority_decision: {
      decision: "ADMIT", decision_id: "decision-r2", request_id: "r2",
      client_id: "client-a", principal_id: "principal-a", capability_id: "repo.read",
      operation_id: "repo.read_file", target_ref: root, audience: "ourselfd-test"
    }
  };
  const engine = new MetamoatPolicyEngine({
    registry: value,
    verifyAuthorityDecision: async () => true,
    resolvePolicy: async () => ({
      enabled: true,
      execution_mode: "LOCAL_ONLY",
      scope: { allowed_roots: [root], allow_symlinks: false },\n      effect: { observer_id: "observer-a", independent: true, receipt_sink_id: "receipt-store-a" }
    })
  });
  const result = await engine.evaluate(request);
  assert.equal(result.decision, "ADMIT");
  assert.equal(result.code, "POLICY_CHECKS_PASSED");
  assert.ok(result.authorization_digest);
  assert.match(result.note, /No dispatch/);
});

test("nonce replay is rejected after a successful admission evaluation", async () => {
  const value = await registry();
  value.setAvailability("repo.read", true);
  const root = process.cwd();
  const parameters = {};
  const request = {
    request_id: "r3", client_id: "client-a", principal_id: "principal-a",
    runtime_id: "ourselfd-test", host_id: "host-a", session_id: "session-a",
    capability_id: "repo.read", operation_id: "repo.read_file",
    target: { ref: root, path: root, follow_symlinks: false },
    parameters, parameters_digest: digest(stable(parameters)),
    nonce: "nonce-replay", issued_at: new Date(Date.now() - 1000).toISOString(),
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    execution_context: { local: true },
    identity_binding: {
      client_id: "client-a", principal_id: "principal-a", runtime_id: "ourselfd-test",
      host_id: "host-a", session_id: "session-a", verified: true
    },
    authority_decision: {
      decision: "ADMIT", decision_id: "decision-r3", request_id: "r3",
      client_id: "client-a", principal_id: "principal-a", capability_id: "repo.read",
      operation_id: "repo.read_file", target_ref: root, audience: "ourselfd-test"
    }
  };
  const engine = new MetamoatPolicyEngine({
    registry: value,
    verifyAuthorityDecision: async () => true,
    consumeNonce: async ({ nonce }) => { if (globalThis.__usedNonces?.has(nonce)) return false; globalThis.__usedNonces ||= new Set(); globalThis.__usedNonces.add(nonce); return true; },\n    resolvePolicy: async () => ({ enabled: true, execution_mode: "LOCAL_ONLY", scope: { allowed_roots: [root] }, effect: { observer_id: "observer-a", independent: true, receipt_sink_id: "receipt-store-a" } })
  });
  assert.equal((await engine.evaluate(request)).decision, "ADMIT");
  const replay = await engine.evaluate(request);
  assert.equal(replay.decision, "DENY");
  assert.equal(replay.code, "NONCE_REPLAY");
});
