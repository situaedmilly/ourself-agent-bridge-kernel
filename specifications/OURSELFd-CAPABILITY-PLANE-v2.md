# OURSELFd Capability Plane v2 — Registry and METAMOAT Policy Engine

Status: IMPLEMENTATION CANDIDATE / NOT MERGED / NOT DEPLOYED

## Objective

Generalize OURSELFd from a single-purpose local action membrane into an ecosystem capability plane. The v2 registry represents capability families independently from the availability and authorization of their actuators. The METAMOAT engine evaluates an exact request against server-resolved identity, OSOS authority, trusted policy, target and scope constraints, temporal controls, effect separation, and recovery requirements.

This stage does not add a general-purpose actuator broker. It produces a fail-closed admission evaluation only. No dispatch or actuation is implied.

## Implemented candidate files

- `contracts/ourselfd-capability-registry.v2.json`: first-class capability-family registry.
- `runtime/ourselfd/capability-registry.js`: registry loader, runtime availability state, and sequential evidence-bearing lifecycle helper.
- `runtime/ourselfd/metamoat-policy-engine.js`: fail-closed policy evaluator.
- `test/ourselfd-capability-plane-v2.test.js`: source tests for registry representation, fail-closed dependencies, trusted scope resolution, nonce replay, and lifecycle sequencing.

## Capability families

The registry declares:
- `shell.execute`
- `process.start`
- `process.stop`
- `repo.read`
- `repo.write`
- `repo.commit`
- `repo.diff`
- `file.read`
- `file.write`
- `file.delete`
- `filesystem.inspect`
- `filesystem.manage`
- `network.connect`
- `service.manage`

It also records `local.witness.create` as a compatibility capability with adapter ID `CREATE_LOCAL_WITNESS`. The existing live witness implementation is not replaced, copied, or modified by this candidate. Its previously identified implementation resides in the separate GBTSELF Action Bridge worktree, with the existing OURSELFd local witness service and its `filesystem.create_witness` / `filesystem.observe_witness` actuator-observer pair. The previously recorded local endpoint is `http://127.0.0.1:49376` with `POST /v1/actions` and `POST /v1/recontact`; the service identity is `com.ourself.core.ourselfd`. This endpoint and process state have not been freshly re-observed in this session. The separate GBTSELF Action Bridge worktree is `/Users/millysituated/RUORA-worktrees/gbtself-action-bridge-001/`. The candidate registry records this adapter identity and contract while keeping `available=false` and `candidate_binding_state=NOT_CONNECTED`. It does not yet bind to, reconfigure, or replace the live runtime.

## Default posture

- `shell.execute`, `process.start`, `process.stop`, `repo.write`, `repo.commit`, `file.write`, `file.delete`, `filesystem.manage`, `network.connect`, and `service.manage` default to `DISABLED`.
- Read-oriented families default to `LOCAL_ONLY`, but their runtime availability is false until a separately registered adapter is health-observed.
- `local.witness.create` is marked `LOCAL_ONLY` and `available=false` in this candidate until a compatibility binding is verified. This does not change the existing live service's configuration.
- No arbitrary filesystem capability exists. Filesystem access is represented by explicit families and bounded roots.
- No arbitrary shell-string interpolation is permitted.

## METAMOAT evaluation boundary

The evaluator requires injected dependencies for:
- OSOS decision signature/issuer verification (`verifyAuthorityDecision`);
- trusted policy resolution (`resolvePolicy`), including principal-specific scope, execution mode, effect observer, receipt sink, and recovery plan;
- atomic nonce consumption (`consumeNonce`) backed by a durable shared replay ledger.

Missing dependencies fail closed. Caller-supplied `scope` is ignored; effective roots, executable allowlists, destinations, services, effect observer, receipt sink, and recovery plan come from the trusted policy resolver. The policy resolver cannot elevate a capability above its registry mode ceiling, and a capability declared `DISABLED` cannot be made available through the runtime availability setter.

Checks implemented:
1. **Identity moat:** exact client, principal, runtime, host, and session binding; server-verified identity marker.
2. **Authority moat:** injected OSOS verifier plus exact decision binding to request, client, principal, capability, operation, target reference, complete target digest, parameter digest, runtime, host, and audience.
3. **Capability moat:** registry membership, operation membership, configured mode, and adapter availability.
4. **Target moat:** target-specific validation; canonical filesystem resolution.
5. **Scope moat:** trusted policy roots, symlink escape denial by default, executable/argv allowlist, network destination/protocol allowlist, and service allowlist.
6. **Temporal moat:** bounded authorization window, clock-skew ceiling, and injected atomic nonce-consumption gate.
7. **Effect moat:** independent observer identity and receipt sink required; actuator cannot self-verify.
8. **Evidence moat:** parameter digest is bound to the admission digest; an evidence sink must be configured. Durable receipt writing and independent recontact are not implemented in this stage.
9. **Recovery moat:** mutating, destructive, and external operations require a verified recovery-plan reference.

The engine returns an admission evaluation only. It does not transition a request to DISPATCHED or later.

## Lifecycle enforcement

`CapabilityLifecycle` enforces the ordered sequence:

`DECLARED → CONFIGURED → AVAILABLE → AUTHORIZED → ADMITTED → DISPATCHED → ACTUATED → EFFECT_VERIFIED → RECORDED`

A transition cannot skip a state and requires a non-empty evidence object. Each transition records a digest of its evidence. The lifecycle helper is a primitive for the broker stage; it is not yet wired into the existing OURSELFd daemon or GBTSELF dispatch route.

## Security hardening applied during review

- Registry overrides are monotonic: they may narrow a declared mode but cannot promote `DISABLED` to `LOCAL_ONLY` or promote `LOCAL_ONLY` to `REMOTE_WITH_ADMISSION`.
- Runtime availability cannot be set true for a `DISABLED` capability.
- The OSOS decision must bind the complete target digest and exact parameters digest, in addition to the target reference, request, principal, client, runtime, host, capability, operation, and audience.
- Regression tests were added for mode-ceiling bypass, disabled-capability availability, and target/parameter substitution. The focused suite was executed locally on OURSELFMAC.local with Node 22.23.0: 9/9 passed. No GitHub Actions workflow was invoked.

## Explicit limitations

- The OSOS verifier is an injected boundary, not a connected OSOS signing service. No OSOS key or authority has been created.
- The policy resolver is injected; no institutional policy database or principal registry is connected.
- The nonce consumer must be backed by an atomic durable ledger. The engine fails closed when it is absent; this repository candidate does not supply the distributed ledger. The OURSELF-DATABASE-ESTATE already defines a hash-linked append-only transition journal, nonce uniqueness, preimage binding, and recontact lifecycle, but its own contract states that no production persistent journal or nonce registry is admitted. That normative contract is a target for a future adapter, not evidence of a connected ledger.
- Filesystem checks at policy-evaluation time do not eliminate time-of-check/time-of-use races. Filesystem actuators must revalidate using descriptor-relative/no-follow operations at dispatch.
- No actuator adapters beyond the existing separate local witness implementation are connected here.
- No dispatch, durable receipt, recovery executor, or independent recontact path is added.
- The legacy OURSELFd `core.js` and `daemon.js` are unchanged. The candidate is not yet integrated into their request path.
- Tests are authored but have not been executed in this environment.

## Acceptance criteria for integration

1. Review and test the registry and evaluator locally.
2. Connect the real OSOS verifier and principal registry without changing the AgentBridge identity or permission path.
3. Bind the existing `CREATE_LOCAL_WITNESS` implementation as a compatibility adapter, preserving its request, actuator, observer, and receipt contract.
4. Route every new operation through a broker that requires a fresh lifecycle and policy decision.
5. Add dispatch-time target revalidation and actuator-specific sandbox controls.
6. Persist tamper-evident receipts and support independent recontact.
7. Run regression tests against the live local witness adapter and prove it remains unchanged.
8. Qualify each independent MCP client separately.

No production service, live witness endpoint, AgentBridge credential, or main-branch runtime was changed by this candidate.
