# GPTSELF · OURSELF Local Bridge

**Release:** 0.1.0  
**Runtime:** GBTSELF Action Bridge on `127.0.0.1:49321`  
**Public Action origin:** `https://gbtself.getsituated.online`  
**OpenAPI:** `openapi.local-bridge.yaml`

## Purpose

Expose the three GPT surface operations shown by SELFΤELLIGENCE Local Bridge through the existing authenticated GBTSELF ingress:

1. **Inspect** → `GET /v1/inspect`: bounded, read-only loopback health probes of PipePortal, GBTSELF, ÆTHERNET Agent Bridge, Third Eye and MetaSelfPi. Every result distinguishes a responding service from an unreachable service and carries a persisted origin receipt.
2. **Check** → `POST /v1/check`: recontacts GPTSELF preflight evidence. It returns the current gate matrix and reasons. It never dispatches.
3. **Research** → `POST /v1/research`: invokes only the pinned local `@kimsungwhee/apple-docs-mcp@1.0.26` `search_apple_docs` MCP tool.

## Authentication and execution boundary

All three operations require the existing GBTSELF Bearer credential. The credential is read from `~/.config/ourself-gbtself/ingress-token` and is never included in the OpenAPI file, receipts, or response bodies.

- `/health` is the only unauthenticated route.
- Inspect probes only fixed loopback URLs. It accepts no caller-supplied host, port, URL, command, path, or file target.
- Check accepts only `{"mode":"preflight"}` and never dispatches.
- Research accepts only `query` and optional `type`. It cannot select arbitrary MCP tools or launch arbitrary processes.
- The pre-existing `/REALIZE/ACTIONGPT` route remains preflight-only.
- The pre-existing reality routes remain behind PipePortal's independent admission gate. This bridge does not bypass that gate.

## Configure each intended GPT surface

Each Custom GPT stores its own Action schema and authentication configuration. Import `openapi.local-bridge.yaml` into the Actions section of the intended GPT. Set Authentication to **API Key → Bearer** and use the existing GBTSELF ingress credential in the credential field only. Do not paste it into the schema, instructions, or chat.

The three Action operations then appear as:

- `inspectOurselfRuntime`
- `checkGptselfBridgePreflight`
- `researchAppleDeveloperDocumentation`

The ChatGPT GPT editor itself is not modified by a local file update. After importing the schema and saving the GPT, invoke each Action from Preview and correlate the returned `originReceipt.requestId` with `evidence/action-invocations.jsonl`. Do not claim a GPT-to-origin round trip until this correlation is observed.

## Boot and verify

The Mac LaunchAgent remains `com.ourself.gbtself.action-bridge`. It runs the existing service at port 49321 behind the existing AETHERBRIDGE tunnel. The new routes are backward-compatible additions; no tunnel, DNS, or PipePortal configuration change is required.

After deployment, verify:

1. `GET /health` returns `GBTSELF_ACTION_BRIDGE / LISTENING`.
2. Authenticated `GET /v1/inspect` returns five fixed service observations and a persisted origin receipt.
3. Authenticated `POST /v1/check` returns the current preflight state, with `dispatch=false`.
4. Authenticated `POST /v1/research` returns Apple Docs MCP search results and a persisted origin receipt.
5. Missing Bearer authentication returns HTTP 401; extra request properties return HTTP 400.

## Current runtime interpretation

An unavailable MetaSelfPi endpoint is reported as `UNREACHABLE`, not promoted to ready. PipePortal's health payload currently reports `portal_trust.configured=false` and protocol listeners disabled. The Check operation therefore reports the current preflight blocker. Neither fact is hidden to make the GPT surface appear green.

This bridge exposes useful GPT-to-OURSELF communication and observation. It does not grant host execution authority, OSOS authority, or a callable arbitrary-command executor.
