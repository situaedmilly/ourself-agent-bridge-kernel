import http from "node:http";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTRACT_PATH = path.resolve(HERE, "../../contracts/selfmcp-gateway.v0.1.json");
const PROTOCOL_VERSION = "2025-03-26";
const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_BODY_BYTES = 1024 * 1024;
const CAPABILITY_TOOL = "ourself.capabilities";
const SESSION_CONTEXT_TOOL = "gptself.session_context";

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const safeEqual = (a, b) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

function loadClients(raw) {
  if (!raw) throw new Error("SELFMCP_CLIENTS_JSON_REQUIRED");
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error("SELFMCP_CLIENTS_JSON_INVALID"); }
  if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("SELFMCP_CLIENTS_EMPTY");
  const clients = new Map();
  const principals = new Set();
  const tokenHashes = new Set();
  for (const entry of parsed) {
    if (!entry || typeof entry.client_id !== "string" || !/^[a-z0-9][a-z0-9._-]{2,63}$/.test(entry.client_id)) {
      throw new Error("SELFMCP_CLIENT_ID_INVALID");
    }
    if (typeof entry.principal !== "string" || !/^[a-z0-9][a-z0-9._:-]{2,127}$/.test(entry.principal)) {
      throw new Error("SELFMCP_PRINCIPAL_INVALID");
    }
    if (typeof entry.token !== "string" || entry.token.length < 32) throw new Error("SELFMCP_TOKEN_TOO_SHORT");
    const tokenHash = sha256(entry.token);
    if (clients.has(entry.client_id)) throw new Error("SELFMCP_CLIENT_DUPLICATE");
    if (principals.has(entry.principal)) throw new Error("SELFMCP_PRINCIPAL_DUPLICATE");
    if (tokenHashes.has(tokenHash)) throw new Error("SELFMCP_TOKEN_DUPLICATE");
    principals.add(entry.principal);
    tokenHashes.add(tokenHash);
    clients.set(entry.client_id, {
      clientId: entry.client_id,
      principal: entry.principal,
      tokenHash,
      enabled: entry.enabled !== false
    });
  }
  return clients;
}

function json(res, status, body, headers = {}) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    ...headers
  });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) throw new Error("REQUEST_TOO_LARGE");
  }
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { throw new Error("JSON_INVALID"); }
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function rpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function isRequest(message) {
  return message && typeof message === "object" && !Array.isArray(message) &&
    message.jsonrpc === "2.0" && typeof message.method === "string" &&
    Object.prototype.hasOwnProperty.call(message, "id");
}

export function createSELFMCPServer({
  clients = loadClients(process.env.SELFMCP_CLIENTS_JSON),
  host = process.env.SELFMCP_BIND_HOST || "127.0.0.1",
  port = Number(process.env.SELFMCP_PORT || 49400),
  contractPath = CONTRACT_PATH,
  sessionTtlMs = SESSION_TTL_MS,
  now = () => Date.now()
} = {}) {
  const sessions = new Map();
  // Provider session identifiers are never retained. Only a client/principal-scoped
  // digest and a bridge-local correlation reference are held in memory.
  const sessionCorrelations = new Map();
  let contractPromise;

  const getContract = () => {
    contractPromise ??= readFile(contractPath, "utf8").then((raw) => JSON.parse(raw));
    return contractPromise;
  };

  const authenticate = (req) => {
    const header = req.headers.authorization;
    if (typeof header !== "string" || !header.startsWith("Bearer ")) return null;
    const token = header.slice(7);
    if (!token || token.length > 4096) return null;
    const hash = sha256(token);
    for (const client of clients.values()) {
      if (client.enabled && safeEqual(hash, client.tokenHash)) return client;
    }
    return null;
  };

  const pruneSessions = () => {
    const current = now();
    for (const [id, session] of sessions) {
      if (session.expiresAt <= current) sessions.delete(id);
    }
    for (const [digest, correlation] of sessionCorrelations) {
      if (correlation.expiresAt <= current) sessionCorrelations.delete(digest);
    }
  };

  const captureOpenAiSessionCorrelation = (params, session) => {
    const meta = params?._meta;
    const externalSession = meta && typeof meta === "object" && !Array.isArray(meta)
      ? meta["openai/session"] : null;
    if (typeof externalSession !== "string" || externalSession.length === 0 || externalSession.length > 512) return;

    // Scope the digest to the authenticated installation and principal. The raw
    // provider value is discarded immediately and is never logged or returned.
    const digest = sha256(session.clientId + "\\0" + session.principal + "\\0" + externalSession);
    const current = now();
    let correlation = sessionCorrelations.get(digest);
    if (!correlation) {
      correlation = { ref: crypto.randomUUID(), createdAt: current, expiresAt: current + sessionTtlMs };
      sessionCorrelations.set(digest, correlation);
    } else {
      correlation.expiresAt = current + sessionTtlMs;
    }
    session.openaiCorrelationRef = correlation.ref;
    session.openaiCorrelationDigest = digest;
    session.openaiCorrelationObservedAt = current;
  };

  const createSession = (client, protocolVersion) => {
    const sessionId = crypto.randomBytes(32).toString("base64url");
    const session = {
      sessionId,
      clientId: client.clientId,
      principal: client.principal,
      protocolVersion,
      createdAt: now(),
      expiresAt: now() + sessionTtlMs,
      initialized: false
    };
    sessions.set(sessionId, session);
    return session;
  };

  const authorizedSession = (req, client) => {
    const id = req.headers["mcp-session-id"];
    if (typeof id !== "string") return null;
    const session = sessions.get(id);
    if (!session || session.expiresAt <= now()) {
      sessions.delete(id);
      return null;
    }
    if (session.clientId !== client.clientId || session.principal !== client.principal) return null;
    session.expiresAt = now() + sessionTtlMs;
    return session;
  };

  const capabilityTool = {
    name: CAPABILITY_TOOL,
    title: "OURSELF capability registry",
    description: "Returns the versioned SELFMCP gateway contract and capability admission boundaries. This is static contract discovery, not live runtime health, admission, or execution.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  };

  const sessionContextTool = {
    name: SESSION_CONTEXT_TOOL,
    title: "GPTSELF session correlation",
    description: "Reports whether ChatGPT supplied an anonymized openai/session correlation value on this authenticated MCP session. Correlation only: this does not grant access to conversation history, Projects, account data, or execution authority.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  };

  const handleMessage = async (message, session, res, client = null) => {
    if (!isRequest(message)) {
      if (message?.jsonrpc === "2.0" && typeof message.method === "string" && message.method.startsWith("notifications/")) {
        if (message.method === "notifications/initialized") session.initialized = true;
        res.writeHead(202, { "cache-control": "no-store" });
        res.end();
        return true;
      }
      json(res, 400, rpcError(message?.id, -32600, "Invalid Request"));
      return true;
    }

    const id = Object.prototype.hasOwnProperty.call(message, "id") ? message.id : null;
    const params = message.params && typeof message.params === "object" ? message.params : {};

    if (message.method === "initialize") {
      if (session?.sessionId) return json(res, 400, rpcError(id, -32600, "Session already initialized"));
      const requested = params.protocolVersion;
      const protocolVersion = requested === PROTOCOL_VERSION ? requested : PROTOCOL_VERSION;
      const clientInfo = params.clientInfo && typeof params.clientInfo === "object" ? params.clientInfo : {};
      const fresh = createSession(client, protocolVersion);
      return json(res, 200, rpcResult(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "SELFMCP", version: "0.1.0" },
        instructions: "OURSELF canonical capability gateway. Tool discovery is not execution authority."
      }), { "mcp-session-id": fresh.sessionId, "mcp-protocol-version": protocolVersion });
    }

    if (!session.initialized && message.method !== "ping") {
      return json(res, 400, rpcError(id, -32002, "Session initialization notification required"));
    }

    if (message.method === "ping") return json(res, 200, rpcResult(id, {}));
    if (message.method === "tools/list") {
      return json(res, 200, rpcResult(id, { tools: [capabilityTool, sessionContextTool] }));
    }
    if (message.method === "tools/call") {
      captureOpenAiSessionCorrelation(params, session);
      const name = params.name;
      if (name === SESSION_CONTEXT_TOOL) {
        const args = params.arguments ?? {};
        if (!args || typeof args !== "object" || Array.isArray(args) || Object.keys(args).length !== 0) {
          return json(res, 200, rpcResult(id, {
            content: [{ type: "text", text: "INVALID_ARGUMENTS: gptself.session_context accepts an empty object." }],
            isError: true
          }));
        }
        return json(res, 200, rpcResult(id, {
          content: [{ type: "text", text: JSON.stringify({
            provider: "openai_chatgpt",
            correlation_available: Boolean(session.openaiCorrelationRef),
            correlation_ref: session.openaiCorrelationRef ?? null,
            correlation_source: session.openaiCorrelationRef ? "params._meta[openai/session]" : null,
            correlation_scope: "authenticated_client_and_principal_scoped",
            metadata_assurance: "UNVERIFIED_CORRELATION_METADATA",
            session_history_access: false,
            project_access: false,
            account_access: false,
            authorization_granted: false,
            raw_session_identifier_retained: false
          }, null, 2) }],
          isError: false
        }));
      }
      if (name !== CAPABILITY_TOOL) {
        return json(res, 200, rpcResult(id, {
          content: [{ type: "text", text: "CAPABILITY_NOT_ADMITTED: no actuator is currently admitted for this SELFMCP client principal." }],
          isError: true
        }));
      }
      const args = params.arguments ?? {};
      if (!args || typeof args !== "object" || Array.isArray(args) || Object.keys(args).length !== 0) {
        return json(res, 200, rpcResult(id, {
          content: [{ type: "text", text: "INVALID_ARGUMENTS: ourself.capabilities accepts an empty object." }],
          isError: true
        }));
      }
      const contract = await getContract();
      return json(res, 200, rpcResult(id, {
        content: [{ type: "text", text: JSON.stringify({
          contract: contract.contract,
          version: contract.version,
          status: contract.status,
          authority: contract.authority,
          clients: contract.clients,
          transports: contract.transports,
          capability_projection: contract.capability_projection,
          execution: contract.execution,
          invariants: contract.invariants
        }, null, 2) }],
        isError: false
      }));
    }
    if (message.method === "resources/list") return json(res, 200, rpcResult(id, { resources: [] }));
    if (message.method === "prompts/list") return json(res, 200, rpcResult(id, { prompts: [] }));
    return json(res, 200, rpcError(id, -32601, "Method not found"));
  };

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/health") {
        return json(res, 200, { service: "SELFMCP", state: "TRANSPORT_READY", authority: "NOT_ASSERTED" });
      }
      pruneSessions();
      const client = authenticate(req);
      if (!client) return json(res, 401, { error: "AUTHENTICATION_REQUIRED" }, { "www-authenticate": 'Bearer realm="SELFMCP"' });

      if (req.method === "GET" && req.url === "/mcp") {
        const session = authorizedSession(req, client);
        if (!session) return json(res, 404, { error: "SESSION_NOT_FOUND" });
        res.writeHead(405, { allow: "POST, DELETE", "cache-control": "no-store" });
        return res.end();
      }
      if (req.method === "DELETE") {
        const session = authorizedSession(req, client);
        if (!session) return json(res, 404, { error: "SESSION_NOT_FOUND" });
        sessions.delete(session.sessionId);
        res.writeHead(204, { "cache-control": "no-store" });
        return res.end();
      }
      if (req.method !== "POST" || req.url !== "/mcp") {
        return json(res, 404, { error: "NOT_FOUND" });
      }
      const contentType = String(req.headers["content-type"] || "");
      if (!contentType.toLowerCase().includes("application/json")) {
        return json(res, 415, { error: "CONTENT_TYPE_UNSUPPORTED" });
      }
      const accept = String(req.headers.accept || "");
      if (!accept.includes("application/json") || !accept.includes("text/event-stream")) {
        return json(res, 406, { error: "ACCEPT_MUST_INCLUDE_JSON_AND_EVENT_STREAM" });
      }
      const message = await readBody(req);
      if (Array.isArray(message)) return json(res, 400, rpcError(null, -32600, "Batch requests are not supported"));
      const isNotification = message && message.jsonrpc === "2.0" &&
        typeof message.method === "string" && message.method.startsWith("notifications/") &&
        !Object.prototype.hasOwnProperty.call(message, "id");
      if (!isRequest(message) && !isNotification) {
        return json(res, 400, rpcError(message?.id, -32600, "Invalid Request"));
      }

      if (message.method === "initialize") {
        if (req.headers["mcp-session-id"]) return json(res, 400, rpcError(message.id, -32600, "Initialize must not include a session"));
        const wrapper = { client, initialized: false };
        return await handleMessage(message, wrapper, res, client);
      }

      const session = authorizedSession(req, client);
      if (!session) return json(res, 404, rpcError(message.id, -32001, "Session not found or not bound to authenticated client"));
      if (req.headers["mcp-protocol-version"] !== session.protocolVersion) {
        return json(res, 400, rpcError(message.id, -32600, "MCP-Protocol-Version header missing or mismatched"));
      }
      res.setHeader("mcp-protocol-version", session.protocolVersion);
      return await handleMessage(message, session, res, client);
    } catch (error) {
      const status = error.message === "REQUEST_TOO_LARGE" ? 413 :
        error.message === "JSON_INVALID" ? 400 : 500;
      return json(res, status, { error: status === 500 ? "INTERNAL_ERROR" : error.message });
    }
  });

  return {
    server,
    sessions,
    async start() {
      await getContract();
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, resolve);
      });
      const address = server.address();
      return { service: "SELFMCP", state: "LISTENING", host: address.address, port: address.port };
    },
    async stop() {
      if (server.listening) await new Promise((resolve) => server.close(resolve));
      sessions.clear();
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const service = createSELFMCPServer();
  const shutdown = async () => { await service.stop(); process.exit(0); };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
  const started = await service.start();
  process.stdout.write(JSON.stringify(started) + "\n");
}
