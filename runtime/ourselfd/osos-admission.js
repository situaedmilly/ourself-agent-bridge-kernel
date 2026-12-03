import {
  createHash,
  createPublicKey,
  verify as verifySignature
} from "node:crypto";

const REGISTRY_ID = "OSOS_ADMISSION_TRUST_REGISTRY";
const PINNED_REGISTRY = Symbol("pinned-osos-trust-registry");
const REGISTRY_KEYS = ["defaultDecision", "issuers", "registryId", "schemaVersion"];
const ISSUER_KEYS = [
  "allowedAudiences", "allowedCapabilities", "allowedOperations",
  "allowedPrincipals", "algorithm", "enabled", "issuer", "keyId",
  "publicKeyPem", "revokedAt", "validFrom", "validUntil"
].sort();
const REQUEST_KEYS = [
  "argumentsDigest", "audience", "capabilityId", "clientId", "contextRefs",
  "idempotencyKey", "operationId", "policyVersion", "principalId",
  "requestId", "requestedAt", "targetRef"
].sort();
const DECISION_KEYS = [
  "algorithm", "argumentsDigest", "audience", "capabilityId", "clientId",
  "contextRefsDigest", "decision", "decisionId", "expiresAt", "idempotencyKey",
  "issuedAt", "jti", "keyId", "notBefore", "operationId", "policyVersion",
  "issuer", "principalId", "requestId", "signature", "targetRef"
].sort();
const HEX_256 = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/;
const BASE64URL_SIGNATURE = /^[A-Za-z0-9_-]{86}$/;

export class OsosAdmissionError extends Error {
  constructor(code, status = 403) {
    super(code);
    this.name = "OsosAdmissionError";
    this.code = code;
    this.status = status;
  }
}

function deny(code, status = 403) {
  throw new OsosAdmissionError(code, status);
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype;
}

function exactKeys(value, expected) {
  return isRecord(value) &&
    Object.keys(value).sort().join("\0") === [...expected].sort().join("\0");
}

function canonicalJson(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) deny("OSOS_CANONICAL_VALUE_INVALID", 400);
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (!isRecord(value)) deny("OSOS_CANONICAL_VALUE_INVALID", 400);
  return "{" + Object.keys(value).sort().map(key =>
    JSON.stringify(key) + ":" + canonicalJson(value[key])
  ).join(",") + "}";
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function parseTime(value, code) {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) {
    deny(code, 400);
  }
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 19) !== value.slice(0, 19)) {
    deny(code, 400);
  }
  return parsed;
}

function validIdentifier(value) {
  return typeof value === "string" && IDENTIFIER.test(value);
}


function validateRequest(request) {
  if (!exactKeys(request, REQUEST_KEYS)) deny("OSOS_ADMISSION_REQUEST_INVALID", 400);
  for (const field of [
    "requestId", "clientId", "principalId", "capabilityId",
    "operationId", "targetRef", "audience", "policyVersion", "idempotencyKey"
  ]) {
    if (!validIdentifier(request[field])) deny("OSOS_ADMISSION_REQUEST_INVALID", 400);
  }
  if (!UUID.test(request.requestId) || !HEX_256.test(request.argumentsDigest ?? "")) deny("OSOS_ADMISSION_REQUEST_INVALID", 400);
  if (!Array.isArray(request.contextRefs) ||
      request.contextRefs.some(ref => !validIdentifier(ref)) ||
      new Set(request.contextRefs).size !== request.contextRefs.length) {
    deny("OSOS_ADMISSION_REQUEST_INVALID", 400);
  }
  parseTime(request.requestedAt, "OSOS_ADMISSION_REQUEST_INVALID");
}

function validateRegistry(registry) {
  if (!exactKeys(registry, REGISTRY_KEYS) ||
      registry.schemaVersion !== 1 ||
      registry.registryId !== REGISTRY_ID ||
      registry.defaultDecision !== "DENY" ||
      !Array.isArray(registry.issuers)) {
    deny("OSOS_TRUST_REGISTRY_INVALID", 503);
  }
  const ids = new Set();
  for (const issuer of registry.issuers) {
    if (!exactKeys(issuer, ISSUER_KEYS) ||
        !validIdentifier(issuer.issuer) ||
        !validIdentifier(issuer.keyId) ||
        issuer.algorithm !== "Ed25519" ||
        typeof issuer.publicKeyPem !== "string" ||
        !issuer.publicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----") ||
        typeof issuer.enabled !== "boolean" ||
        !Array.isArray(issuer.allowedPrincipals) ||
        !Array.isArray(issuer.allowedAudiences) ||
        !Array.isArray(issuer.allowedCapabilities) ||
        !Array.isArray(issuer.allowedOperations) ||
        [...issuer.allowedPrincipals, ...issuer.allowedAudiences,
          ...issuer.allowedCapabilities, ...issuer.allowedOperations].some(x => !validIdentifier(x)) ||
        [issuer.allowedPrincipals, issuer.allowedAudiences,
          issuer.allowedCapabilities, issuer.allowedOperations].some(xs => new Set(xs).size !== xs.length) ||
        typeof issuer.validFrom !== "string" ||
        typeof issuer.validUntil !== "string" ||
        !(issuer.revokedAt === null || typeof issuer.revokedAt === "string")) {
      deny("OSOS_TRUST_REGISTRY_INVALID", 503);
    }
    const unique = issuer.issuer + "\0" + issuer.keyId;
    if (ids.has(unique)) deny("OSOS_TRUST_REGISTRY_INVALID", 503);
    ids.add(unique);
    parseTime(issuer.validFrom, "OSOS_TRUST_REGISTRY_INVALID");
    parseTime(issuer.validUntil, "OSOS_TRUST_REGISTRY_INVALID");
    if (issuer.revokedAt !== null) parseTime(issuer.revokedAt, "OSOS_TRUST_REGISTRY_INVALID");
  }
}

export function parsePinnedOsosTrustRegistry({ registryBytes, expectedSha256 }) {
  if (typeof registryBytes !== "string" && !Buffer.isBuffer(registryBytes)) {
    deny("OSOS_TRUST_REGISTRY_UNAVAILABLE", 503);
  }
  if (!HEX_256.test(expectedSha256 ?? "")) deny("OSOS_TRUST_REGISTRY_PIN_MISSING", 503);
  const bytes = Buffer.isBuffer(registryBytes) ? registryBytes : Buffer.from(registryBytes, "utf8");
  if (sha256(bytes) !== expectedSha256) deny("OSOS_TRUST_REGISTRY_PIN_MISMATCH", 503);
  let registry;
  try {
    registry = JSON.parse(bytes.toString("utf8"));
  } catch {
    deny("OSOS_TRUST_REGISTRY_INVALID", 503);
  }
  validateRegistry(registry);
  return Object.freeze({ [PINNED_REGISTRY]: true, registry: deepFreeze(registry), registrySha256: expectedSha256 });
}

function validateDecisionEnvelope(envelope) {
  if (!exactKeys(envelope, DECISION_KEYS) ||
      !validIdentifier(envelope.issuer) ||
      !validIdentifier(envelope.decisionId) ||
      !["ADMIT", "DENY"].includes(envelope.decision) ||
      !UUID.test(envelope.requestId ?? "") ||
      !validIdentifier(envelope.clientId) ||
      !validIdentifier(envelope.principalId) ||
      !validIdentifier(envelope.capabilityId) ||
      !validIdentifier(envelope.operationId) ||
      !validIdentifier(envelope.targetRef) ||
      !validIdentifier(envelope.audience) ||
      !validIdentifier(envelope.policyVersion) ||
      !validIdentifier(envelope.idempotencyKey) ||
      !validIdentifier(envelope.jti) ||
      !validIdentifier(envelope.keyId) ||
      envelope.algorithm !== "Ed25519" ||
      !HEX_256.test(envelope.argumentsDigest ?? "") ||
      !HEX_256.test(envelope.contextRefsDigest ?? "") ||
      !BASE64URL_SIGNATURE.test(envelope.signature)) {
    deny("OSOS_DECISION_ENVELOPE_INVALID", 400);
  }
  return {
    issuedAt: parseTime(envelope.issuedAt, "OSOS_DECISION_TIME_INVALID"),
    notBefore: parseTime(envelope.notBefore, "OSOS_DECISION_TIME_INVALID"),
    expiresAt: parseTime(envelope.expiresAt, "OSOS_DECISION_TIME_INVALID")
  };
}

function assertExactRequestBinding(request, envelope) {
  const fields = [
    "requestId", "clientId", "principalId", "capabilityId", "operationId",
    "targetRef", "argumentsDigest", "audience", "policyVersion", "idempotencyKey"
  ];
  for (const field of fields) {
    if (request[field] !== envelope[field]) {
      deny("OSOS_DECISION_SCOPE_MISMATCH:" + field);
    }
  }
  const contextRefsDigest = sha256(canonicalJson(request.contextRefs));
  if (contextRefsDigest !== envelope.contextRefsDigest) {
    deny("OSOS_DECISION_SCOPE_MISMATCH:contextRefs");
  }
}

export async function verifyOsosAdmission({
  request,
  decisionEnvelope,
  pinnedRegistry,
  audience,
  acceptedPolicyVersions,
  maxDecisionLifetimeMs,
  maxClockSkewMs,
  getRevocationStatus,
  consumeJti,
  now = () => Date.now()
}) {
  validateRequest(request);
  if (!pinnedRegistry?.[PINNED_REGISTRY] || !pinnedRegistry.registry || !HEX_256.test(pinnedRegistry.registrySha256 ?? "")) {
    deny("OSOS_TRUST_REGISTRY_NOT_PINNED", 503);
  }
  validateRegistry(pinnedRegistry.registry);
  if (typeof audience !== "string" || !validIdentifier(audience) ||
      typeof maxDecisionLifetimeMs !== "number" || maxDecisionLifetimeMs <= 0 || maxDecisionLifetimeMs > 300_000 ||
      typeof maxClockSkewMs !== "number" || maxClockSkewMs < 0 || maxClockSkewMs > 30_000 ||
      !Array.isArray(acceptedPolicyVersions) ||
      typeof getRevocationStatus !== "function" ||
      typeof consumeJti !== "function") {
    deny("OSOS_VERIFIER_CONFIGURATION_INCOMPLETE", 503);
  }
  const times = validateDecisionEnvelope(decisionEnvelope);
  assertExactRequestBinding(request, decisionEnvelope);
  if (decisionEnvelope.audience !== audience) deny("OSOS_DECISION_AUDIENCE_MISMATCH");
  if (!acceptedPolicyVersions.includes(decisionEnvelope.policyVersion)) {
    deny("OSOS_POLICY_VERSION_NOT_ACCEPTED");
  }

  const current = now();
  if (!Number.isFinite(current)) deny("OSOS_VERIFIER_CLOCK_INVALID", 503);
  const requestTime = parseTime(request.requestedAt, "OSOS_ADMISSION_REQUEST_INVALID");
  if (times.issuedAt > current + maxClockSkewMs ||
      times.notBefore > current + maxClockSkewMs ||
      times.expiresAt <= current - maxClockSkewMs ||
      times.expiresAt <= times.notBefore ||
      times.notBefore < times.issuedAt ||
      times.issuedAt < requestTime - maxClockSkewMs ||
      times.expiresAt - times.issuedAt > maxDecisionLifetimeMs ||
      requestTime > current + maxClockSkewMs) {
    deny("OSOS_DECISION_TIME_WINDOW_INVALID");
  }

  const matching = pinnedRegistry.registry.issuers.filter(entry =>
    entry.issuer === decisionEnvelope.issuer &&
    entry.keyId === decisionEnvelope.keyId
  );
  if (matching.length !== 1) deny("OSOS_TRUSTED_ISSUER_NOT_FOUND", 503);
  const issuer = matching[0];
  if (!issuer.enabled ||
      issuer.algorithm !== decisionEnvelope.algorithm ||
      !issuer.allowedPrincipals.includes(request.principalId) ||
      !issuer.allowedAudiences.includes(audience) ||
      !issuer.allowedCapabilities.includes(request.capabilityId) ||
      !issuer.allowedOperations.includes(request.operationId) ||
      parseTime(issuer.validFrom, "OSOS_TRUST_REGISTRY_INVALID") > current ||
      parseTime(issuer.validUntil, "OSOS_TRUST_REGISTRY_INVALID") <= current ||
      (issuer.revokedAt !== null && parseTime(issuer.revokedAt, "OSOS_TRUST_REGISTRY_INVALID") <= current)) {
    deny("OSOS_ISSUER_NOT_AUTHORIZED_FOR_SCOPE", 403);
  }

  let publicKey;
  try {
    publicKey = createPublicKey(issuer.publicKeyPem);
    if (publicKey.asymmetricKeyType !== "ed25519") deny("OSOS_TRUSTED_KEY_INVALID", 503);
  } catch (error) {
    if (error instanceof OsosAdmissionError) throw error;
    deny("OSOS_TRUSTED_KEY_INVALID", 503);
  }
  const signatureBytes = Buffer.from(decisionEnvelope.signature, "base64url");
  if (signatureBytes.length !== 64 ||
      signatureBytes.toString("base64url") !== decisionEnvelope.signature) {
    deny("OSOS_DECISION_SIGNATURE_INVALID", 401);
  }
  const unsignedEnvelope = { ...decisionEnvelope };
  delete unsignedEnvelope.signature;
  let signatureValid = false;
  try {
    signatureValid = verifySignature(
      null,
      Buffer.from(canonicalJson(unsignedEnvelope), "utf8"),
      publicKey,
      signatureBytes
    );
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) deny("OSOS_DECISION_SIGNATURE_INVALID", 401);

  let revocation;
  try {
    revocation = await getRevocationStatus({
      issuer: issuer.issuer,
      keyId: issuer.keyId,
      decisionId: decisionEnvelope.decisionId,
      jti: decisionEnvelope.jti
    });
  } catch {
    deny("OSOS_REVOCATION_STATUS_UNAVAILABLE", 503);
  }
  if (!isRecord(revocation) ||
      typeof revocation.keyRevoked !== "boolean" ||
      typeof revocation.decisionRevoked !== "boolean" ||
      typeof revocation.policyVersionAccepted !== "boolean") {
    deny("OSOS_REVOCATION_STATUS_INVALID", 503);
  }
  if (revocation.keyRevoked) deny("OSOS_KEY_REVOKED");
  if (revocation.decisionRevoked) deny("OSOS_DECISION_REVOKED");
  if (!revocation.policyVersionAccepted) deny("OSOS_POLICY_VERSION_REVOKED");

  let consumed;
  try {
    consumed = await consumeJti({
      issuer: issuer.issuer,
      keyId: issuer.keyId,
      decisionId: decisionEnvelope.decisionId,
      jti: decisionEnvelope.jti,
      idempotencyKey: request.idempotencyKey
    });
  } catch {
    deny("OSOS_REPLAY_STORE_UNAVAILABLE", 503);
  }
  if (consumed !== true) deny("OSOS_DECISION_REPLAY_OR_IDEMPOTENCY_CONFLICT");

  return Object.freeze({
    status: decisionEnvelope.decision === "ADMIT" ? "ADMITTED" : "DENIED",
    admitted: decisionEnvelope.decision === "ADMIT",
    decisionId: decisionEnvelope.decisionId,
    requestId: decisionEnvelope.requestId,
    issuer: issuer.issuer,
    principalId: decisionEnvelope.principalId,
    capabilityId: decisionEnvelope.capabilityId,
    operationId: decisionEnvelope.operationId,
    targetRef: decisionEnvelope.targetRef,
    argumentsDigest: decisionEnvelope.argumentsDigest,
    audience: decisionEnvelope.audience,
    policyVersion: decisionEnvelope.policyVersion,
    keyId: decisionEnvelope.keyId,
    jti: decisionEnvelope.jti,
    registrySha256: pinnedRegistry.registrySha256,
    signatureVerified: true,
    revocationChecked: true,
    replayConsumed: true,
    actuationPerformed: false
  });
}

export function ososDecisionSourceUnavailable() {
  deny("OSOS_DECISION_SOURCE_NOT_CONFIGURED", 503);
}
