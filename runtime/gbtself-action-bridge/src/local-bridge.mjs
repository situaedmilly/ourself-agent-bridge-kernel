import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const APPLE_DOCS_PACKAGE = '@kimsungwhee/apple-docs-mcp';
const APPLE_DOCS_VERSION = '1.0.26';
const APPLE_DOCS_NPX_ROOT = path.join(os.homedir(), '.npm', '_npx');
const MAX_RESEARCH_QUERY = 240;
const MAX_RESEARCH_OUTPUT = 18_000;
const LOCAL_HEALTH_TARGETS = Object.freeze([
  { id: 'AETHERBRIDGE_PIPEPORTAL', host: '127.0.0.1', port: 49320, path: '/healthz' },
  { id: 'GBTSELF_ACTION_BRIDGE', host: '127.0.0.1', port: 49321, path: '/health' },
  { id: 'AETHERNET_AGENT_BRIDGE', host: '127.0.0.1', port: 3002, path: '/health' },
  { id: 'THIRDEYE_SIX_PRIMITIVES', host: '127.0.0.1', port: 49322, path: '/health' },
  { id: 'METAPISELF', host: '127.0.0.1', port: 49400, path: '/health' }
]);
function boundedHealthView(id, body) {
  if (id === 'AETHERBRIDGE_PIPEPORTAL') return {
    service: body.server ?? id, status: body.status ?? 'UNRESOLVED',
    portalTrustConfigured: body.portal_trust?.configured === true,
    portalMissingPreconditions: Array.isArray(body.portal_trust?.missing) ? body.portal_trust.missing.slice(0, 16) : [],
    protocolRegistryStatus: body.protocolself_registry?.status ?? 'UNRESOLVED',
    networkListenersStarted: body.protocolself_registry?.network_listeners_started ?? null,
    externalBindingsCreated: body.protocolself_registry?.external_bindings_created ?? null,
    networkTransportAuthority: body.protocolself_registry?.network_transport_authority ?? 'UNRESOLVED'
  };
  if (id === 'GBTSELF_ACTION_BRIDGE') return {
    service: body.service ?? id, status: body.status ?? 'UNRESOLVED',
    authentication: body.authentication ?? 'UNRESOLVED', externalEffect: body.externalEffect === true
  };
  if (id === 'AETHERNET_AGENT_BRIDGE') return {
    service: body.name ?? id, status: body.status ?? 'UNRESOLVED',
    pendingCount: Number.isInteger(body.pending_count) ? body.pending_count : null
  };
  if (id === 'THIRDEYE_SIX_PRIMITIVES') return {
    service: body.service ?? id, status: body.status ?? 'UNRESOLVED',
    realityId: body.reality_id ?? null, realityVersion: body.reality_version ?? null,
    graphSha256: body.live_graph_sha256 ?? null,
    primitiveCount: Number.isInteger(body.primitive_count) ? body.primitive_count : null,
    nodeCount: Number.isInteger(body.node_count) ? body.node_count : null,
    edgeCount: Number.isInteger(body.edge_count) ? body.edge_count : null,
    authority: body.authority ?? 'UNRESOLVED', admission: body.admission ?? 'UNRESOLVED',
    dispatch: body.dispatch === true, externalEffect: body.external_effect === true
  };
  return { service: body.service ?? id, status: body.status ?? 'UNRESOLVED' };
}
async function probeLocalTarget(target, fetchImpl) {
  const url = `http://${target.host}:${target.port}${target.path}`;
  try {
    const response = await fetchImpl(url, { method: 'GET', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(1500) });
    let body = null; try { body = await response.json(); } catch {}
    return {
      id: target.id, endpoint: `${target.host}:${target.port}${target.path}`,
      reachable: response.ok, httpStatus: response.status,
      state: response.ok ? 'RESPONDED' : 'HTTP_DENIED_OR_ERROR',
      observation: body && typeof body === 'object' ? boundedHealthView(target.id, body) : null
    };
  } catch (error) {
    return {
      id: target.id, endpoint: `${target.host}:${target.port}${target.path}`,
      reachable: false, httpStatus: null, state: 'UNREACHABLE',
      errorCode: typeof error?.cause?.code === 'string' ? error.cause.code : (typeof error?.code === 'string' ? error.code : 'PROBE_FAILED'),
      observation: null
    };
  }
}
export async function inspectRuntime({ fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  const observedAt = now().toISOString();
  const services = await Promise.all(LOCAL_HEALTH_TARGETS.map(target => probeLocalTarget(target, fetchImpl)));
  const reachableCount = services.filter(service => service.reachable).length;
  return Object.freeze({
    schema: 'GPTSELF_OURSELF_LOCAL_INSPECTION.v1', observedAt,
    source: 'OURSELFMAC_LOCAL_LOOPBACK_HEALTH_PROBES', host: 'OURSELFMAC.local', services,
    summary: { observedServices: services.length, reachableServices: reachableCount, unavailableServices: services.length - reachableCount },
    execution: { dispatched: false, externalEffect: false }
  });
}
export async function checkBridge({ observeDependencies, now = () => new Date() } = {}) {
  if (typeof observeDependencies !== 'function') throw new TypeError('observeDependencies is required');
  const observedAt = now().toISOString();
  const result = await observeDependencies();
  const thirdEye = result?.observations?.thirdEyeReverSelf ?? {};
  return Object.freeze({
    schema: 'GPTSELF_OURSELF_BRIDGE_PREFLIGHT.v1', observedAt,
    status: thirdEye.executionEligible === true ? 'PREFLIGHT_GATES_SATISFIED_NO_DISPATCH' : 'BLOCKED_BY_MISSING_RUNTIME_PREIMAGE',
    executionEligible: thirdEye.executionEligible === true, gates: thirdEye.gates ?? {},
    observations: result?.observations ?? {},
    reasons: Array.isArray(result?.reasons) ? result.reasons : ['PREFLIGHT_RESULT_INCOMPLETE'],
    dispatch: false, externalEffect: false
  });
}
function resolveAppleDocsPackageRoot() {
  const configured = process.env.GBTSELF_APPLE_DOCS_PACKAGE_ROOT;
  if (configured) {
    const resolved = path.resolve(configured);
    const pkg = JSON.parse(fs.readFileSync(path.join(resolved, 'package.json'), 'utf8'));
    if (pkg.name !== APPLE_DOCS_PACKAGE || pkg.version !== APPLE_DOCS_VERSION) throw new Error('APPLE_DOCS_PACKAGE_IDENTITY_MISMATCH');
    return resolved;
  }
  const entries = fs.readdirSync(APPLE_DOCS_NPX_ROOT, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(APPLE_DOCS_NPX_ROOT, entry.name, 'node_modules', '@kimsungwhee', 'apple-docs-mcp');
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(candidate, 'package.json'), 'utf8'));
      if (pkg.name === APPLE_DOCS_PACKAGE && pkg.version === APPLE_DOCS_VERSION) return candidate;
    } catch {}
  }
  throw new Error('APPLE_DOCS_MCP_NOT_INSTALLED_AT_PINNED_VERSION');
}
async function callAppleDocsSearch(query, type) {
  const packageRoot = resolveAppleDocsPackageRoot();
  const packageRequire = createRequire(path.join(packageRoot, 'package.json'));
  const clientPath = packageRequire.resolve('@modelcontextprotocol/sdk/client/index.js');
  const transportPath = packageRequire.resolve('@modelcontextprotocol/sdk/client/stdio.js');
  const [{ Client }, { StdioClientTransport }] = await Promise.all([
    import(pathToFileURL(clientPath).href), import(pathToFileURL(transportPath).href)
  ]);
  const entry = path.join(packageRoot, 'dist', 'index.js');
  const transport = new StdioClientTransport({ command: process.execPath, args: [entry], cwd: packageRoot, stderr: 'pipe' });
  const client = new Client({ name: 'gptself-ourself-local-bridge', version: '0.1.0' }, { capabilities: {} });
  try {
    await client.connect(transport);
    const listed = await client.listTools();
    if (!Array.isArray(listed.tools) || !listed.tools.some(tool => tool.name === 'search_apple_docs')) throw new Error('APPLE_DOCS_SEARCH_TOOL_NOT_ADVERTISED');
    return await client.callTool({ name: 'search_apple_docs', arguments: { query, type } });
  } finally { await client.close().catch(() => {}); }
}
export async function researchAppleDocs({ query, type = 'documentation', callTool = callAppleDocsSearch } = {}) {
  if (typeof query !== 'string' || query.trim().length < 3 || query.trim().length > MAX_RESEARCH_QUERY) {
    throw Object.assign(new Error('QUERY_MUST_BE_3_TO_240_CHARACTERS'), { status: 400 });
  }
  if (!['documentation', 'sample', 'all'].includes(type)) throw Object.assign(new Error('UNSUPPORTED_APPLE_DOCS_SEARCH_TYPE'), { status: 400 });
  const normalizedQuery = query.trim();
  const result = await callTool(normalizedQuery, type);
  if (result?.isError) throw Object.assign(new Error('APPLE_DOCS_MCP_SEARCH_FAILED'), { status: 502 });
  const content = Array.isArray(result?.content) ? result.content : [];
  const text = content.filter(item => item?.type === 'text' && typeof item.text === 'string').map(item => item.text).join('\n\n').slice(0, MAX_RESEARCH_OUTPUT);
  return Object.freeze({
    schema: 'GPTSELF_APPLE_DOCS_RESEARCH.v1', source: 'LOCAL_APPLE_DOCS_MCP',
    package: `${APPLE_DOCS_PACKAGE}@${APPLE_DOCS_VERSION}`, query: normalizedQuery, type,
    resultText: text,
    truncated: content.some(item => item?.type === 'text' && typeof item.text === 'string' && item.text.length > MAX_RESEARCH_OUTPUT),
    externalEffect: false
  });
}
