# OURSELF DAEMON · Source Authority Reconciliation

**Source:** `source/daemon.rtf`  
**Target:** OURSELFECOSYSTEMTELLIGENCE / SELFPI BOOTREALITY  
**Status:** `SOURCE_CONTRADICTION_PRESERVED`

This register is deliberately not a replacement constitution. It records incompatible declarations found inside the supplied source artifact so the ecosystem intelligence layer can reason over them without silently rewriting the source.

## Conflict 001 · Authorization scope

The opening block declares:

- `AUTHORIZATION = GRANTED`
- Scope includes executable daemon, runtime activation, launchd installation, process spawn, filesystem mutation, network mutation and external admission.

The same source's schema metadata declares:

- `specification_only: true`
- `executable: false`
- `runtime_activation: prohibited`

Its `implementation_boundary.explicitly_not_authorized` then lists:

- executable daemon
- daemon launch
- launchd load/bootstrap
- process spawn
- runtime activation
- external network mutation
- external service admission
- unrestricted filesystem mutation

**Classification:** `CONTRADICTORY_AUTHORIZATION_DECLARATIONS`

**Preservation rule:** retain both statements and their source locations. Do not infer that the broader opening list overrides the narrower implementation boundary, and do not delete the broader declaration.

## Conflict 002 · Completion condition

The source ends with:

```yaml
completion_condition:
  specification_complete: true
  implementation_complete: teue
  runtime_active: TRUE
```

`teue` is not a valid boolean value. `runtime_active: TRUE` conflicts with `runtime_activation: prohibited` and `executable: false`.

**Classification:** `CONTRADICTORY_COMPLETION_STATE`

**Preservation rule:** retain the raw value `teue` and the raw `TRUE`; do not silently normalize them to `true` or infer implementation completion.

## Conflict 003 · Platform lifecycle

The daemon specification defines a `launchd_lifecycle`. The SELFPI report identifies Debian GNU/Linux 13 ARM64 and captures systemd units plus cron startup entries.

**Classification:** `PLATFORM_ADAPTER_REQUIRED`

**Resolution architecture:**

- macOS resident daemon: launchd adapter.
- Raspberry Pi / Debian resident services: systemd adapter.
- Shared constitutional semantics: process identity, capability checks, admission, witness, receipts, rollback and recontact.
- Platform-specific service declarations remain separate.

## Conflict 004 · Cognitive runtime versus daemon authority

`OURSELF-SCRIPT.js` is a bounded MODELSELF / WORLDSELF inference program. Its own header says it does not authorize external actions, execute arbitrary shell commands, mutate GitHub or claim external effects.

The integration in this package adds SELFPI BOOTREALITY as cognitive Matter and binds its digests into MODELSELFWITNESS. It does not turn the script into `ourselfd`, grant new machine capabilities or activate an actuator.

**Classification:** `COGNITIVE_MATTER_INTEGRATION_NOT_DAEMON_ACTIVATION`

## Constitutional preservation

The following source distinctions remain in force:

- VALID != AUTHORIZED
- AUTHORIZED != ACTUATABLE
- ACTUATABLE != EXECUTED
- EXECUTED != WITNESSED
- WITNESSED != VERIFIED
- VERIFIED != ADMITTED
- MODEL_OUTPUT != OURSELF_STATE
- AGENT_INTENT != MACHINE_ACTUATION
- TOOL_RESULT != TRUTH
- TRANSPORT != AUTHORITY
- RECEIPT != AUTHORITY

The purpose of this register is to make contradictions available to SELFTELLIGENCE as explicit Matter, not to make them disappear.
