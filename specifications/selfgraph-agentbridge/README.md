# AGENTBRIDGE SELFGRAPH v0.2

This is the explicit AGENTBRIDGE realization graph for the OURSELF ecosystem.

## Canonical ownership

The graph registry lives in `ourself-agent-bridge-kernel`.

It is a **graph of evidence-bearing relationships**, not a replacement for the source repositories and not an authority mechanism.

The graph preserves distinct jurisdictions:

```text
COGNITION
  MODELSELF
      ↓
AGENTBRIDGE
      ↓
INTENT / PROPOSAL
      ↓
VALIDATION / POLICY
      ↓
OURSELFD
      ↓
ADMISSION / AUTHORITY
      ↓
ACTUATOR
      ↓
OBSERVATION
      ↓
EVIDENCE / RECEIPT
      ↓
PROVENANCE
      ↓
SELFGRAPH
      ↓
RECONTACT
```

## Concrete AgentBridge execution families

### Local terminal bridge

```text
server.js
  → token gate
  → pending proposal
  → HUMAN approval
  → live execution-class recheck
  → command firewall
  → executeCommand
  → proof relay
```

### BridgeSELF / RuntimeSELF

```text
PERSISTED PROPOSAL
  → integrity verification
  → BridgeSELF route
  → safe queue
  → RuntimeSELF orchestrator
  → witness / reconciliation / memory
```

The safe orchestrator does **not** consume the proposal, human-decision, or execution queues automatically.

### OURSELFMCP / OURPROCESSORSELF

```text
MCP MESSAGE
  → PROPOSAL
  → ProcessorControlPlane.admit()
  → PROCESSOR
  → CAUSAL ACTUATION
  → ACTUAL STATE READBACK
```

MCP transport is not authority, and notification is not effect.

## Cross-repository lineage

The graph binds exact file content through:

```text
repository + ref + commit SHA + blob SHA
```

The companion file `AGENTBRIDGE-SOURCE-MANIFEST.v0.2.tsv` contains those bindings.

Directly inspected AgentBridge-relevant jurisdictions are:

```text
ourself-agent-bridge
ourself-agent-bridge-kernel
ourself-core
self-protocol-suite
self-communication
OURPROCESSORSELF
SELFVEREIGN-ADDRESSELF
frekqenci-splash-portal
```

The complete visible `situaedmilly` repository inventory was also checked. A no-match indexed search on an unrelated repository is never treated as proof of absence.

## Constitutional boundary

```text
MODEL != AUTHORITY
MCP != AUTHORITY
CAPABILITY != AUTHORITY
AUTHORITY != ADMISSION
ADMISSION != ACTUATION
ACTUATION != EXECUTION
EXECUTION != EFFECT
RECEIPT != EFFECT
OBSERVATION != AUTHORITY
IDENTITY != ADDRESS
ADDRESS != LOCATION
TRANSPORT != PROOF
DECLARATION != RUNTIME_PRESENCE
NO_AUTHORITY -> NO_AUTHORIZED_EFFECT
```

The manifest therefore records:

```text
GRAPH PRESENCE      = MANIFESTED
SOURCE PRESENCE     = PINNED
RUNTIME REALIZATION = NOT_ESTABLISHED
```

The graph cannot promote itself to runtime reality, grant authority, or manufacture a receipt.

## v0.2 — SELFPI / OURHARDWARESELFS / THIRDEYE integration

The graph extends the original cross-repository AgentBridge map with the November 30 SELFPI microSD boot-reality capture, the hardware compiler/registry, symmetrical PIPE/PORTAL contract, current OURSELFD and terminal bridge source, MODELSELF/Hermes adapter, BLOBSELF reverse observation, and REALISELF validator.

The synchronized perspectives are: (1) causal/action flow, (2) physical-to-runtime boot flow, (3) source/evidence provenance, (4) authority/admission boundaries, and (5) THIRDEYE cross-plane reconciliation. A node's standing is local to its evidence class, not a universal lifecycle state.

FounderGPT execution delegation is recorded as bounded doctrine: autonomous implementation, repository analysis, tests, local validation, and evidence reconciliation continue without routine approval prompts. It does not self-elevate, bypass tool permission, or claim host effect without actual execution and readback.

The latest SELFPI repository state records boot partition/media capture while privileged rootfs read and device installation remain pending/unreachable. Those states are preserved rather than converted into a launch-success claim.


## Local conformance

Run the focused, dependency-free graph conformance suite on the execution seat:

```sh
node --test specifications/selfgraph-agentbridge/tests/agentbridge-selfgraph.test.mjs
node runtime/agentbridge-selfgraph.mjs
```


## v0.3 — GBTSELF Action runtime and live OURSELFD recontact

The GBTSELF Action bridge is now version-controlled under `runtime/gbtself-action-bridge/` with its source, OpenAPI contracts, default-deny Reverself gate matrix, tests, deployment documentation, and current local runtime receipt. The graph binds all 26 bridge artifacts to source commit `45d7dbd5faf953ae441d0e4d583a7c9397b3dae4` by exact Git blob SHA, plus the FounderGPT delegation doctrine.

The deployed preflight no longer assumes OURSELFD port 49307. It reads the configured private runtime file, derives the ephemeral loopback port, and verifies PID, host, port, instance ID, and boot ID against the live health response. The December 2 recontact verified GBTSELF on 49321 and OURSELFD on 49376.

This resolves a stale health-address blocker, not the execution gate. The local OURSELFD exposes only `CREATE_LOCAL_WITNESS`; `REALIZE_ACTIONGPT_EXECUTION` is not callable. The exact action contract is absent, remote execution remains explicitly denied, the trusted issuer registry is not independently pinned, institutional admission is unresolved, and actual Custom GPT transcript-to-origin correlation is not established. No action was dispatched and no external effect is claimed.


### External source pin recontact

All 26 external-repository source bindings were recontacted at their exact commit refs and matched their recorded Git blob SHA. Three historical SELFVEREIGN-ADDRESSELF source refs had become unreachable by their old branch commit; their exact unchanged blobs were verified at the later reachable identity/admission/authority commit, and the v0.3 manifest was repinned to that descendant. No source bytes were changed.
