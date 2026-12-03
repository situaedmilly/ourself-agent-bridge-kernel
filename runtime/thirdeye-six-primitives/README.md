# THIRDEYE Six-Primitives Morph · v0.1

This executable, additive morph integrates the six founder-named primitives into AgentBridge SELFGRAPH:

1. CHAMBOXREALITY — bind the reality identity and lineage.
2. ACTIMANIRUN — compile intent as a proposal, never dispatch.
3. SELFMOAT — enforce local scope and default-deny external effects.
4. MODELSELF — classify model output as cognition, not authority.
5. OURSELFGRAPHS — add the primitive nodes and sequence edges idempotently; preserve the existing MODELSELF node.
6. EVIDENCE — record SHA-256 integrity, without claiming an independent witness.

## Local live launch

Run on the Mac from the repository root:

```sh
node runtime/thirdeye-six-primitives/launch-live.mjs
```

The launch sequence is strict: execute morph → persist the derived current reality (SELFGRAPH v0.4.0) → hash and validate → bind the read-only runtime on `127.0.0.1:49322`.

- `GET /health` — live runtime and graph identity
- `GET /reality` — complete current derived graph
- `GET /manifest` — lineage, integration, and digest
- Mutating HTTP methods are rejected with 405.

The source SELFGRAPH v0.3 remains immutable. The live v0.4 graph is an additive derived reality with explicit lineage. This service does not replace AgentBridge, change OURSELFD authority, admit remote execution, or perform external effects.

## Persistent launchd service

`com.ourself.thirdeye-six-primitives-live.plist` is the user LaunchAgent template. It launches the morph first, refreshes the derived reality on each service start, then starts the read-only loopback server. Do not point a tunnel or public ingress at this service without a separate admitted network contract.

## Verify

```sh
node --test runtime/thirdeye-six-primitives/*.test.mjs
```
