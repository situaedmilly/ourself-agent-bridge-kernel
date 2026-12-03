# SELFMCP M1–M7 implementation ledger

Branch: `architecture/selfmcp-universal-gateway-clean-v0.1`

This ledger distinguishes source changes from executed tests, constitutional authority, admission, deployment, and independently witnessed effects. It was reconciled against the current `main` branch and the older OURSELFd M1–M4 branches on 2026-12-03.

## M1 — MCP transport

**Source state: IMPLEMENTED IN BRANCH; TARGETED TRANSPORT TEST PASSED**

- Added a Node-native Streamable HTTP endpoint at `POST /mcp`.
- Added initialize negotiation, server identity, session response header, initialized notification handling, ping, tools/list, tools/call, and session DELETE.
- Added bounded JSON body parsing, content negotiation, non-cacheable responses, and loopback default binding.
- Added `npm run start:selfmcp`.
- Does not claim full MCP conformance until protocol fixture tests and independent client tests execute.

## M2 — Client identity

**Source state: IMPLEMENTED IN BRANCH; TARGETED IDENTITY TEST PASSED**

- Client registry is supplied through `SELFMCP_CLIENTS_JSON`.
- Each client has a distinct client_id, principal binding, token hash, and enabled state.
- Bearer credentials are hashed in memory; raw token values are not logged or returned.
- Request-body identity claims are ignored.
- Credentials are not shared with AgentBridge.

Limit: v0.1 uses protected environment configuration. A managed enrollment, rotation, and revocation control plane remains future work. This is a bootstrap identity registry, not yet a complete OAuth 2.1 authorization server or OSOS principal registry.

## M3 — Capability projection

**Source state: INITIAL SAFE PROJECTION IMPLEMENTED; NOT EXECUTED HERE**

- Exposes only `ourself.capabilities`, a read-only contract-discovery tool.
- The contract response explicitly distinguishes static architecture metadata from live runtime state.
- No execution actuator is exposed to independent MCP clients.
- The gateway does not infer authority from provider labels, caller-supplied principal strings, or tool discovery.

## M4 — OSOS / OURSELFd authority integration

**STATE: FAIL-CLOSED VERIFIER MODULE IMPLEMENTED AND TESTED; OSOS SOURCE INTEGRATION NOT IMPLEMENTED OR VERIFIED**

Repository reconciliation corrected the earlier tree statement: current `main` does contain `runtime/ourselfd/core.js`, `runtime/ourselfd/daemon.js`, and `contracts/ourselfd-capabilities.v0.1.json`. It does not contain `contracts/ourselfd-capabilities.v0.2.json` or the later residence evaluator.

The current `main` OURSELFd implementation is not yet an OSOS-backed multi-principal admission service:

- The daemon defaults to requester `agentbridge`.
- The core constructor accepts one requester string; `capabilities()` reflects that requester as authorized without consulting an OSOS policy decision.
- The transition path advances through AUTHENTICATED and AUTHORIZED without an external identity verifier or constitutional admission decision.
- The v0.1 capability contract marks `repo.read` and `repo.diff` exposed even though the core operation map implements only `repo.status → git_status`. Exposure metadata therefore overstates executable capability.
- The later M2/M3/M4 branches contain incremental OURSELFd changes, but those branches diverge from current main and their M4 branch includes unrelated workflow and marker artifacts. They are not safe to merge wholesale.

The older M4 branch's bounded-birth script starts a child process on a CI runner and explicitly records `target_machine_residence: NOT_PROVEN` and `observation_scope: GITHUB_ACTIONS_RUNNER`. Its recontact evaluator checks the supplied evidence graph; it does not independently observe the target Mac/Pi/host. This is useful test scaffolding, not OURSELF machine-residence proof.

SELFMCP will not impersonate AgentBridge, reuse its credential, or synthesize OSOS approval. A standalone Ed25519 decision verifier now exists at runtime/ourselfd/osos-admission.js and has 23 passing tests using ephemeral in-memory test keys. The combined SELFMCP transport and M4 verifier target run passed 28/28 tests. It validates a pinned registry handle, exact request scope, audience, policy version, temporal validity, key/decision/policy revocation, and atomic JTI/idempotency consumption. It also derives client and principal identity from the authenticated server-side client binding. It is not wired into the MCP server or an actuator. The canonical OSOS repository inspected on 2026-12-03 contains only constitutional documentation and no runtime decision service, principal registry, signing-key source, trust-registry pin, or revocation interface. The populated historical OURSELFd issuer is AgentBridge-scoped and is explicitly excluded. See SELFMCP-M4-OSOS-TRUST-ROOT-DISCOVERY.md. M4 remains open until the actual OSOS authority preimage exists and a real OSOS-issued decision is verified.

## M5 — Session isolation and revocation

**Source state: IMPLEMENTED IN BRANCH; TARGETED DISCOVERY TEST PASSED**

- Opaque high-entropy session IDs.
- Session binding to authenticated client_id and principal.
- Cross-client session reuse rejected.
- Session expiry and DELETE invalidation.
- Disabled client entries fail authentication on subsequent requests.

Limit: client enrollment/disable changes currently require protected configuration update and process restart. No dynamic admin API is exposed. This is transport-session revocation, not yet canonical OSOS admission revocation.

## M6 — Durable receipts and recontact

**STATE: PARTIAL UPSTREAM MECHANISM; INDEPENDENT SELFMCP RECEIPTS NOT IMPLEMENTED**

The current OURSELFd core can write receipt JSON files and recontact them by receipt ID when configured with a receipt directory. It hashes the request and observation payloads, but the inspected implementation does not establish a hash-chained, signed, tamper-evident ledger or bind receipts to an OSOS admission reference. The older source does not justify describing the receipt mechanism as hash-chained.

SELFMCP does not yet create receipts for independent clients. M6 requires authenticated client identity, canonical capability ID, OSOS admission reference, request idempotency, actuator observation, durable persistence, integrity verification, and independent recontact to be bound into one receipt lineage.

## M7 — Independent client qualification

**STATE: NOT QUALIFIED**

No live ChatGPT, Claude, or Gemini client has been connected to this new endpoint in this implementation session. Required evidence:
- actual client/product version;
- negotiated MCP protocol version;
- authentication method and identity binding;
- tools/list result;
- safe capability-discovery call;
- cross-client session isolation;
- revocation behavior;
- end-to-end receipt recontact after M4/M6.

Compatibility must be qualified per actual product and version; a shared MCP endpoint does not prove every provider supports the same transport or authorization profile.

## Test execution status

Tests authored: test/selfmcp-server.test.js and test/osos-admission.test.js.

**Targeted SELFMCP + M4 execution:** 28 passed, 0 failed on the Mac (23 M4 request/verifier tests plus 5 existing transport/session tests).

**Full repository suite:** 509 passed, 58 failed of 567 tests. All 58 failures are dependency-startup failures because @supabase/supabase-js is absent from the available node_modules tree; failures occur while importing tools/friendship_lab.js before the affected test assertions. The worktree did not install or mutate package dependencies.

No GitHub Actions workflow was triggered.

## Current honest status

- Branch source implementation: M1, M2, M3 initial safe projection, M5.
- Tests: targeted M1–M5 transport/session tests and M4 verifier tests executed; full repository suite partially blocked by missing Supabase SDK dependency.
- M4: OURSELFd source baseline identified; fail-closed OSOS decision verifier and SELFMCP request builder implemented and tested (23/0) with ephemeral fixtures; OSOS runtime authority source not found; verifier not integrated; real OSOS-backed multi-principal admission remains unimplemented/unverified.
- M6: upstream JSON persistence/recontact exists; integrity chain and SELFMCP-to-OSOS receipt lineage remain unimplemented.
- M7: not qualified; requires M4/M6 and actual independent client sessions.
- Deployment: not performed.
- Live endpoint: not established.

No existing production service, main-branch file, or AgentBridge authority configuration was changed by this reconciliation.
