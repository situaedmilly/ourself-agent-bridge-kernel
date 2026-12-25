import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createSELFMCPServer } from "../runtime/selfmcp/server.js";

const tokenA = "client-a-test-token-012345678901234567890";
const tokenB = "client-b-test-token-012345678901234567890";
const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");

async function fixture() {
  const service = createSELFMCPServer({
    clients: new Map([
      ["client-a", { clientId: "client-a", principal: "principal:a", tokenHash: hash(tokenA), enabled: true }],
      ["client-b", { clientId: "client-b", principal: "principal:b", tokenHash: hash(tokenB), enabled: true }]
    ]),
    host: "127.0.0.1",
    port: 0
  });
  const started = await service.start();
  return { service, base: "http://127.0.0.1:" + started.port };
}

async function post(base, token, body, sessionId) {
  return fetch(base + "/mcp", {
    method: "POST",
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(sessionId ? { "mcp-session-id": sessionId, "mcp-protocol-version": "2025-03-26" } : {})
    },
    body: JSON.stringify(body)
  });
}

test("M1: transport rejects unknown credentials and reports transport-only health", async () => {
  const { service, base } = await fixture();
  try {
    const health = await fetch(base + "/health");
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), {
      service: "SELFMCP", state: "TRANSPORT_READY", authority: "NOT_ASSERTED"
    });
    const denied = await post(base, "wrong-token", { jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    assert.equal(denied.status, 401);
  } finally { await service.stop(); }
});

test("M2/M5: initialize creates identity-bound session; another client cannot reuse it", async () => {
  const { service, base } = await fixture();
  try {
    const initialized = await post(base, tokenA, {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test-client", version: "1" } }
    });
    assert.equal(initialized.status, 200);
    const sessionId = initialized.headers.get("mcp-session-id");
    assert.ok(sessionId);
    assert.equal(sessionId.length >= 40, true);
    const body = await initialized.json();
    assert.equal(body.result.serverInfo.name, "SELFMCP");

    const spoofed = await post(base, tokenB, { jsonrpc: "2.0", id: 2, method: "ping" }, sessionId);
    assert.equal(spoofed.status, 404);

    const notification = await post(base, tokenA, { jsonrpc: "2.0", method: "notifications/initialized" }, sessionId);
    assert.equal(notification.status, 202);

    const ping = await post(base, tokenA, { jsonrpc: "2.0", id: 3, method: "ping" }, sessionId);
    assert.equal(ping.status, 200);
    assert.deepEqual((await ping.json()).result, {});
  } finally { await service.stop(); }
});

test("M3: tools/list exposes contract discovery only, not an unadmitted actuator", async () => {
  const { service, base } = await fixture();
  try {
    const init = await post(base, tokenA, {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } }
    });
    const sessionId = init.headers.get("mcp-session-id");
    await post(base, tokenA, { jsonrpc: "2.0", method: "notifications/initialized" }, sessionId);
    const listed = await post(base, tokenA, { jsonrpc: "2.0", id: 2, method: "tools/list" }, sessionId);
    assert.equal(listed.status, 200);
    const tools = (await listed.json()).result.tools;
    assert.deepEqual(tools.map((tool) => tool.name), ["ourself.capabilities", "gptself.session_context"]);

    const called = await post(base, tokenA, {
      jsonrpc: "2.0", id: 3, method: "tools/call",
      params: { name: "ourself.capabilities", arguments: {} }
    }, sessionId);
    assert.equal(called.status, 200);
    const result = (await called.json()).result;
    assert.equal(result.isError, false);
    assert.match(result.content[0].text, /ARCHITECTURE_CONTRACT_NOT_DEPLOYED/);

    const unadmitted = await post(base, tokenA, {
      jsonrpc: "2.0", id: 4, method: "tools/call",
      params: { name: "repo.status", arguments: {} }
    }, sessionId);
    assert.equal((await unadmitted.json()).result.isError, true);
  } finally { await service.stop(); }
});

test("M5: session deletion revokes the session", async () => {
  const { service, base } = await fixture();
  try {
    const init = await post(base, tokenA, {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } }
    });
    const sessionId = init.headers.get("mcp-session-id");
    const deleted = await fetch(base + "/mcp", {
      method: "DELETE",
      headers: { authorization: "Bearer " + tokenA, "mcp-session-id": sessionId }
    });
    assert.equal(deleted.status, 204);
    const after = await post(base, tokenA, { jsonrpc: "2.0", id: 2, method: "ping" }, sessionId);
    assert.equal(after.status, 404);
  } finally { await service.stop(); }
});

test("M5: expired sessions cannot be revived by activity", async () => {
  let currentTime = 1000;
  const service = createSELFMCPServer({
    clients: new Map([
      ["client-a", { clientId: "client-a", principal: "principal:a", tokenHash: hash(tokenA), enabled: true }]
    ]),
    host: "127.0.0.1",
    port: 0,
    now: () => currentTime,
    sessionTtlMs: 100
  });
  const started = await service.start();
  const base = "http://127.0.0.1:" + started.port;
  try {
    const init = await post(base, tokenA, {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } }
    });
    const sessionId = init.headers.get("mcp-session-id");
    currentTime = 1200;
    const expired = await post(base, tokenA, { jsonrpc: "2.0", id: 2, method: "ping" }, sessionId);
    assert.equal(expired.status, 404);
  } finally { await service.stop(); }
});


test("GPTSELF session correlation records only a scoped opaque reference, never the provider value", async () => {
  const { service, base } = await fixture();
  try {
    const init = await post(base, tokenA, {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "chatgpt", version: "test" } }
    });
    const sessionId = init.headers.get("mcp-session-id");
    await post(base, tokenA, { jsonrpc: "2.0", method: "notifications/initialized" }, sessionId);

    const providerSession = "ANONYMIZED-OPENAI-SESSION-FIXTURE-DO-NOT-RETAIN";
    const request = {
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: {
        name: "gptself.session_context",
        arguments: {},
        _meta: { "openai/session": providerSession }
      }
    };
    const first = await post(base, tokenA, request, sessionId);
    assert.equal(first.status, 200);
    const firstResult = (await first.json()).result;
    assert.equal(firstResult.isError, false);
    const firstContext = JSON.parse(firstResult.content[0].text);
    assert.equal(firstContext.correlation_available, true);
    assert.equal(firstContext.correlation_source, "params._meta[openai/session]");
    assert.equal(firstContext.correlation_scope, "authenticated_client_and_principal_scoped");
    assert.equal(firstContext.session_history_access, false);
    assert.equal(firstContext.project_access, false);
    assert.equal(firstContext.account_access, false);
    assert.equal(firstContext.authorization_granted, false);
    assert.equal(firstContext.raw_session_identifier_retained, false);
    assert.notEqual(firstContext.correlation_ref, providerSession);
    assert.equal(JSON.stringify(firstContext).includes(providerSession), false);

    const second = await post(base, tokenA, { ...request, id: 3 }, sessionId);
    const secondContext = JSON.parse((await second.json()).result.content[0].text);
    assert.equal(secondContext.correlation_ref, firstContext.correlation_ref);
  } finally { await service.stop(); }
});

test("GPTSELF session correlation is unavailable without provider metadata and cannot be supplied as tool arguments", async () => {
  const { service, base } = await fixture();
  try {
    const init = await post(base, tokenA, {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } }
    });
    const sessionId = init.headers.get("mcp-session-id");
    await post(base, tokenA, { jsonrpc: "2.0", method: "notifications/initialized" }, sessionId);

    const spoof = await post(base, tokenA, {
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name: "gptself.session_context", arguments: { "openai/session": "caller-spoof" } }
    }, sessionId);
    assert.equal((await spoof.json()).result.isError, true);

    const read = await post(base, tokenA, {
      jsonrpc: "2.0", id: 3, method: "tools/call",
      params: { name: "gptself.session_context", arguments: {} }
    }, sessionId);
    const context = JSON.parse((await read.json()).result.content[0].text);
    assert.equal(context.correlation_available, false);
    assert.equal(context.correlation_ref, null);
    assert.equal(context.authorization_granted, false);
  } finally { await service.stop(); }
});

test("GPTSELF provider correlation is isolated by authenticated client and principal", async () => {
  const { service, base } = await fixture();
  try {
    async function open(token, clientName) {
      const init = await post(base, token, {
        jsonrpc: "2.0", id: 1, method: "initialize",
        params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: clientName, version: "1" } }
      });
      const sessionId = init.headers.get("mcp-session-id");
      await post(base, token, { jsonrpc: "2.0", method: "notifications/initialized" }, sessionId);
      return sessionId;
    }
    const sessionA = await open(tokenA, "client-a");
    const sessionB = await open(tokenB, "client-b");
    const providerSession = "same-provider-session";
    async function read(token, sessionId, id) {
      const response = await post(base, token, {
        jsonrpc: "2.0", id, method: "tools/call",
        params: { name: "gptself.session_context", arguments: {}, _meta: { "openai/session": providerSession } }
      }, sessionId);
      return JSON.parse((await response.json()).result.content[0].text).correlation_ref;
    }
    const refA = await read(tokenA, sessionA, 2);
    const refB = await read(tokenB, sessionB, 3);
    assert.notEqual(refA, refB);
  } finally { await service.stop(); }
});
