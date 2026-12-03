# SELFMCP M1–M7 implementation ledger

Branch: `architecture/selfmcp-universal-gateway-clean-v0.1`

This ledger distinguishes source changes from executed tests, authority admission, deployment, and independently witnessed client effects.

## M1 — MCP transport

**Source state: IMPLEMENTED IN BRANCH; NOT EXECUTED HERE**

- Added a Node-native Streamable HTTP endpoint at `POST /mcp`.
- Added initialize negotiation, server identity, session response header, initialized notification handling, ping, tools/list, tools/call, and session DELETE.
- Added bounded JSON body parsing, content negotiation, non-cacheable responses, and loopback default binding.
- Added `npm run start:selfmcp`.
- Does not claim full MCP conformance until protocol fixture tests and independent client tests execute.

## M2 — Client identity

**Source state: IMPLEMENTED IN BRANCH; NOT EXECUTED HERE**

- Client registry is supplied through `SELFMCP_CLIENTS_JSON`.
- Each client has a distinct client_id, principal binding, token hash, and enabled state.
- Bearer credentials are hashed in memory; raw token values are not logged or returned.
- Request-body identity claims are ignored.
- Credentials are not shared with AgentBridge.

Limit: v0.1 uses protected environment configuration. A managed enrollment, rotation, and revocation control plane remains future work.

## M3 — Capability projection

**Source state: INITIAL SAFE PROJECTION IMPLEMENTED; NOT EXECUTED HERE**

- Exposes only `ourself.capabilities`, a read-only contract-discovery tool.
- The contract response explicitly distinguishes static architecture metadata from live runtime state.
- Does not expose `repo.status` to independent MCP clients because current OURSELFd authority is restricted to `agentbridge`.

## M4 — OSOS / OURSELFd authority integration

**STATE: BLOCKED BY EXISTING UPSTREAM AUTHORITY CONTRACT**

The clean branch is rooted directly on `main`, whose tree does not currently contain `runtime/ourselfd/` or `contracts/ourselfd-capabilities.v0.2.json`. The prior non-main mutation branch contains a proposed OURSELFd implementation, but it is not part of this clean SELFMCP branch and was deliberately excluded to avoid importing unrelated, unreviewed changes.

That prior implementation binds the sole principal to `agentbridge`, authenticates with one shared secret, and authorizes only `agentbridge → repo.status → git_status`.

SELFMCP will not impersonate AgentBridge or forward independent MCP clients through the AgentBridge credential. M4 requires a separately reviewed and admitted OURSELFd/OSOS principal registry and capability-decision path, plus tests proving that existing AgentBridge behavior remains unchanged.

## M5 — Session isolation and revocation

**Source state: IMPLEMENTED IN BRANCH; NOT EXECUTED HERE**

- Opaque high-entropy session IDs.
- Session binding to authenticated client_id and principal.
- Cross-client session reuse rejected.
- Session expiry and DELETE invalidation.
- Disabled client entries fail authentication on subsequent requests.

Limit: client enrollment/disable changes currently require protected configuration update and process restart. No dynamic admin API is exposed.

## M6 — Durable receipts and recontact

**STATE: BLOCKED ON M4**

The existing OURSELFd ledger supports durable hash-chained receipts for its admitted AgentBridge operation. SELFMCP does not yet create receipts for independent clients because doing so before M4 would misrepresent authority and lineage. M6 requires client identity, canonical capability ID, OSOS admission reference, request idempotency, actuator observation, and recontact to be bound into one receipt chain.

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

## Test execution status

Tests authored: `test/selfmcp-server.test.js`.

**Execution result: NOT RUN.** The available GitHub file operations can commit and retrieve source, but do not execute the repository's Node test suite. No CI workflow was triggered.

## Current honest status

- Branch source implementation: M1, M2, M3 initial safe projection, M5.
- Tests: authored, not executed.
- M4: blocked by upstream principal/authority contract.
- M6: blocked by M4.
- M7: not qualified; requires M4/M6 and actual independent client sessions.
- Deployment: not performed.
- Live endpoint: not established.

No existing production service or AgentBridge authority configuration was changed.
