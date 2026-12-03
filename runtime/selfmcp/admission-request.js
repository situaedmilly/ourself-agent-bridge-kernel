import { createHash, randomUUID } from "node:crypto";

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,127}$/;
const validIdentifier = value => typeof value === "string" && IDENTIFIER.test(value);
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const canonicalJson = value => {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("OSOS_CANONICAL_VALUE_INVALID");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) throw new TypeError("OSOS_CANONICAL_VALUE_INVALID");
  return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonicalJson(value[key])).join(",") + "}";
};
const sha256 = value => createHash("sha256").update(value).digest("hex");

export function buildOsosAdmissionRequest({
  authenticatedClient,
  capabilityId,
  operationId,
  targetRef,
  arguments: operationArguments,
  audience,
  policyVersion,
  idempotencyKey,
  contextRefs,
  requestedAt = () => new Date().toISOString()
}) {
  if (!isRecord(authenticatedClient) ||
      !validIdentifier(authenticatedClient.clientId) ||
      !validIdentifier(authenticatedClient.principal) ||
      !isRecord(operationArguments) ||
      !validIdentifier(capabilityId) ||
      !validIdentifier(operationId) ||
      !validIdentifier(targetRef) ||
      !validIdentifier(audience) ||
      !validIdentifier(policyVersion) ||
      !validIdentifier(idempotencyKey) ||
      !Array.isArray(contextRefs) ||
      contextRefs.some(ref => !validIdentifier(ref)) ||
      new Set(contextRefs).size !== contextRefs.length ||
      typeof requestedAt !== "function") {
    throw Object.assign(new Error("OSOS_ADMISSION_REQUEST_INVALID"), { code: "OSOS_ADMISSION_REQUEST_INVALID", status: 400 });
  }
  const requestTime = requestedAt();
  if (typeof requestTime !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(requestTime) || !Number.isFinite(Date.parse(requestTime))) throw new Error("OSOS_ADMISSION_REQUEST_INVALID");
  const request = {
    requestId: randomUUID(),
    clientId: authenticatedClient.clientId,
    principalId: authenticatedClient.principal,
    capabilityId,
    operationId,
    targetRef,
    argumentsDigest: sha256(canonicalJson(operationArguments)),
    audience,
    policyVersion,
    requestedAt: requestTime,
    idempotencyKey,
    contextRefs: Object.freeze([...contextRefs])
  };
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(request.requestId) || !/^[0-9a-f]{64}$/.test(request.argumentsDigest)) throw new Error("OSOS_ADMISSION_REQUEST_INVALID");
  return Object.freeze(request);
}

