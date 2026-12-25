# GPTSELF METAREALITY — ACTIONGPT BRIDGE AB-001

Status: IMPLEMENTATION CANDIDATE / NOT DEPLOYED / NOT ADMITTED

## Purpose

Establish a governed bidirectional interaction architecture between ChatGPT-native interaction surfaces and independently hosted GPTSELF action infrastructure.

The first supported direction is ChatGPT → GPTSELF through a remote MCP server. The reciprocal direction is GPTSELF → OpenAI through the Responses API and API-managed Conversations. These are distinct integrations and must not be represented as one shared ChatGPT session.

## Ontology

- GPTSELF: the intelligence/context environment participating in the bridge.
- ACTIONGPT: the bounded action and tool invocation domain.
- ACTIONSELFGPT: the GPTSELF-side action runtime and capability participant.
- ACTIONGPTENDPOINT: independently identifiable interaction boundary.
- ACTIONPORTAL: authenticated ingress and capability admission boundary.
- ACTIONPIPE: request/response and event transport.
- SESSIONSELF: session correlation record, not conversation ownership.
- ACTIONPOLICY: capability, target, scope, approval, and revocation evaluation.
- ACTIONDISPATCH: dispatches only a named, admitted operation.
- ACTIONWITNESS: verifies execution observations and receipts.
- DATASELF: durable lineage and receipt custody.

## Topology

`ChatGPT conversation → custom MCP client → ACTIONGPT Portal → SELFMCP transport → identity binding → ACTIONPOLICY → bounded dispatcher → private GPTSELF runtime → receipt → ChatGPT`

The reciprocal API path is separate:

`GPTSELF host → OpenAI Responses API → API-managed Conversation → remote MCP tools → GPTSELF action service`

A Responses API Conversation is not a ChatGPT-native conversation or Project.

## First milestone: ChatGPT session correlation

The existing SELFMCP transport already provides:
- Streamable HTTP MCP transport at `POST /mcp`;
- server-side client/principal binding;
- opaque MCP session IDs;
- cross-client session isolation;
- expiry and DELETE invalidation;
- read-only capability discovery.

AB-001 adds `gptself.session_context`, a read-only MCP tool that reports whether ChatGPT supplied `params._meta["openai/session"]`.

The provider value is:
- accepted only as optional correlation metadata;
- scoped to the authenticated client installation and principal;
- hashed before storage;
- never retained in raw form;
- mapped to a bridge-generated opaque correlation reference;
- held in memory with the MCP session TTL;
- never used as an authorization, identity-proof, account-access, Project-access, or history-access credential.

The tool explicitly returns:
- `session_history_access: false`;
- `project_access: false`;
- `account_access: false`;
- `authorization_granted: false`;
- `raw_session_identifier_retained: false`.

The provider metadata is marked `UNVERIFIED_CORRELATION_METADATA`. It is useful for grouping tool calls, not proving who the user is.

## Authentication and ChatGPT installation

For a protected ChatGPT custom MCP server, the deployment profile must implement the MCP OAuth 2.1 authorization requirements:
- HTTPS resource server;
- OAuth protected-resource metadata;
- authorization-server metadata;
- resource/audience binding;
- PKCE and supported client registration mode (CIMD or DCR);
- scoped access tokens;
- token expiry, refresh, revocation, and scope reduction;
- per-request token validation.

The current SELFMCP branch's environment-provisioned bearer-token registry is a bootstrap identity mechanism, not a complete OAuth 2.1 authorization server. It must not be described as ChatGPT OAuth-ready.

The initial exposed tools remain read-only. No arbitrary shell, filesystem, process, repository mutation, or external side-effect tool is admitted.

## API reciprocal path

Use the OpenAI Responses API with `server_url` for remote MCP tools and OAuth authorization supplied by the GPTSELF host. Use the Conversations API for API-managed conversation continuity.

Keep the following identifiers separate:
- ChatGPT anonymized session correlation reference;
- MCP transport session ID;
- GPTSELF endpoint ID;
- API Conversation ID;
- API Response ID;
- action request ID;
- action execution ID;
- receipt ID.

No API credential grants access to the user's ChatGPT-native private conversation or Project.

## Constitutional invariants

- Endpoint identity ≠ provider label.
- Session correlation ≠ user authentication.
- Session correlation ≠ conversation history access.
- Project reference ≠ Project access.
- Tool discovery ≠ capability admission.
- Authentication ≠ authorization.
- Authorization ≠ actuation.
- Actuation receipt ≠ independently witnessed effect.
- API Conversation ≠ ChatGPT-native conversation.
- Continuity ≠ identity collapse.
- No client-supplied principal or authority claim is trusted.
- No AgentBridge credential is reused for SELFMCP.
- No OSOS admission is synthesized by the MCP provider adapter.

## Execution phases

1. AB-001.1: isolated branch and CBR baseline.
2. AB-001.2: session correlation tool and regression tests.
3. AB-001.3: OAuth 2.1 protected-resource/authorization-server integration.
4. AB-001.4: ChatGPT custom MCP installation and live read-only qualification.
5. AB-001.5: durable request/receipt correlation in DATASELF.
6. AB-001.6: API Responses + Conversations reciprocal integration.
7. AB-001.7: capability admission and bounded action proposals; actuation remains blocked until real OSOS authority and durable receipt requirements are satisfied.
8. AB-001.8: independent witness, revocation, recovery, and cross-client isolation qualification.

## Acceptance criteria

- ChatGPT discovers the remote MCP server over HTTPS.
- OAuth authentication is performed using the configured supported flow.
- Tools/list returns only approved read-only tools.
- A real ChatGPT tool call includes the optional session metadata.
- The bridge returns a stable opaque correlation reference within the authenticated principal scope.
- The raw provider session identifier is not stored or returned.
- Missing metadata does not block the tool call.
- Correlation metadata cannot be supplied through tool arguments as a substitute.
- No history, Project, or account access is claimed.
- API-managed conversations remain distinct from ChatGPT-native sessions.
- Revocation, expiry, replay, and cross-client isolation are tested.
- A live independent ChatGPT client session is recorded before M7 qualification.

## Current implementation boundary

The session correlation source and tests have been added on the isolated campaign branch. The source has not been executed in this environment. OAuth, live ChatGPT installation, durable receipt lineage, API reciprocal integration, deployment, OSOS admission, and action actuation remain outstanding.
