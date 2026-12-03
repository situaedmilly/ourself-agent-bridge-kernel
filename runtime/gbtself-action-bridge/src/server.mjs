import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { inspectRuntime, checkBridge, researchAppleDocs } from './local-bridge.mjs';
import { observePreflightDependencies } from './preflight.mjs';

const HOST = '127.0.0.1';
const PORT = Number(process.env.GBTSELF_PORT || 49321);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ACTION_TOKEN_FILE = process.env.GBTSELF_TOKEN_FILE || path.join(os.homedir(), '.config/ourself-gbtself/ingress-token');
const PIPE_TOKEN_FILE = process.env.AETHERBRIDGE_TOKEN_FILE || path.join(os.homedir(), '.config/ourself-aetherbridge/ingress-token');
const ENDPOINT_STATE_FILE = path.join(ROOT, 'evidence', 'endpoint-state.json');
const AUDIT_FILE = path.join(ROOT, 'evidence', 'action-invocations.jsonl');
const PIPEPORTAL_BASE = 'http://127.0.0.1:49320';
const AUTHORITY_PATH = process.env.GBTSELF_AUTHORITY_PATH || path.join(os.homedir(), 'OURSELF/identity/ourselfd.authority.v001.json');
const INSTITUTION_PATH = process.env.GBTSELF_INSTITUTION_PATH || path.join(os.homedir(), 'OURSELFECOSYSTEM/OURSELF-ECOSYSTEM-MANIFEST.json');
const ACTION_WITNESS_PATH = path.join(ROOT, 'evidence', 'action-invocation-witness-20261024.json');
const OURSELFD_HEALTH_URL = process.env.GBTSELF_OURSELFD_HEALTH_URL || null;
const OURSELFD_RUNTIME_FILE = process.env.GBTSELF_OURSELFD_RUNTIME_FILE || null;
const MAX_BODY_BYTES = 16 * 1024;
const WINDOW_MS = 60_000;
const MAX_CALLS_PER_WINDOW = 60;
let calls = [];
const send = (res, status, body) => {
  const b = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(b),
    'x-content-type-options': 'nosniff'
  });
  res.end(b);
};
const readToken = (file, label) => {
  let value = '';
  try { value = fs.readFileSync(file, 'utf8').trim(); } catch {}
  if (value.length < 32) throw new Error(label + '_TOKEN_MISSING_OR_TOO_SHORT');
  return value;
};
const constantTimeEqual = (left, right) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const authorized = req => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return false;
  try { return constantTimeEqual(header.slice(7), readToken(ACTION_TOKEN_FILE, 'GBTSELF')); }
  catch { return false; }
};
const readJson = req => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  let settled = false;
  req.on('data', chunk => {
    if (settled) return;
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      settled = true;
      reject(Object.assign(new Error('BODY_TOO_LARGE'), { status: 413 }));
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (settled) return;
    try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
    catch { reject(Object.assign(new Error('INVALID_JSON'), { status: 400 })); }
  });
  req.on('error', error => { if (!settled) reject(error); });
});
const endpointState = () => {
  try { return JSON.parse(fs.readFileSync(ENDPOINT_STATE_FILE, 'utf8')); }
  catch { return { endpointStatus: 'UNRESOLVED', exactEndpoint: null, stability: 'UNRESOLVED' }; }
};
const audit = entry => {
  const record = {
    occurredAt: entry.occurredAt || new Date().toISOString(),
    requestId: entry.requestId || crypto.randomUUID(),
    ...entry,
    requestBodyRecorded: false,
    authorizationRecorded: false,
    externalEffect: false
  };
  try {
    fs.appendFileSync(AUDIT_FILE, JSON.stringify(record) + '\n', { mode: 0o600 });
    return { ...record, persisted: true };
  } catch {
    return { ...record, persisted: false };
  }
};
const rateAllowed = () => {
  const now = Date.now();
  calls = calls.filter(ts => now - ts < WINDOW_MS);
  if (calls.length >= MAX_CALLS_PER_WINDOW) return false;
  calls.push(now);
  return true;
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  if (req.method === 'GET' && url.pathname === '/health') {
    audit({ route: url.pathname, method: req.method, result: 'HEALTH_PROBE' });
    return send(res, 200, {
      service: 'GBTSELF_ACTION_BRIDGE',
      status: 'LISTENING',
      authentication: 'BEARER_REQUIRED_FOR_API',
      externalEffect: false
    });
  }

  if (req.method === 'GET' && url.pathname === '/openapi.local-bridge.yaml') {
    try {
      const schema = fs.readFileSync(path.join(ROOT, 'openapi.local-bridge.yaml'));
      res.writeHead(200, {
        'content-type': 'application/yaml; charset=utf-8',
        'cache-control': 'no-store',
        'content-length': schema.length,
        'x-content-type-options': 'nosniff'
      });
      return res.end(schema);
    } catch {
      return send(res, 503, { error: 'LOCAL_BRIDGE_SCHEMA_UNAVAILABLE' });
    }
  }
  if (!['GET', 'POST'].includes(req.method) ||
      !['/v1/reality', '/reality', '/REALIZE/ACTIONGPT', '/v1/inspect', '/v1/check', '/v1/research'].includes(url.pathname)) {
    return send(res, 404, { error: 'ROUTE_NOT_FOUND', service: 'GBTSELF_ACTION_BRIDGE' });
  }
  if (!rateAllowed()) return send(res, 429, { error: 'RATE_LIMITED', retryAfterSeconds: 60 });
  if (!authorized(req)) {
    audit({ route: url.pathname, method: req.method, result: 'UNAUTHORIZED' });
    return send(res, 401, { error: 'UNAUTHORIZED', authentication: 'BEARER_REQUIRED' });
  }


  if (req.method === 'GET' && url.pathname === '/v1/inspect') {
    const inspection = await inspectRuntime();
    const receipt = audit({
      route: url.pathname,
      method: req.method,
      result: 'RUNTIME_INSPECTION',
      observedServiceCount: inspection.summary.observedServices,
      reachableServiceCount: inspection.summary.reachableServices
    });
    return send(res, 200, {
      ...inspection,
      originReceipt: {
        requestId: receipt.requestId,
        occurredAt: receipt.occurredAt,
        persisted: receipt.persisted
      }
    });
  }

  if (req.method === 'POST' && url.pathname === '/v1/check') {
    let body;
    try { body = await readJson(req); }
    catch (error) {
      audit({ route: url.pathname, method: req.method, result: 'INVALID_REQUEST' });
      return send(res, error.status || 400, { error: error.message || 'INVALID_REQUEST', externalEffect: false });
    }
    if (body.mode !== 'preflight' || Object.keys(body).some(key => key !== 'mode')) {
      audit({ route: url.pathname, method: req.method, result: 'REQUEST_OUT_OF_CONTRACT' });
      return send(res, 400, { error: 'REQUEST_OUT_OF_CONTRACT', required: { mode: 'preflight' }, dispatch: false, externalEffect: false });
    }
    const check = await checkBridge({
      observeDependencies: () => observePreflightDependencies({
        authorityPath: AUTHORITY_PATH,
        institutionPath: INSTITUTION_PATH,
        actionWitnessPath: ACTION_WITNESS_PATH,
        agentHealthUrl: OURSELFD_HEALTH_URL,
        agentRuntimeFile: OURSELFD_RUNTIME_FILE
      })
    });
    const receipt = audit({
      route: url.pathname,
      method: req.method,
      result: check.status,
      executionEligible: check.executionEligible,
      dispatch: false
    });
    return send(res, 200, {
      ...check,
      originReceipt: {
        requestId: receipt.requestId,
        occurredAt: receipt.occurredAt,
        persisted: receipt.persisted
      }
    });
  }

  if (req.method === 'POST' && url.pathname === '/v1/research') {
    let body;
    try { body = await readJson(req); }
    catch (error) {
      audit({ route: url.pathname, method: req.method, result: 'INVALID_REQUEST' });
      return send(res, error.status || 400, { error: error.message || 'INVALID_REQUEST', externalEffect: false });
    }
    if (Object.keys(body).some(key => !['query', 'type'].includes(key))) {
      audit({ route: url.pathname, method: req.method, result: 'REQUEST_OUT_OF_CONTRACT' });
      return send(res, 400, { error: 'REQUEST_OUT_OF_CONTRACT', allowedProperties: ['query', 'type'], externalEffect: false });
    }
    try {
      const research = await researchAppleDocs({query: body.query, type: body.type || 'documentation' });
      const receipt = audit({
        route: url.pathname,
        method: req.method,
        result: 'APPLE_DOCS_RESEARCH',
        querySha256: crypto.createHash('sha256').update(research.query).digest('hex'),
        source: research.source,
        package: research.package
      });
      return send(res, 200, {
        ...research,
        originReceipt: {
          requestId: receipt.requestId,
          occurredAt: receipt.occurredAt,
          persisted: receipt.persisted
        }
      });
    } catch (error) {
      const status = Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 ? error.status : 502;
      audit({
        route: url.pathname,
        method: req.method,
        result: 'APPLE_DOCS_RESEARCH_FAILED',
        errorCode: typeof error.message === 'string' ? error.message.slice(0, 96) : 'RESEARCH_FAILED'
      });
      return send(res, status, {
        error: status === 400 ? 'INVALID_RESEARCH_REQUEST' : 'APPLE_DOCS_MCP_UNAVAILABLE',
        code: typeof error.message === 'string' ? error.message.slice(0, 96) : 'RESEARCH_FAILED',
        externalEffect: false
      });
    }
  }

  if (req.method === 'GET' && ['/v1/reality', '/reality'].includes(url.pathname)) {
    try {
      const upstreamToken = readToken(PIPE_TOKEN_FILE, 'AETHERBRIDGE');
      const upstream = await fetch(PIPEPORTAL_BASE + '/v1/reality', {
        method: 'GET',
        headers: { authorization: 'Bearer ' + upstreamToken, accept: 'application/json' },
        signal: AbortSignal.timeout(5000)
      });
      if (!upstream.ok) {
        audit({ route: url.pathname, method: req.method, result: 'UPSTREAM_NOT_READY', upstreamStatus: upstream.status });
        return send(res, 502, { error: 'OURSELF_READ_ONLY_UPSTREAM_NOT_READY', externalEffect: false });
      }
      const state = await upstream.json();
      audit({ route: url.pathname, method: req.method, result: 'READ_ONLY_OBSERVATION' });
      return send(res, 200, {
        service: 'GBTSELF_ACTION_BRIDGE',
        source: 'AETHERBRIDGE_PIPEPORTAL',
        observedAt: state.as_of || null,
        currentReality: state.current_actimanirun || 'UNRESOLVED',
        standings: state.standings || {},
        blockedFronts: state.blocked_fronts || [],
        unresolvedBindings: state.unresolved_bindings || [],
        continuityStanding: state.continuity_standing || 'UNRESOLVED',
        counts: {
          matters: Number.isInteger(state.matter_count) ? state.matter_count : null,
          selfstatements: Number.isInteger(state.selfstatement_count) ? state.selfstatement_count : null
        },
          externalEffect: false
      });
    } catch (error) {
      audit({ route: url.pathname, method: req.method, result: 'UPSTREAM_UNREACHABLE' });
      return send(res, 502, { error: 'OURSELF_READ_ONLY_UPSTREAM_UNREACHABLE', externalEffect: false });
    }
  }

  if (req.method === 'POST' && url.pathname === '/REALIZE/ACTIONGPT') {
    let body;
    try { body = await readJson(req); }
    catch (error) {
      audit({ route: url.pathname, method: req.method, result: 'INVALID_REQUEST' });
      return send(res, error.status || 400, { error: error.message || 'INVALID_REQUEST' });
    }
    if (body.commandId !== 'REALIZE_ACTIONGPT' || body.mode !== 'preflight' || Object.keys(body).some(key => !['commandId', 'mode'].includes(key))) {
      audit({ route: url.pathname, method: req.method, result: 'REQUEST_OUT_OF_CONTRACT' });
      return send(res, 400, {
        error: 'REQUEST_OUT_OF_CONTRACT',
        required: { commandId: 'REALIZE_ACTIONGPT', mode: 'preflight' },
        dispatchPerformed: false,
        externalEffect: false
      });
    }
    const preflightId = crypto.randomUUID();
    const observedAt = new Date().toISOString();
    const contractDigest = crypto.createHash('sha256')
      .update(JSON.stringify({ commandId: body.commandId, mode: body.mode }))
      .digest('hex');
    const dependencies = await observePreflightDependencies({
      authorityPath: AUTHORITY_PATH,
      institutionPath: INSTITUTION_PATH,
      actionWitnessPath: ACTION_WITNESS_PATH,
      agentHealthUrl: OURSELFD_HEALTH_URL,
      agentRuntimeFile: OURSELFD_RUNTIME_FILE
    });
    const originReceipt = audit({
      occurredAt: observedAt,
      requestId: preflightId,
      route: url.pathname,
      method: req.method,
      result: dependencies.observations.thirdEyeReverSelf.executionEligible
        ? 'PREFLIGHT_GATES_SATISFIED_NO_DISPATCH'
        : 'PREFLIGHT_BLOCKED',
      requestContractObservedAtOrigin: true,
      requestContractSha256: contractDigest,
      contentType: req.headers['content-type'] || null,
      userAgentSha256: crypto.createHash('sha256').update(req.headers['user-agent'] || '').digest('hex')
    });
    const dep = dependencies.observations;
    const preconditions = {
      endpointRuntimeReachable: true,
      actualActionEditorConfigurationObserved: dep.savedCustomGptConfiguration.observed,
      actionAuthenticationConfiguredAndObserved: dep.savedCustomGptConfiguration.observed && dep.savedCustomGptConfiguration.authentication === 'API_KEY_BEARER',
      requestContractObservedAtOrigin: true,
      requestContractObservedFromActualAction: false,
      actionExecutionContractEstablished: dep.thirdEyeReverSelf.gates.actionContractEstablished,
      trustedIssuerRegistryIndependentlyPinned: dep.thirdEyeReverSelf.trustedIssuerRegistry?.independentlyPinned === true,
      executionAuthorityRecontactedForThisRuntime: dep.authority.recontacted,
      executionAuthorityEstablishedForThisRuntime: dep.authority.runtimeBoundGrantEstablished,
      callableOURSELFExecutionAgentServiceReachable: dep.executionAgent.serviceReachable,
      callableOURSELFExecutionAgentAvailable: dep.thirdEyeReverSelf.gates.callableExecutionAgentAvailable,
      institutionalStandingRecontacted: dep.institution.recontacted,
      institutionalStandingEstablished: dep.institution.establishedForGbtselfExecution
    };
    const reasons = [...new Set(dependencies.reasons)];
    if (!originReceipt.persisted) reasons.push('originReceiptPersistenceFailed');
    return send(res, 200, {
      commandId: 'REALIZE_ACTIONGPT',
      status: dep.thirdEyeReverSelf.status,
      observedAt,
      execution: {
        requested: false,
        dispatched: false,
        gatesSatisfied: dep.thirdEyeReverSelf.executionEligible,
        dispatchBoundary: 'PREFLIGHT_ONLY_NO_DISPATCH',
        externalEffect: false
      },
      preconditions,
      originReceipt: {
        requestId: originReceipt.requestId,
        occurredAt: originReceipt.occurredAt,
        route: originReceipt.route,
        result: originReceipt.result,
        persisted: originReceipt.persisted,
        requestContractSha256: contractDigest
      },
      observations: dep,
      reasons,
      nextAdmissibleStep: 'Define and independently review the exact target/action contract. Provision an externally governed Ed25519 issuer registry and pin its SHA-256 in the service supervisor environment as GBTSELF_TRUST_REGISTRY_SHA256. Supply a short-lived signed execution authorization receipt and a separate, independently issued institutional admission receipt bound to the exact command, runtime, capability, action-contract digest, and current manifest digest. The callable agent must expose REALIZE_ACTIONGPT_EXECUTION with EXECUTABLE readiness and the same action-contract digest. The existing OURSELFD CREATE_LOCAL_WITNESS capability is not a substitute. Keep default-deny and do not dispatch until every independent gate is verified. This endpoint remains preflight-only and cannot dispatch execution.'
    });
  }
  return send(res, 404, { error: 'ROUTE_NOT_FOUND' });
});
server.requestTimeout = 10_000;
server.headersTimeout = 5_000;
server.keepAliveTimeout = 5_000;
server.listen(PORT, HOST, () => {
  console.log(JSON.stringify({
    event: 'GBTSELF_ACTION_BRIDGE_LISTENING',
    host: HOST,
    port: PORT,
    routes: ['GET /health', 'GET /openapi.local-bridge.yaml (public schema)', 'GET /v1/inspect (bearer, read-only)', 'POST /v1/check (bearer, preflight only)', 'POST /v1/research (bearer, Apple Docs MCP)', 'GET /v1/reality (bearer)', 'GET /reality (bearer diagnostic alias)', 'POST /REALIZE/ACTIONGPT (bearer, preflight only)'],
    upstream: PIPEPORTAL_BASE,
    externalEffect: false
  }));
});
process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
