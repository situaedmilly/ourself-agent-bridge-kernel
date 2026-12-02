# GBTSELF GPT Session Rollout · 2026-11-17

## Canonical Action endpoint

`https://gbtself.getsituated.online`

Do not use `https://gbtself.getmomentum.cloud` for GPT Actions. That hostname routes to PipePortal and is currently denied by its independent admission gate.

## Importable OpenAPI

Local Mac file:
`/Users/millysituated/RUORA-worktrees/gbtself-action-bridge-001/openapi.yaml`

OpenAPI: 3.1.0  
Schema version: 0.2.1  
Server URL: `https://gbtself.getsituated.online`

## Per-Custom-GPT setup

Each Custom GPT stores its own Action configuration. A shared endpoint does not automatically install an Action into every GPT.

For each GPT that should call GBTSELF:
1. Open that GPT in the GPT editor and select Configure → Actions.
2. Import or paste `openapi.gpt-session-preflight.yaml`. It exposes only the verified health and preflight operations.
3. Set Authentication to API Key, auth type Bearer.
4. Paste the existing GBTSELF ingress token from the Mac clipboard into the credential field only. Never put it in the OpenAPI document, instructions, chat, or logs.
5. Save the GPT and run the Action from Preview.

The bearer token is stored on OURSELFMAC.local at `~/.config/ourself-gbtself/ingress-token`, file mode 0600. It was copied to the Mac clipboard for the operator to paste into the GPT credential field. The token is not recorded here.

## Test sequence per GPT

1. Call `GET /health`. Expected HTTP 200 and `service=GBTSELF_ACTION_BRIDGE`.
2. Call `POST /REALIZE/ACTIONGPT` with exactly:
   `{"commandId":"REALIZE_ACTIONGPT","mode":"preflight"}`
3. Expected: HTTP 200, `status=BLOCKED_BY_MISSING_RUNTIME_PREIMAGE`, a persisted `originReceipt.requestId`, `execution.dispatched=false`, `externalEffect=false`.
4. Correlate the request ID in the GPT transcript with the local append-only bridge audit log before claiming GPT-to-origin pairing.

## Current endpoint limitations

- `GET /v1/reality` and `GET /reality` remain unavailable. PipePortal returns HTTP 403 `PORTAL_ADMISSION_DENIED` because its trust bundle is unverified and the admission envelope is absent. The bridge fails closed.
- The public bridge currently returns HTTP 502 for these read routes. Do not bypass PipePortal or represent these reads as working.
- `POST /REALIZE/ACTIONGPT` is preflight only. No execution is dispatched.
- No callable OURSELF execution agent, action-specific execution authority, or institutional admission has been established.

## Current rollout state

- Named AETHERBRIDGE connector: connected, four Cloudflare edge connections.
- Public HTTPS health: PASS.
- Public authenticated preflight: PASS, blocked by design, origin receipt persisted.
- OpenAPI v0.2.1: server URL updated to the verified `.online` hostname.
- Existing saved GPT editor witness still records the old `.cloud` URL. Update each intended GPT individually and verify its actual Preview invocation.
