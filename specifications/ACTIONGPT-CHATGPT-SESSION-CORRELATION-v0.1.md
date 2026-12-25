# ACTIONGPT — ChatGPT Session Correlation Contract v0.1

Status: SOURCE IMPLEMENTED ON CAMPAIGN BRANCH / NOT EXECUTED

## Input

MCP tool-call request metadata:

```json
{
  "params": {
    "_meta": {
      "openai/session": "ANONYMIZED_CONVERSATION_ID"
    }
  }
}
```

The value is optional. Absence is normal and must not block the tool.

## Processing

1. Authenticate the MCP client using the existing server-side client registry.
2. Resolve the authenticated `clientId` and `principal`; ignore caller-supplied identity claims.
3. Read `params._meta["openai/session"]` only when it is a string between 1 and 512 characters.
4. Compute SHA-256 over the authenticated client ID, principal, and provider value separated by fixed delimiters.
5. Discard the raw provider value; never persist or log it.
6. Resolve or create an opaque bridge-local UUID correlation reference.
7. Expire the mapping at the configured MCP session TTL.
8. Return only the bridge-local reference and correlation status.

## Tool

Name: `gptself.session_context`

Arguments: empty object.

Read-only annotation: true.

Output fields:
- `provider`
- `correlation_available`
- `correlation_ref`
- `correlation_source`
- `correlation_scope`
- `metadata_assurance`
- `session_history_access`
- `project_access`
- `account_access`
- `authorization_granted`
- `raw_session_identifier_retained`

## Denials

The tool does not:
- retrieve or reconstruct ChatGPT messages;
- read a ChatGPT Project;
- authenticate a ChatGPT account;
- authorize an action;
- grant a session to another principal;
- persist raw provider metadata;
- establish a permanent user identity.

## Security notes

The provider metadata is correlation-only and must be treated as unverified. A valid MCP bearer/OAuth token establishes the bridge's authenticated client binding; the anonymized provider session value does not.

The current campaign implementation uses the existing SELFMCP bootstrap bearer-token registry. That registry is not a complete OAuth 2.1 authorization server. ChatGPT deployment remains blocked until the OAuth protected-resource and authorization-server contract is implemented and configured.

## Tests required

- metadata present and valid;
- metadata absent;
- empty, oversized, or wrong-type metadata;
- argument-based spoof attempt;
- same authenticated principal across multiple MCP sessions;
- different principal isolation;
- raw value absent from output, logs, and persisted state;
- correlation expiry;
- MCP session deletion;
- token revocation and reauthentication.
