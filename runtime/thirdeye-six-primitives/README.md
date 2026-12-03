# THIRDEYE Six-Primitives Morph · v0.1

This is an executable, additive morph of the six founder-named primitives into the AgentBridge SELFGRAPH execution model:

1. CHAMBOXREALITY — bind the morph to a reality identity and lineage.
2. ACTIMANIRUN — compile intent into a proposal envelope; never dispatch.
3. SELFMOAT — enforce declared scope and default-deny external effects.
4. MODELSELF — classify model output as cognition/proposal, never authority.
5. OURSELFGRAPHS — add the six primitive nodes and sequence edges idempotently; validate graph closure.
6. EVIDENCE — emit a SHA-256 integrity record of the morph inputs and outputs.

## Execution boundary

The implementation is a pure local graph transformation. It does not mutate source SELFGRAPH input, grant authority, admit an action, dispatch a command, alter live services, or assert an external effect. The evidence result is unsigned and is not an independent witness.

## Verify

From the repository root:

```sh
node --test runtime/thirdeye-six-primitives/six-primitives.test.mjs
```

The test suite runs against the canonical SELFGRAPH v0.3 file, verifies all six stages, graph closure, idempotency, fail-closed moat behavior, and non-promotion of authority/effect.

## Morph standing

- Source basis: AgentBridge SELFGRAPH v0.3 at the December 2, 2026 main head.
- Change class: additive / isolated branch.
- Runtime admission: not granted.
- Remote or institutional actuation: not part of this morph.
