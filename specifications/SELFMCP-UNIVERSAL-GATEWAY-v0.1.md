# SELFMCP universal gateway — v0.1

Status: ARCHITECTURE CONTRACT / NOT DEPLOYED / NOT A LIVE MCP SERVER

## Purpose

SELFMCP is the provider-independent MCP access plane for OURSELF. It exposes one canonical OURSELF capability registry to independently authenticated MCP clients, including ChatGPT, Claude, Gemini, and future compatible clients.

SELFMCP is an interface and transport boundary. It is not an authority issuer, policy bypass, execution engine, or source of truth.

## Constitutional boundaries

- OSOS remains the constitutional authority.
- OURSELFd remains the canonical capability admission and execution-coordination boundary.
- SELFMCP authenticates a client, resolves its server-side principal binding, discovers the capability view admitted for that principal, validates the MCP request, and delegates authorization to OURSELFd.
- A client-supplied principal, role, provider name, tool annotation, or requested scope is never proof of identity or authority.
- Discovery is not admission. A listed tool is not an execution grant.
- Authentication is not authorization. Authorization is not admission. Admission is not actuation. A receipt is not independently verified effect.
- The existing AgentBridge principal and shared secret remain scoped to that existing integration. They are not reused as universal credentials.
- No client may mint OSOS authority, enroll another client, change policy, expand a capability allowlist, or impersonate another client.

## Target topology

`MCP clients → authenticated SELFMCP transport → client identity binding → capability projection → OSOS policy / OURSELFd admission → bounded actuator → durable receipt → independent recontact`

Provider-specific adapters may translate transport details, but may not fork capability semantics or authority policy.

## Protocol and transport

1. Remote clients use MCP Streamable HTTP over HTTPS. The transport implementation must follow a pinned, tested MCP protocol revision and negotiate protocol versions during initialization.
2. Local-only integrations may use stdio adapters. Stdio is an adapter, not the canonical service boundary.
3. A transport session is bound to one authenticated client identity and one server-issued session identifier. Session identifiers are opaque, high-entropy, expiring, and never treated as credentials by themselves.
4. The server implements the MCP lifecycle: initialize, initialized notification, tools/list, tools/call, and applicable ping / session termination behavior.
5. JSON-RPC request IDs, MCP session IDs, authenticated principal IDs, capability IDs, and OURSELFd instance / receipt IDs remain distinct namespaces.
6. Notifications do not carry authority-changing effects. Unsupported methods and protocol versions fail closed.
7. No provider-specific feature may silently widen a tool's input schema, output disclosure, or execution scope.

## Client identity and authorization

- Each client installation or registered client has a distinct server-side identity record.
- Identity is established by a supported authentication mechanism, not by request-body labels or user-agent strings.
- Remote authorization uses an OAuth 2.1-compatible authorization flow with PKCE where required by the client and MCP authorization profile; credentials are audience-bound to SELFMCP and short-lived.
- Client secrets, refresh tokens, signing keys, and bearer tokens are never stored in source control, returned in tool output, or written to ordinary logs.
- Every authenticated identity resolves to a stable internal principal and an explicit policy binding.
- Provider labels (ChatGPT, Claude, Gemini) are descriptive metadata only; authorization binds to the registered client identity.
- Cross-client session sharing is prohibited. One client's session cannot be resumed, queried, or used by another client.
- Revocation invalidates future requests and sessions according to a bounded revocation propagation objective.

## Capability registry and projection

The canonical registry is OURSELF-owned and versioned. SELFMCP exposes only the intersection of:
- the canonical capability definition;
- the authenticated principal's admitted policy;
- the transport/client's declared protocol compatibility; and
- the currently available actuator implementation.

Tool names, descriptions, input JSON Schemas, output schemas, annotations, and version identifiers are generated from canonical contracts. Provider adapters may rename presentation labels only if they preserve a stable canonical capability ID and do not alter semantics.

A capability can be in one of these explicit states:
- `AVAILABLE`: implemented and eligible for policy evaluation;
- `ADMITTED`: admitted for this authenticated principal and current context;
- `NOT_IMPLEMENTED`: known but not callable;
- `DENIED`: policy denies this principal or context;
- `UNAVAILABLE`: implementation or required dependency is not currently available;
- `REVOKED`: admission or client registration has been withdrawn.

Do not advertise a capability as callable merely because its schema exists.

## Execution path

For every tools/call:
1. Validate MCP envelope, protocol version, session, request size, content type, and JSON-RPC shape.
2. Resolve the authenticated identity from the transport security context.
3. Resolve the server-side principal binding; ignore caller-supplied identity claims.
4. Resolve canonical capability ID and validate arguments against the exact published schema.
5. Ask OSOS / OURSELFd to evaluate current authority, admission, preconditions, and bounded target.
6. Invoke only the exact admitted actuator. No dynamic shell, arbitrary URL fetch, arbitrary filesystem path, or unrestricted process execution is introduced by SELFMCP.
7. Persist a correlated request / transition / receipt record through the canonical evidence path.
8. Return a bounded, schema-conformant result with explicit status and receipt reference.
9. Make the receipt independently recontactable; do not claim effect truth from a receipt alone.

A transport timeout after dispatch is an ambiguous outcome, not proof of failure. Recontact by idempotency key / request ID before retrying any potentially non-idempotent operation.

## Data isolation and disclosure

- Every request carries a server-derived principal, tenant / workspace boundary where applicable, and data classification context.
- Tool outputs are filtered by policy before crossing the client boundary.
- Secrets, credentials, raw authority material, and unrelated client session data are never exposed.
- Cross-client memory, conversation, or data access is denied unless a separate canonical policy explicitly admits it.
- Audit records retain correlation and outcome metadata without recording bearer credentials or unnecessary sensitive payloads.

## Availability and failure semantics

- Fail closed on missing identity, unknown client, invalid audience, expired or revoked credentials, unknown capability, schema mismatch, policy uncertainty, stale admission, pre-state drift, or invalid receipt lineage.
- A transport health response is not proof that OURSELFd, OSOS, an actuator, or an external provider is ready.
- A provider outage must not corrupt the canonical ledger or affect other clients' identity boundaries.
- Client adapters are replaceable. The canonical registry, authority policy, and evidence lineage are not owned by a provider adapter.

## Compatibility qualification

ChatGPT, Claude, Gemini, and other clients must each be qualified against their actual MCP transport and authorization support. The existence of an MCP endpoint does not establish that every product can connect to it, supports the same authentication profile, or exposes every tool feature.

A compatibility record must identify client/product version, protocol revision, transport, authentication flow, supported lifecycle methods, tool discovery result, safe read-only call result, and revocation behavior.

## Acceptance gates

- [ ] MCP initialize / protocol negotiation passes against pinned protocol fixtures.
- [ ] Streamable HTTP transport passes lifecycle, session, notification, and error tests.
- [ ] Two distinct client identities receive distinct sessions and principal bindings.
- [ ] Caller-supplied principal spoofing is rejected.
- [ ] tools/list returns only the policy-projected capability view.
- [ ] tools/call cannot bypass OURSELFd / OSOS admission.
- [ ] Existing AgentBridge credential cannot authenticate as ChatGPT, Claude, or Gemini.
- [ ] Revocation blocks subsequent calls and expires bound sessions.
- [ ] Cross-client session and data isolation tests pass.
- [ ] Timeout / duplicate request tests prove idempotent recontact behavior.
- [ ] Receipts are durable and independently recontactable.
- [ ] At least two independent MCP clients complete a witnessed read-only call against the same OURSELF capability plane.
- [ ] Live deployment, DNS, TLS, server ownership, and external reachability are separately witnessed.

## Explicit non-goals for v0.1

- No universal admin credential.
- No shared provider session.
- No unrestricted shell or filesystem tools.
- No provider-specific fork of OURSELF policy.
- No automatic capability expansion from tool discovery.
- No claim of deployment, client compatibility, or live execution until witnessed.

## Implementation sequence

1. Preserve the existing AgentBridge → OURSELFd integration and its narrow principal.
2. Implement a separate SELFMCP transport service and client-registration / identity-binding layer.
3. Add canonical capability projection and schema validation.
4. Delegate every call to OSOS / OURSELFd; never duplicate authority logic in the MCP server.
5. Add revocation, idempotency, recontact, and cross-client isolation tests.
6. Qualify each client independently.
7. Deploy on OURHOSTSELF only after server identity, TLS, keys, and authority bindings are verified.
