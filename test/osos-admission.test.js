import test from "node:test";
import assert from "node:assert/strict";
import {
  createHash,
  generateKeyPairSync,
  sign
} from "node:crypto";
import {
  OsosAdmissionError,
  parsePinnedOsosTrustRegistry,
  verifyOsosAdmission
} from "../runtime/ourselfd/osos-admission.js";
import { buildOsosAdmissionRequest } from "../runtime/selfmcp/admission-request.js";

const NOW = Date.parse("2026-12-03T22:00:00.000Z");
const AUDIENCE = "ourselfd.sel mcp";
const canonical = value => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
};
const hash = value => createHash("sha256").update(value).digest("hex");

function fixture({ decision = "ADMIT", overrides = {} } = {}) {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const request = {
    requestId: "550e8400-e29b-41d4-a716-446655440000",
    clientId: "client-installation-001",
    principalId: "principal-fixture-001",
    capabilityId: "repo.status",
    operationId: "git_status",
    targetRef: "repo-ourself-core",
    argumentsDigest: hash("canonical-empty-arguments"),
    audience: "ourselfd.sel-mcp",
    policyVersion: "1.0.0",
    requestedAt: "2026-12-03T22:00:00.000Z",
    idempotencyKey: "idem-001",
    contextRefs: ["policy-fixture-001", "workspace-fixture-001"]
  };
  const registry = {
    schemaVersion: 1,
    registryId: "OSOS_ADMISSION_TRUST_REGISTRY",
    defaultDecision: "DENY",
    issuers: [{
      issuer: "osos-test-fixture-issuer",
      keyId: "fixture-key-001",
      algorithm: "Ed25519",
      publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
      enabled: true,
      validFrom: "2026-12-01T00:00:00.000Z",
      validUntil: "2027-12-01T00:00:00.000Z",
      revokedAt: null,
      allowedPrincipals: [request.principalId],
      allowedAudiences: [request.audience],
      allowedCapabilities: [request.capabilityId],
      allowedOperations: [request.operationId]
    }]
  };
  const registryBytes = JSON.stringify(registry);
  const pinnedRegistry = parsePinnedOsosTrustRegistry({
    registryBytes,
    expectedSha256: hash(registryBytes)
  });
  const envelope = {
    algorithm: "Ed25519",
    issuer: "osos-test-fixture-issuer",
    argumentsDigest: request.argumentsDigest,
    audience: request.audience,
    capabilityId: request.capabilityId,
    clientId: request.clientId,
    contextRefsDigest: hash(canonical(request.contextRefs)),
    decision,
    decisionId: "decision-fixture-001",
    expiresAt: "2026-12-03T22:01:00.000Z",
    idempotencyKey: request.idempotencyKey,
    issuedAt: "2026-12-03T22:00:00.000Z",
    jti: "jti-fixture-001",
    keyId: "fixture-key-001",
    notBefore: "2026-12-03T22:00:00.000Z",
    operationId: request.operationId,
    policyVersion: request.policyVersion,
    principalId: request.principalId,
    requestId: request.requestId,
    targetRef: request.targetRef,
    ...overrides
  };
  const signature = sign(null, Buffer.from(canonical(envelope)), privateKey).toString("base64url");
  const decisionEnvelope = { ...envelope, signature };
  const consumed = new Set();
  const options = {
    request,
    decisionEnvelope,
    pinnedRegistry,
    audience: request.audience,
    acceptedPolicyVersions: ["1.0.0"],
    maxDecisionLifetimeMs: 120_000,
    maxClockSkewMs: 5_000,
    now: () => NOW,
    getRevocationStatus: async () => ({ keyRevoked: false, decisionRevoked: false, policyVersionAccepted: true }),
    consumeJti: async ({ jti, idempotencyKey }) => {
      const key = jti + ":" + idempotencyKey;
      if (consumed.has(key)) return false;
      consumed.add(key);
      return true;
    }
  };
  return { request, envelope, decisionEnvelope, pinnedRegistry, options };
}

async function expectCode(promise, code) {
  await assert.rejects(promise, error =>
    error instanceof OsosAdmissionError && error.code === code
  );
}

test("verifies an exact OSOS ADMIT envelope without actuating", async () => {
  const { options } = fixture();
  const result = await verifyOsosAdmission(options);
  assert.equal(result.status, "ADMITTED");
  assert.equal(result.admitted, true);
  assert.equal(result.signatureVerified, true);
  assert.equal(result.revocationChecked, true);
  assert.equal(result.replayConsumed, true);
  assert.equal(result.actuationPerformed, false);
});

test("a correctly signed DENY is valid evidence but never admission", async () => {
  const { options } = fixture({ decision: "DENY" });
  const result = await verifyOsosAdmission(options);
  assert.equal(result.status, "DENIED");
  assert.equal(result.admitted, false);
  assert.equal(result.actuationPerformed, false);
});

test("rejects a request-scope substitution", async () => {
  const { options } = fixture();
  options.request = { ...options.request, targetRef: "another-repository" };
  await expectCode(verifyOsosAdmission(options), "OSOS_DECISION_SCOPE_MISMATCH:targetRef");
});

test("rejects a modified signed decision payload", async () => {
  const { options } = fixture();
  options.decisionEnvelope = { ...options.decisionEnvelope, operationId: "another-operation" };
  await expectCode(verifyOsosAdmission(options), "OSOS_DECISION_SCOPE_MISMATCH:operationId");
});

test("rejects a missing independent registry pin", async () => {
  const { options } = fixture();
  options.pinnedRegistry = { registry: options.pinnedRegistry.registry };
  await expectCode(verifyOsosAdmission(options), "OSOS_TRUST_REGISTRY_NOT_PINNED");
});

test("rejects an unpinned registry byte stream", () => {
  const { pinnedRegistry } = fixture();
  assert.throws(() => parsePinnedOsosTrustRegistry({
    registryBytes: JSON.stringify(pinnedRegistry.registry),
    expectedSha256: "0".repeat(64)
  }), error => error.code === "OSOS_TRUST_REGISTRY_PIN_MISMATCH");
});

test("rejects a missing OSOS issuer", async () => {
  const { options } = fixture();
  options.decisionEnvelope = { ...options.decisionEnvelope, issuer: "unknown-issuer" };
  await expectCode(verifyOsosAdmission(options), "OSOS_TRUSTED_ISSUER_NOT_FOUND");
});

test("rejects a policy version outside the accepted set", async () => {
  const { options } = fixture();
  options.acceptedPolicyVersions = ["2.0.0"];
  await expectCode(verifyOsosAdmission(options), "OSOS_POLICY_VERSION_NOT_ACCEPTED");
});

test("rejects an expired decision", async () => {
  const { options } = fixture();
  options.decisionEnvelope = {
    ...options.decisionEnvelope,
    expiresAt: "2026-12-03T21:59:00.000Z"
  };
  await expectCode(verifyOsosAdmission(options), "OSOS_DECISION_TIME_WINDOW_INVALID");
});

test("fails closed when current OSOS revocation state cannot be contacted", async () => {
  const { options } = fixture();
  options.getRevocationStatus = async () => { throw new Error("unavailable"); };
  await expectCode(verifyOsosAdmission(options), "OSOS_REVOCATION_STATUS_UNAVAILABLE");
});

test("rejects a revoked decision", async () => {
  const { options } = fixture();
  options.getRevocationStatus = async () => ({ keyRevoked: false, decisionRevoked: true, policyVersionAccepted: true });
  await expectCode(verifyOsosAdmission(options), "OSOS_DECISION_REVOKED");
});

test("fails closed when atomic replay storage is unavailable", async () => {
  const { options } = fixture();
  options.consumeJti = async () => { throw new Error("unavailable"); };
  await expectCode(verifyOsosAdmission(options), "OSOS_REPLAY_STORE_UNAVAILABLE");
});

test("rejects a replayed JTI or conflicting idempotency reuse", async () => {
  const { options } = fixture();
  await verifyOsosAdmission(options);
  await expectCode(verifyOsosAdmission(options), "OSOS_DECISION_REPLAY_OR_IDEMPOTENCY_CONFLICT");
});

test("requires revocation and atomic replay interfaces", async () => {
  const { options } = fixture();
  delete options.getRevocationStatus;
  await expectCode(verifyOsosAdmission(options), "OSOS_VERIFIER_CONFIGURATION_INCOMPLETE");
});

test("rejects an issuer key whose registered scope excludes the principal", async () => {
  const { options, pinnedRegistry } = fixture();
  const registry = structuredClone(pinnedRegistry.registry);
  registry.issuers[0].allowedPrincipals = ["some-other-principal"];
  const registryBytes = JSON.stringify(registry);
  options.pinnedRegistry = parsePinnedOsosTrustRegistry({
    registryBytes,
    expectedSha256: hash(registryBytes)
  });
  await expectCode(verifyOsosAdmission(options), "OSOS_ISSUER_NOT_AUTHORIZED_FOR_SCOPE");
});

test("rejects a tampered Ed25519 signature", async () => {
  const { options } = fixture();
  const signature = options.decisionEnvelope.signature;
  options.decisionEnvelope = {
    ...options.decisionEnvelope,
    signature: (signature[0] === "A" ? "B" : "A") + signature.slice(1)
  };
  await expectCode(verifyOsosAdmission(options), "OSOS_DECISION_SIGNATURE_INVALID");
});

test("rejects current policy-version revocation", async () => {
  const { options } = fixture();
  options.getRevocationStatus = async () => ({
    keyRevoked: false,
    decisionRevoked: false,
    policyVersionAccepted: false
  });
  await expectCode(verifyOsosAdmission(options), "OSOS_POLICY_VERSION_REVOKED");
});

test("an empty default-deny registry is valid structure but cannot admit an issuer", async () => {
  const { options, pinnedRegistry } = fixture();
  const empty = { ...pinnedRegistry.registry, issuers: [] };
  const bytes = JSON.stringify(empty);
  options.pinnedRegistry = parsePinnedOsosTrustRegistry({
    registryBytes: bytes,
    expectedSha256: hash(bytes)
  });
  await expectCode(verifyOsosAdmission(options), "OSOS_TRUSTED_ISSUER_NOT_FOUND");
});

test("pinned registry object cannot be replaced by a caller-created object", async () => {
  const { options } = fixture();
  options.pinnedRegistry = {
    registry: options.pinnedRegistry.registry,
    registrySha256: options.pinnedRegistry.registrySha256
  };
  await expectCode(verifyOsosAdmission(options), "OSOS_TRUST_REGISTRY_NOT_PINNED");
});

test("admission request builder derives client and principal only from authenticated server identity", () => {
  const request = buildOsosAdmissionRequest({
    authenticatedClient: { clientId: "registered-client-001", principal: "registered-principal-001" },
    capabilityId: "repo.status",
    operationId: "git_status",
    targetRef: "repo-ourself-core",
    arguments: {},
    audience: "ourselfd.sel-mcp",
    policyVersion: "1.0.0",
    idempotencyKey: "retry-001",
    contextRefs: ["policy-001"],
    requestedAt: () => "2026-12-03T22:00:00.000Z"
  });
  assert.equal(request.clientId, "registered-client-001");
  assert.equal(request.principalId, "registered-principal-001");
  assert.equal(request.argumentsDigest, hash("{}"));
  assert.match(request.requestId, /^[0-9a-f-]{36}$/);
  assert.equal(Object.hasOwn(request, "callerPrincipal"), false);
  assert.equal(Object.isFrozen(request), true);
  assert.equal(Object.isFrozen(request.contextRefs), true);
});

test("admission request builder rejects absent authenticated identity", () => {
  assert.throws(() => buildOsosAdmissionRequest({
    authenticatedClient: { clientId: "registered-client-001" },
    capabilityId: "repo.status",
    operationId: "git_status",
    targetRef: "repo-ourself-core",
    arguments: {},
    audience: "ourselfd.sel-mcp",
    policyVersion: "1.0.0",
    idempotencyKey: "retry-001",
    contextRefs: []
  }), error => error.code === "OSOS_ADMISSION_REQUEST_INVALID");
});


test("rejects a decision issued before the corresponding request beyond clock skew", async () => {
  const { options } = fixture({
    overrides: { issuedAt: "2026-12-03T21:59:00.000Z" }
  });
  await expectCode(verifyOsosAdmission(options), "OSOS_DECISION_TIME_WINDOW_INVALID");
});

test("rejects verifier configuration that weakens the fixed temporal ceilings", async () => {
  const { options } = fixture();
  options.maxDecisionLifetimeMs = 300_001;
  await expectCode(verifyOsosAdmission(options), "OSOS_VERIFIER_CONFIGURATION_INCOMPLETE");
});
