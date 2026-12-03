# SELFMCP M4 · OSOS trust-root source discovery

**Observed:** 2026-12-03  
**Disposition:** OSOS authority source NOT LOCATED / M4 INTEGRATION BLOCKED  
**Scope:** Read-only repository and source inspection

## Findings

### 1. Canonical OSOS repository inspected

Local repository: OURSYSTEMSELFOPERATIN  
Remote: https://github.com/situaedmilly/OURSYSTEMSELFOPERATIN.git  
Observed branch: alchemy/osos-ci-continuity  
Observed HEAD: 1c0c6ec

Tracked source inventory:
- README.md
- SELFTHOUGHT/REVERSELF-CONSTITUTIONAL-DOCTRINE-v0.1.md

The constitutional doctrine explicitly states that OSOS runtime realization is not established. No tracked OSOS admission service, principal registry, signing service, decision API, or trust-root distribution implementation was found in this repository state.

The two untracked SELFPI usage files were not treated as OSOS authority source.

### 2. Existing OURSELFd v2 trust artifacts are not OSOS authority

Inspected the historical consumer-proof worktree at:
OURSELF/.worktrees/ourselfd-capability-plane-v2-001

- ourselfd/state/service-v1/trust/issuers.json contains an empty issuer array.
- ourselfd/state/launchd-resident-v1/trust/issuers.json contains an issuer named OURSELF-AGENTBRIDGE-ISSUER-V1, key ID agentbridge-runtime-v1, scoped to capability CREATE_LOCAL_WITNESS, one instance UUID, and subject OURSELF-AGENTBRIDGE-0001.

That populated record is explicitly an AgentBridge runtime issuer. It is not an OSOS issuer, OSOS root, or independently established constitutional trust anchor. It is excluded from SELFMCP M4 trust.

### 3. GBTSELF trust configuration is a separate boundary

The current kernel main tree contains:
- runtime/gbtself-action-bridge/config/gbtself-trusted-issuers.schema.json
- runtime/gbtself-action-bridge/config/gbtself-trusted-issuers.template.json

The template contains an empty issuer list and belongs to GBTSELF's separate trust domain. It is not an OSOS trust registry and is not reused as one.

### 4. No OSOS authority preimage established

Not found in inspected sources:
- OSOS-owned admission decision endpoint/service.
- OSOS-managed principal registry or enrollment source.
- OSOS Ed25519 signing-key custody and key lifecycle.
- Independently distributed/pinned OSOS trust-registry digest.
- Current OSOS decision/key/policy revocation interface.
- OSOS policy-version source of truth.

No keys, principals, issuers, policy decisions, endpoints, or authority grants were created to fill these gaps.

## Consequence

M4 cannot be completed or admitted from the inspected preimage. The verifier may be implemented as a fail-closed component and tested with ephemeral test-only keys, but production integration must reject until the OSOS authority service, registry provenance, policy source, revocation source, and atomic replay store are supplied by OSOS itself.

The AgentBridge key is not a fallback. The GBTSELF issuer registry is not an OSOS substitute. A test-generated Ed25519 key is not a production trust anchor.

## Next required OSOS-owned artifacts

1. OSOS admission decision service contract and independently reachable endpoint identity.
2. OSOS principal registry contract, with managed enrollment and revocation.
3. OSOS Ed25519 signing key custody and key rotation/revocation policy.
4. OSOS trust registry object plus an independently delivered SHA-256 pin.
5. OSOS current policy-version and decision/key revocation query.
6. Atomic JTI/idempotency consumption contract, durable across OURSELFd restart.
7. Signed read-only ADMIT and DENY decision fixtures issued by the actual OSOS service.

Until those artifacts exist and are independently verified, OSOS_ADMISSION = NOT_IMPLEMENTED and M4 = OPEN.
