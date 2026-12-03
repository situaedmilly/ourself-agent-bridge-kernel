# SELFMCP M4 — OSOS admission interface v0.1

Status: DESIGN CONTRACT + FAIL-CLOSED VERIFIER MODULE IMPLEMENTED / OSOS SOURCE INTEGRATION NOT IMPLEMENTED / NOT AN AUTHORITY GRANT

## Purpose

Define the narrow boundary that allows independent MCP client identities to request OURSELF capability admission without SELFMCP or OURSELFd minting constitutional authority.

OSOS remains the policy authority. SELFMCP establishes authenticated transport identity. OURSELFd verifies and enforces a scoped OSOS decision before an actuator can run. The decision envelope is evidence of an OSOS-issued decision only after signature verification against a separately trusted OSOS key registry.

This document does not create principals, enroll providers, authorize a capability, or grant access.

## Trust topology

`MCP client → SELFMCP authentication → registered client/principal binding → OSOS decision request → signed OSOS decision → OURSELFd verification/replay check → bounded actuator → durable receipt → independent recontact`

Responsibilities must remain separate:

- **SELFMCP:** authenticate the client installation; derive client_id and principal_id from server-side registration; validate protocol and input schema; forward a bounded admission request.
- **OSOS:** evaluate constitutional policy and issue an allow/deny decision. Only OSOS may sign the decision.
- **OURSELFd:** verify OSOS signature, audience, scope, freshness, revocation state, and replay status; enforce the decision; invoke only the exact mapped actuator; persist the transition and receipt.
- **Actuator:** perform one named bounded operation and return an observation. It cannot widen the admission.
- **MCP provider adapter:** transport and presentation only. It cannot issue or modify admission.

## Admission request

OURSELFd must send OSOS a typed request containing:

- `request_id`: unique request correlation ID;
- `client_id`: server-derived registered client identity;
- `principal_id`: server-derived canonical principal binding;
- `capability_id`: canonical capability identifier;
- `operation_id`: exact operation identifier;
- `target_ref`: canonical bounded target, not an arbitrary path or URL;
- `arguments_digest`: digest of validated canonical arguments;
- `audience`: exact OURSELFd service identity;
- `requested_at`: UTC timestamp;
- `idempotency_key`: stable retry key for this logical request;
- `context_refs`: references to relevant policy, tenant, workspace, and precondition context.

No caller-supplied role, provider name, principal label, tool annotation, or client-provided approval string is authoritative.

## OSOS decision envelope

A signed decision must bind, at minimum:

- `issuer`: OSOS issuer identity resolved by the independently pinned registry;
- `decision_id`;
- `decision`: `ADMIT` or `DENY`;
- `request_id`;
- `client_id` and `principal_id`;
- `capability_id` and `operation_id`;
- `target_ref` and `arguments_digest`;
- `audience`;
- `policy_version`;
- `issued_at`, `not_before`, and `expires_at`;
- `jti`: globally unique decision identifier for replay detection;
- `idempotency_key`: exact request retry identity;
- `context_refs_digest`: digest of the request context reference list;
- `key_id` and signature algorithm identifier;
- `signature`.

The signature covers a deterministic canonical representation of every field except the signature itself. v0.1 should use Ed25519 with key IDs resolved only through an OSOS-controlled trust registry. A key embedded in the request, response, client configuration, or provider adapter is not a trust anchor.

The envelope is a scoped, expiring decision—not a reusable bearer capability. It cannot be transferred to another client, principal, capability, operation, target, argument set, audience, or request.

## OURSELFd verification order

OURSELFd must fail closed and preserve the rejection reason if any check fails:

1. Validate envelope shape and supported schema version.
2. Resolve `key_id` from the pinned OSOS trust registry; reject unknown, revoked, or out-of-validity keys.
3. Verify Ed25519 signature over the canonical payload.
4. Require `decision = ADMIT`.
5. Match request_id, client_id, principal_id, capability_id, operation_id, target_ref, arguments_digest, and audience exactly to the pending request.
6. Enforce not-before, expiry, and bounded clock-skew policy.
7. Check policy-version acceptance and current decision/key revocation state.
8. Atomically consume `jti` and bind it to the idempotency key; reject replay or conflicting reuse.
9. Recheck actuator availability and local preconditions.
10. Record the admission reference, then and only then invoke the exact bounded actuator.

A valid signature does not prove that an actuator ran. An ADMIT decision does not prove actuation, observation, persistence, or effect truth.

## Denial, timeout, and retry semantics

- A signed DENY is a terminal policy result for that request context.
- Missing OSOS, timeout, malformed envelope, unverifiable signature, stale policy, unknown key, replay, target drift, or uncertain decision state means no actuation.
- If OSOS times out after a request may have been accepted, recontact by request_id/idempotency_key before creating a new decision request.
- If OURSELFd times out after actuator dispatch, recontact the durable transition/receipt record before retrying.
- A retry must not create a second actuation for the same idempotency key.
- Revocation must invalidate future use of an admission; admission lifetime must be short and bounded.

## Principal registry and AgentBridge preservation

The OSOS-owned principal registry must distinguish at least:

- the existing AgentBridge principal and its existing credential path;
- each independently registered MCP client installation;
- service identities for SELFMCP and OURSELFd.

A provider label such as ChatGPT, Claude, or Gemini is metadata, not a principal. Multiple installations of one provider may require separate client identities. No new principal may be inferred from an environment variable alone.

The migration must preserve existing AgentBridge behavior and must not broaden its permissions. SELFMCP client credentials must never authenticate as AgentBridge, and the AgentBridge shared secret must never be copied into the SELFMCP registry.

## Receipt requirements (M6 dependency)

Every admitted operation must produce a receipt lineage binding:

- authenticated client_id and principal_id;
- OSOS decision_id, policy_version, key_id, and decision digest;
- canonical capability_id, operation_id, target_ref, and arguments_digest;
- request_id and idempotency_key;
- actuator identity/version;
- precondition evidence;
- actuation start/end observations and outcome;
- receipt integrity metadata and durable storage reference;
- recontact observations.

The receipt must be integrity-verifiable and independently recontactable. A plain JSON file plus standalone request/observation hashes is not a hash chain, signature, or independent witness.

## Required tests before M4 admission

- valid OSOS ADMIT for exact request scope;
- signed DENY;
- modified payload / invalid signature;
- unknown and revoked key;
- wrong audience;
- principal/client mismatch;
- capability, operation, target, or argument digest mismatch;
- expired and not-yet-valid decision;
- stale policy version;
- duplicate jti and conflicting idempotency-key reuse;
- OSOS unavailable and ambiguous timeout;
- decision revocation;
- AgentBridge regression and credential non-interchangeability;
- no actuator call on every failure path.

## Acceptance boundary

M4 is complete only when the verifier and OSOS decision interface are implemented, the tests above pass, the existing AgentBridge path is regression-tested, and a read-only end-to-end admission is witnessed with a real OSOS-issued decision.

Until then: `OSOS_ADMISSION = NOT_IMPLEMENTED`, `INDEPENDENT_MCP_ACTUATION = NOT_ADMITTED`, and `M4 = OPEN`.


## Implementation delta — 2026-12-03

A standalone verifier module now exists at runtime/ourselfd/osos-admission.js. It is deliberately not wired into the MCP actuator path because the inspected OSOS repository does not contain an admission service, principal registry, signing-key source, or revocation service.

Implemented verifier behavior:
- Validates the exact OSOS trust-registry schema and verifies the raw registry bytes against an independently supplied SHA-256 pin.
- Produces a non-forgeable, immutable in-process pinned-registry handle; a caller-created registry/hash object is rejected.
- The companion SELFMCP request builder at runtime/selfmcp/admission-request.js derives clientId and principalId only from the authenticated server-side client object. The OURSELFd verifier does not accept caller identity claims as an authority source.
- Binds request ID, client ID, principal ID, capability, operation, canonical target reference, argument digest, audience, policy version, idempotency key, and context-reference digest.
- Verifies Ed25519 over a deterministic key-sorted JSON representation.
- Checks issuer scope, key validity, expiry, not-before, bounded lifetime, audience, accepted policy version, current key/decision/policy revocation, and atomic JTI/idempotency consumption.
- Returns a verified decision result with actuationPerformed=false; this module does not actuate.

The wire representation uses camelCase fields. issuer and idempotencyKey are explicitly included in the signed decision envelope. contextRefsDigest binds the request contextRefs array. The decision issuedAt must not predate requestedAt beyond the configured clock-skew allowance.

getRevocationStatus must return current booleans keyRevoked, decisionRevoked, and policyVersionAccepted. consumeJti must provide an atomic, durable one-time consume operation that rejects JTI replay and conflicting idempotency reuse. Missing callbacks fail closed.

### Test evidence

test/osos-admission.test.js uses a newly generated ephemeral Ed25519 key pair in process memory only. It does not persist or register that key, and it is not an OSOS production key. These tests establish verifier mechanics only, not OSOS authority or integration.

### Trust-root discovery result

See SELFMCP-M4-OSOS-TRUST-ROOT-DISCOVERY.md. The inspected OSOS repository currently contains constitutional documentation but no runtime authority service. The historical populated OURSELFd registry entry is an AgentBridge issuer scoped to CREATE_LOCAL_WITNESS; it is not reused. The GBTSELF trust registry is a separate authority domain and is not reused.

Therefore the implementation state is now VERIFIER_MODULE_IMPLEMENTED_TESTED, while OSOS_DECISION_SOURCE = NOT_FOUND, OSOS_TRUST_REGISTRY = NOT_FOUND, OSOS_REVOCATION_SOURCE = NOT_FOUND, M4 = OPEN, and INDEPENDENT_MCP_ACTUATION = NOT_ADMITTED.

The M4 acceptance boundary above remains unchanged. A passing ephemeral-key verifier test is not a real OSOS-issued decision.


## Machine-readable M4 wire schemas

- SELFMCP admission request: specifications/SELFMCP-M4-OSOS-ADMISSION-REQUEST.schema.json
- OSOS signed decision envelope: specifications/SELFMCP-M4-OSOS-DECISION-ENVELOPE.schema.json
- OSOS trust registry: specifications/SELFMCP-M4-OSOS-TRUST-REGISTRY.schema.json
- Empty deny-only registry template: specifications/OSOS-TRUST-REGISTRY-EMPTY-DENY-TEMPLATE.json

Verifier temporal ceilings for v0.1 are fixed at a maximum 300-second decision lifetime and maximum 30-second clock skew. A decision issued before its request beyond the configured skew is rejected. These are verifier safety ceilings, not a substitute for OSOS policy.
