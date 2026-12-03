# GBTSELF Action Gateway

## Current endpoint (recontacted 2026-11-17)

**GPT Action Base URL: https://gbtself.getsituated.online**

Named AETHERBRIDGE tunnel ID: `99bdf918-3d14-480e-ad86-312a68fc82db`  
Tunnel origin: `http://127.0.0.1:49321`  
Local bridge: `127.0.0.1:49321`  
Local PipePortal: `127.0.0.1:49320`

- `GET /health`: unauthenticated minimal reachability check. Public check verified HTTP 200 on 2026-11-17.
- `GET /v1/reality` and `GET /reality`: bearer-authenticated, read-only PipePortal snapshot. Currently returns 502 at the bridge because PipePortal returns PORTAL_ADMISSION_DENIED (trust bundle unverified / admission envelope missing). This gate is intentionally not bypassed.
- `POST /REALIZE/ACTIONGPT`: bearer-authenticated preflight only. Public request verified HTTP 200 on 2026-11-17, persisted origin receipt, status BLOCKED_BY_MISSING_RUNTIME_PREIMAGE, dispatched=false, externalEffect=false.

OpenAPI schema: `openapi.yaml` (v0.2.1; server URL points to the verified .online host).

The .cloud hostname still routes to PipePortal and returns its admission denial. Do not use it as the GPT Action base URL until PipePortal trust admission is established.

## Authentication

The separate GBTSELF bearer key is stored locally on OURSELFMAC.local at:

`~/.config/ourself-gbtself/ingress-token`

The containing directory is mode 0700 and the key file is mode 0600. The key is never embedded in the schema or endpoint receipts. In the Custom GPT Action editor choose Authentication → API Key, select Bearer, and paste the key into the authentication configuration only.

To copy the key to the local clipboard from OURSELFMAC.local, run:

```sh
pbcopy < "$HOME/.config/ourself-gbtself/ingress-token"
```

Do not paste the key into the OpenAPI schema or ChatGPT conversation.

## Runtime and security boundary

The bridge listens only at `127.0.0.1:49321`; the existing PipePortal remains at `127.0.0.1:49320`. A Cloudflare Quick Tunnel currently provides HTTPS ingress to the GBTSELF bridge. Only the three documented routes exist. API routes require bearer authentication. Preflight is a no-dispatch operation.

This hostname is temporary and replaces the prior expired quick-tunnel hostname. It stops working if `cloudflared` exits or restarts. A named Cloudflare Tunnel attached to a controlled domain is needed for a stable URL.

The bridge intentionally continues to report `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE` because the actual saved GPT Action configuration, a callable OURSELF execution agent, and the separate authority/preimage gates have not yet been observed/established. Do not remove this gate to make the test pass.

No deployment, Git commit, or Git push was performed.

## GPT Action pairing recontact (2026-10-24)

The Custom GPT `SELFCOMM · GPTSELF MUTATOR.` is saved `Live · Only me`. The editor shows Authentication `API Key`, and the saved OpenAPI schema has no parser errors. No credential material is stored in this repository's receipts.

The endpoint passes host-side checks (health 200, unauthenticated API 401, authenticated reality 200, preflight blocked as designed, unknown route 404). The public reality response has been hardened to omit local loopback/tunnel implementation metadata.

An actual GET /v1/reality Action attempt was recorded at the bridge as `READ_ONLY_OBSERVATION`, but the GPT Action runtime surfaced `Your request was blocked` rather than the result. Follow-up Custom GPT GET /health and GET /v1/reality attempts were also blocked or returned no usable result; no corresponding bridge audit event was observed for those later attempts. This does not satisfy end-to-end pairing verification.

The current `trycloudflare.com` hostname is temporary. `cloudflared tunnel list` cannot enumerate named tunnels on this host because no origin certificate is installed, and the Cloudflare Dashboard requires sign-in. The next technical gate is a named HTTPS tunnel on a controlled hostname that the GPT Action runtime can reach. Then update the saved OpenAPI server URL and repeat the Action-side tests, requiring both origin receipts and the structured result in the GPT transcript.

Preflight continues to return `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`. No execution dispatch, external effect, deployment, commit, or push occurred.

## Stable named-host recontact and diagnostic alias (2026-10-24)

The signed-in Cloudflare dashboard was used to activate the existing named tunnel `AETHERBRIDGE` (ID `99bdf918-3d14-480e-ad86-312a68fc82db`) and publish `gbtself.getmomentum.cloud -> http://127.0.0.1:49321`. The `cloudflared` connector is running and the stable public hostname returns HTTP 200 for `GET /health`. The previous Quick Tunnel was stopped.

The Custom GPT `SELFCOMM · GPTSELF MUTATOR.` is Live and Only me. Its saved schema now targets `https://gbtself.getmomentum.cloud`, with API Key / Bearer authentication and zero schema parser errors.

Action-side evidence: a GPT-issued `GET /health` generated a matching origin `HEALTH_PROBE` receipt at `2026-10-24T15:40:54.034Z`; however, the GPT transcript did not expose the actual HTTP status/body. A later GPT-issued `GET /v1/reality` returned `aiohttp.client_exceptions.ClientResponseError` without a matching origin receipt. Direct authenticated `GET /v1/reality` continues to pass from the Mac.

To isolate path-specific behavior without weakening authentication, the bridge now supports `GET /reality` as a short-path alias for the same bounded, authenticated, read-only state response. Direct tests for the alias pass; the Custom GPT alias test is still pending. No state mutation is triggered by either reality route. `POST /REALIZE/ACTIONGPT` remains preflight-only and blocked.

## Read-only Action pairing established (2026-10-24)

Resolution of the earlier Action-runtime failure: the GPT's Bearer API key field was empty. The locally stored GBTSELF ingress token was configured in the GPT editor as API Key / Bearer, then the saved OpenAPI schema was updated to `https://gbtself.getmomentum.cloud`. The schema's `GET /reality` operation inherits global Bearer security.

A fresh actual Custom GPT invocation of `GET /reality` returned the bounded JSON payload in the GPT transcript. Its `observedAt` value was `2026-10-24T15:57:15.608Z`, matching GBTSELF origin request ID `1df0ff82-a042-47e5-a8ee-6b6441039d7c` at `2026-10-24T15:57:15.611Z`, result `READ_ONLY_OBSERVATION`. Returned reality: `BUBBLESELF-ALCHEMY`; `externalEffect=false`. The GPT transcript does not expose the HTTP status, but the structured response and matching origin audit receipt establish the read-only round trip.

Direct bridge verification is now 7/7 PASS. The named AETHERBRIDGE tunnel and stable hostname remain active. Execution remains blocked by design: `POST /REALIZE/ACTIONGPT` returns `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`; no callable execution agent is exposed. No deployment, commit, or push occurred.


## Primary route attempt disposition (2026-10-24T16:01:29Z)

The saved private Custom GPT successfully completed an authenticated read-only `GET /reality`: the GPT transcript surfaced the JSON state `BUBBLESELF-ALCHEMY`, and the origin audit receipt matched at `2026-10-24T15:57:15.611Z` (request ID `1df0ff82-a042-47e5-a8ee-6b6441039d7c`). The GPT did not expose the HTTP status.

A separate actual Custom GPT call to `GET /v1/reality` was attempted exactly once after the Bearer key was saved. Its transcript did not expose an HTTP status, response body, or exact error message. No matching GBTSELF origin receipt was observed for that attempt, and it was not retried. Therefore the end-to-end pairing is established for the authenticated `/reality` alias, not for the primary `/v1/reality` Action path.

`POST /REALIZE/ACTIONGPT` remains preflight-only and blocked. No execution was dispatched; no external effect, Git commit, Git push, or deployment occurred.


## Founder-authorized next-two-gate execution (recorded 2026-10-24T16:45:28.299Z)

**Gate 1 PASS:** A fresh actual Custom GPT invocation of `GET /v1/reality` returned a structured response with `currentReality: BUBBLESELF-ALCHEMY` and `externalEffect: false`. Its response time `2026-10-24T16:39:01.073Z` correlates to origin receipt `2026-10-24T16:39:01.076Z`, request ID `3e8afec2-4d47-4d0d-a8e9-050c58c19a9d`, result `READ_ONLY_OBSERVATION`. The Custom GPT did not expose HTTP status. The prior unsuccessful attempt remains historical; this authorized follow-up passed.

**Gate 2 PREFLIGHT DISPOSITION CONFIRMED, EXECUTION BLOCKED:** A Custom GPT POST preflight attempt did not create an origin receipt and yielded no usable response. Separately, a direct public-host POST to `https://gbtself.getmomentum.cloud/REALIZE/ACTIONGPT` returned HTTP 200 and `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`; `execution.dispatched=false` and `externalEffect=false`. Its origin receipt is `2026-10-24T16:43:19.397Z`, request ID `f47f8aef-c79a-46e5-acb8-a63e3014667b`.

The preflight handler's previous booleans falsely showed the saved editor configuration and Bearer authentication as unobserved. This was repaired in the isolated candidate bridge and the service restarted. The corrected direct preflight now accurately reports the Custom GPT schema and authentication as observed, while leaving `requestContractObservedFromActualAction=false`, `executionAuthorityRecontactedForThisRuntime=false`, and `callableOURSELFExecutionAgentAvailable=false`. The direct public preflight passed its post-repair check and still blocks dispatch.

The two GET actions are end-to-end verified. The GPT-origin POST preflight remains unverified; its direct-host preflight response is not a substitute. No execution was dispatched, no external effect occurred, and no Git commit or push was performed. Institutional OURSELF admission is not claimed.


## REVERSELF preflight engineering pass (2026-10-24)

The four requested preflight blockers were decomposed into independent evidence predicates rather than hard-coded false flags.

- `customGptPreflightRequestNotObservedAtOrigin`: each accepted preflight now creates a correlation UUID, hashes the exact two-field request contract, and returns an `originReceipt` containing the matching ID, time, route, result, persistence status, and digest. The receipt is an origin witness, not caller identity. An actual Custom GPT Preview transcript must surface the same UUID/digest before GPT-to-origin correlation can be claimed.
- `executionAuthorityNotRecontactedForThisRuntime`: each preflight now reads and hashes the current `ourselfd.authority.v001.json`. Recontact is recorded separately from authority admission. The current source remains `DECLARED`, `default=DENY`, `remote=false`. Because no trusted-issuer verifier for an admitted, action-specific authorization receipt is bound to this bridge, even a plausible grant-shaped JSON object cannot authorize execution.
- `callableOURSELFExecutionAgentNotExposed`: each preflight now probes only the existing local OURSELFD `GET /health`. The service is reachable and READY, but its exposed capability is only `CREATE_LOCAL_WITNESS`, not `REALIZE_ACTIONGPT_EXECUTION`. No actuator or `POST /v1/actions` was invoked.
- `institutionalStandingUnresolved`: each preflight recontacts and hashes the current OURSELFECOSYSTEM manifest. The manifest still reports institution/environment `UNRESOLVED_RECONTACT_REQUIRED`, launch/admission `NOT_ESTABLISHED`, and effect authority `NOT_CONFERRED_BY_THIS_MANIFEST`. Bridge code cannot promote these standing fields.

Added `src/preflight.mjs` for read-only dependency recontact, `scripts/test-preflight.mjs` for fail-closed and capability-mismatch tests, and extended the OpenAPI response contract. Preflight rejects extra request properties to keep the digest bound to exactly `commandId` and `mode`. It remains `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`, never dispatches, and always reports `externalEffect=false`.

The actual Custom GPT POST remains uncorrelated until its Preview transcript returns an origin receipt ID created by this implementation. The direct loopback validation receipt is not evidence of a GPT-origin call. No execution, actuator call, commit, push, or PipePortal source change was performed in this engineering pass.


Post-restart integration verification: a direct authenticated POST to the public `https://gbtself.getmomentum.cloud/REALIZE/ACTIONGPT` route returned HTTP 200, `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`, correlation receipt `e3ed183c-9a68-4516-9129-ececc4ee08b7`, `execution.dispatched=false`, and `externalEffect=false`. This was a direct public-host test, not a Custom GPT call. The strict contract test rejected an extra `dispatch` field with HTTP 400 / `REQUEST_OUT_OF_CONTRACT`; it also performed no dispatch or external effect.


## Actual Custom GPT preflight invocation verified (2026-10-24T18:25:08.683Z)

A single message was submitted in the actual `SELFCOMM · GPTSELF MUTATOR.` Custom GPT conversation requesting only `realizeActionGptPreflight` with the exact body `{"commandId":"REALIZE_ACTIONGPT","mode":"preflight"}`. The UI presented its one-time action-consent control; “Allow once” was selected once. The Custom GPT surfaced the structured preflight JSON.

The transcript's origin receipt ID `d7d26991-cb80-4dd0-a586-43585640cbff` matched the local append-only bridge audit record at `2026-10-24T18:25:08.683Z`, method `POST`, route `/REALIZE/ACTIONGPT`, result `PREFLIGHT_BLOCKED`, and request-contract SHA-256 `a21da6bc5ff6c9bdf6273ad4cb5ef81c57c3e1b47958ca759bba026c724855bc`. This establishes an actual Custom GPT transcript-to-origin correlation for this one preflight request. The Custom GPT did not expose the HTTP status; it is not inferred from the local execution-agent health status.

The response remains `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`. Execution was not requested or dispatched, `externalEffect=false`, no retry or additional route/action was used, and no commit or push occurred. The current authority declaration remains `DECLARED` with `default=DENY` and `remote=false`; the local OURSELFD service exposes only `CREATE_LOCAL_WITNESS`, not `REALIZE_ACTIONGPT_EXECUTION`; institutional launch/admission and effect authority remain unestablished. The returned preflight field `requestContractObservedFromActualAction=false` is preserved verbatim as a runtime-produced field; independent transcript-to-receipt correlation was determined afterward from the matching request ID and digest.


## Third Eye / REVERSELF gate implementation (2026-10-24)

This candidate now evaluates the three execution blockers through a read-only, fail-closed gate compiler in `src/reverself.mjs`. The preflight response includes `observations.thirdEyeReverSelf` with separate gates for:

- exact Action execution contract established and bound to the candidate build;
- a bounded, Ed25519-signed, runtime/command/capability-specific execution authorization receipt;
- a callable OURSELFD service exposing `REALIZE_ACTIONGPT_EXECUTION` with `EXECUTABLE` readiness and a matching capability-contract digest;
- a signed institutional admission receipt that binds the current manifest digest, action contract and effect boundary, from a separately trusted institutional issuer.

The gate engine performs local file recontact, signature verification, digest matching, lifetime checks, issuer-purpose checks and scope validation. It makes no HTTP action calls, does not generate keys, and cannot update authority or institutional-standing files. Its output is evidence about preconditions only, not authorization by itself. `POST /REALIZE/ACTIONGPT` remains preflight-only and always returns `execution.dispatched=false` and `externalEffect=false`.

### Contracts and independently provisioned preimages

- `config/third-eye-reverself.v1.json`: default-deny evaluator contract and externally expected evidence locations.
- `config/gbtself-action-execution-contract.template.json` and `config/gbtself-action-execution-contract.schema.json`: exact execution-contract shape; target remains unresolved and must not be invented.
- `config/gbtself-action-request-schema.template.json` and `config/gbtself-action-response-contract.template.json`: placeholders that are deliberately not admissible. The contract gate requires exact request/response schema artifacts, matching raw-byte SHA-256 digests, explicit required properties, and `additionalProperties: false`.
- `config/gbtself-execution-authorization.schema.json`: short-lived action-specific authorization receipt contract.
- `config/gbtself-institutional-admission.schema.json`: independent institutional-admission and effect-authority receipt contract.
- `config/gbtself-trusted-issuers.schema.json` and `config/gbtself-trusted-issuers.template.json`: default-deny issuer registry schema/template. It intentionally contains no public keys and trusts no issuer by default.

Production evaluation requires the externally governed issuer registry at `~/OURSELF/identity/gbtself-trusted-issuers.v1.json` and the registry SHA-256 pinned separately through `GBTSELF_TRUST_REGISTRY_SHA256` in the service supervisor environment. A registry cannot authenticate itself. The two issuer purposes must be distinct: `EXECUTION_AUTHORITY` and `INSTITUTIONAL_ADMISSION`. Do not generate these keys from the bridge and do not paste private key material into this repository.

The expected live artifacts are `~/OURSELF/identity/gbtself-action-execution-contract.v1.json`, `gbtself-execution-authorization.v1.json`, and `gbtself-institutional-admission.v1.json`. They are not created automatically. The action contract requires a real, independently reviewed target and request/response contract. Authorization must be signed by a trusted execution-authority issuer. Institutional admission must be signed by a separate trusted institution issuer, bind the current `OURSELFECOSYSTEM` manifest digest and explicitly confer effect authority for this exact boundary. No manifest declaration or unsigned grant-shaped JSON is sufficient.

The currently recontacted OURSELFD health endpoint still exposes only `CREATE_LOCAL_WITNESS`, with no `REALIZE_ACTIONGPT_EXECUTION`, no executable-readiness statement, and no matching capability-contract digest. The current authority declaration remains `DECLARED` / `default=DENY` / `remote=false`. The preflight treats that `remote=false` as an explicit denial, so even otherwise-valid synthetic signed receipts cannot override it. The current ecosystem manifest also reports unresolved institution/environment and launch/admission not established. A separate signed action admission cannot promote those baseline institutional standings; they must be resolved through the actual institutional jurisdiction first. These facts are blockers, not fields the bridge is allowed to rewrite. The unrelated ALCHEMYGENESIS admission does not apply to GBTSELF.

### Verification boundary

`scripts/test-reverself.mjs` contains isolated synthetic fixtures using ephemeral test-only Ed25519 keys to exercise successful cryptographic verification plus default-deny, unpinned-registry, tampered-signature, same-issuer rejection and missing capability readiness. Passing these tests proves only the local verifier mechanism against fixtures. It does not admit the live GBTSELF command, establish institutional standing, or expose a real execution actuator.

No external authorization artifact was provisioned, no authority or ecosystem manifest was changed, no OURSELFD actuator was called, no execution action was dispatched, and no commit or push was performed in this engineering pass. The candidate implementation is now loaded by the local GBTSELF bridge process (PID 55742). Twelve unit tests pass; Node syntax checks, OpenAPI YAML parsing, and config/schema JSON parsing pass. One direct loopback POST preflight at 2026-10-24T19:24:33.279Z returned HTTP 200 and `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE` with all four Third Eye gates false. The public health endpoint also returned HTTP 200 after restart. The POST was a local preflight integration check, not a Custom GPT Action invocation; it made no execution dispatch and caused no external effect. Receipts: `evidence/third-eye-reverself-live-preflight-20261024.json` and `evidence/third-eye-reverself-implementation-20261024.json`.

## REVERSELF revision 2: independent gate verification (2026-10-24T19:28Z)

### REVERSELF gate matrix and agent contract schema

Two additional versioned artifacts define the remaining runtime preimages without fabricating any of them:

- `config/gbtself-reverself-gate-matrix.v1.json` enumerates the four independent gates: exact execution contract, execution authority, callable execution agent, and institutional admission. Each gate has a distinct missing-state, evidence list, and promotion rule. The matrix requires all four gates, rejects self-issued authority, and forbids treating health or a capability label as proof of executable readiness.
- `config/gbtself-execution-agent-contract.schema.json` defines the exact runtime attestation needed for `REALIZE_ACTIONGPT_EXECUTION`, including agent identity, runtime/capability identity, READY/EXECUTABLE readiness, contract digest, build digest, instance identity, single-dispatch protocol, and explicit effect boundary. This is a schema only. It does not make OURSELFD expose the capability.
- `src/reverself.mjs` now includes both new static artifacts in its source/build digest set, so changes to the gate matrix or agent contract schema alter the candidate build identity.

The actual OURSELFD service still does not provide the requested capability descriptor, and the actual endpoint, request/response contracts, issuer pin, signed authority receipt, remote-execution permission, and institutional admission have not been provisioned. Therefore this configuration work does not change the live decision: default deny, preflight only, no dispatch.

The evaluator was refined so action execution authority and institutional admission are assessed independently. A signed institutional receipt can be cryptographically verified while execution authority remains denied; it cannot promote baseline institutional standing when the current manifest still says institution/environment unresolved or launch/admission not established. The current authority declaration's `remote=false` is an explicit denial and is not overridden by a grant-shaped object or by an otherwise valid synthetic signature.

The trust registry is now rejected if it reuses an Ed25519 public key across issuer entries, even when issuer names differ. The action contract is hash-bound to the raw request-schema and response-contract artifacts, the active bridge build, and an explicit effect boundary. Empty or template-only schema artifacts are not admitted.

Revision 2 is loaded in local bridge PID `56435`, build SHA-256 `99acb588c4111ea240979f93f0e24a3784b4f1f0795ac1a02fdfc91d037887a8`. Thirteen tests pass, including separation of the admission gate from missing action authority. Direct loopback preflight request `21f28c4d-d60e-4bf9-8ea6-06338dddd7f1` returned HTTP 200, `BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`, and all four gates remained false. The public health route returned HTTP 200 after restart. No action dispatch or external effect occurred.

Revision-2 evidence:
- `evidence/third-eye-reverself-live-preflight-20261024-r2.json`
- `evidence/third-eye-reverself-implementation-20261024-r2.json`
- `~/OURSELF/third_eye/runtime_reality/SELFREALIZE-20261024T192842Z-GBTSELF-REVERSELF-R2.json`

The GBTSELF runtime is preflight-only. The live execution target, request/response schemas, externally governed issuer registry and digest pin, signed execution authorization, actual OURSELFD capability, and independently established institutional standing remain unprovisioned. No authority file, institutional manifest, OURSELFD capability registry, PipePortal source, or tunnel configuration was changed. No commit or push was performed.

## GPT session rollout (2026-11-17)

Use `openapi.gpt-session-preflight.yaml` for each Custom GPT. It exposes only the verified public health check and authenticated no-dispatch preflight. See `GPT-SESSION-ROLLOUT-20261117.md` for per-GPT setup and verification.

## 2026-12-02 — Dynamic OURSELFD health recontact

GBTSELF no longer assumes the historical OURSELFD port `49307`. The current OURSELFD LaunchAgent binds an ephemeral loopback port and publishes its identity in its private `runtime.json`. The GBTSELF LaunchAgent now supplies `GBTSELF_OURSELFD_RUNTIME_FILE`; preflight validates the file as regular/non-symlink and private, derives the current loopback endpoint, then binds the health response to PID, port, host, instance ID, and boot ID.

Local Mac validation: 15/15 preflight/Reverself tests passed. The current health recontact is `READY`, with only `CREATE_LOCAL_WITNESS` exposed. `REALIZE_ACTIONGPT_EXECUTION` remains unavailable; current authority is `default=DENY` / `remote=false`, institutional admission is unresolved, and the action contract is not established. No dispatch or external effect occurred. Receipt: `evidence/OURSELFD-DYNAMIC-HEALTH-RECONTACT-20261202.json`.

## Source-of-truth integration

This runtime is now version-controlled under `ourself-agent-bridge-kernel/runtime/gbtself-action-bridge/`. It is the source for the local GBTSELF Action bridge deployment. The local LaunchAgent remains a deployment substrate; no token values or private key bytes are committed.

The December 2 dynamic OURSELFD recontact patch is included in `src/preflight.mjs` and `src/server.mjs`. The exact live deployment receipt is `evidence/OURSELFD-DYNAMIC-HEALTH-RECONTACT-20261202.json`.


## GPTSELF Local Bridge surface (2026-12-03)

The authenticated GBTSELF service now has three additional bounded operations for the SELFΤELLIGENCE Local Bridge GPT surface:

- `GET /v1/inspect`: fixed loopback health inspection of PipePortal, GBTSELF, ÆTHERNET Agent Bridge, Third Eye, and MetaSelfPi.
- `POST /v1/check`: GPTSELF preflight gate recontact only; never dispatches. Exact body: `{"mode":"preflight"}`.
- `POST /v1/research`: Apple Developer Documentation search through the pinned local `@kimsungwhee/apple-docs-mcp@1.0.26` MCP server.

OpenAPI Action schema: `openapi.local-bridge.yaml`. Boot/configuration guide: `GPTSELF-LOCAL-BRIDGE-BOOT.md`. All three routes require the existing GBTSELF Bearer credential. No arbitrary shell, filesystem mutation, or execution-dispatch tool is exposed. Each request returns a persisted origin receipt.
