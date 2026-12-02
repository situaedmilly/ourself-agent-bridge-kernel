import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const endpointState = JSON.parse(fs.readFileSync(path.join(root, 'evidence/endpoint-state.json'), 'utf8'));
const base = endpointState.exactEndpoint;
assert.equal(base, 'https://gbtself.getsituated.online');
assert.equal(endpointState.endpointStatus, 'STABLE_CUSTOM_HOSTNAME_ESTABLISHED');

const token = fs.readFileSync(path.join(os.homedir(), '.config/ourself-gbtself/ingress-token'), 'utf8').trim();
const portalToken = fs.readFileSync(path.join(os.homedir(), '.config/ourself-aetherbridge/ingress-token'), 'utf8').trim();
assert.ok(token.length >= 32);
assert.ok(portalToken.length >= 32);

const checks = [];
const request = async (name, url, options = {}) => {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(12_000) });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = null; }
  checks.push({ name, httpStatus: response.status });
  return { status: response.status, body };
};

const health = await request('public HTTPS health', base + '/health');
assert.equal(health.status, 200);
assert.equal(health.body?.service, 'GBTSELF_ACTION_BRIDGE');

const unauthenticated = await request('public API denies missing key', base + '/v1/reality');
assert.equal(unauthenticated.status, 401);

const portalReality = await request('local PipePortal denies missing independent admission', 'http://127.0.0.1:49320/v1/reality', {
  headers: { authorization: 'Bearer ' + portalToken, accept: 'application/json' }
});
assert.equal(portalReality.status, 403);
assert.equal(portalReality.body?.error, 'PORTAL_ADMISSION_DENIED');
assert.equal(portalReality.body?.execution_authorized, false);
assert.equal(portalReality.body?.external_effect, false);

const localReality = await request('local bridge keeps PipePortal denial fail-closed', 'http://127.0.0.1:49321/reality', {
  headers: { authorization: 'Bearer ' + token, accept: 'application/json' }
});
assert.equal(localReality.status, 502);
assert.equal(localReality.body?.error, 'OURSELF_READ_ONLY_UPSTREAM_NOT_READY');
assert.equal(localReality.body?.externalEffect, false);

const reality = await request('public primary reality path remains unavailable without PipePortal admission', base + '/v1/reality', {
  headers: { authorization: 'Bearer ' + token, accept: 'application/json' }
});
assert.equal(reality.status, 502);

const aliasUnauthenticated = await request('reality alias denies missing key', base + '/reality');
assert.equal(aliasUnauthenticated.status, 401);

const realityAlias = await request('public reality alias remains unavailable without PipePortal admission', base + '/reality', {
  headers: { authorization: 'Bearer ' + token, accept: 'application/json' }
});
assert.equal(realityAlias.status, 502);

const preflight = await request('public authenticated preflight remains blocked and does not dispatch', base + '/REALIZE/ACTIONGPT', {
  method: 'POST',
  headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
  body: JSON.stringify({ commandId: 'REALIZE_ACTIONGPT', mode: 'preflight' })
});
assert.equal(preflight.status, 200);
assert.equal(preflight.body?.status, 'BLOCKED_BY_MISSING_RUNTIME_PREIMAGE');
assert.equal(preflight.body?.execution?.dispatched, false);
assert.equal(preflight.body?.execution?.externalEffect, false);
assert.equal(preflight.body?.originReceipt?.persisted, true);

const unknown = await request('unknown path is not routed', base + '/v1/unknown');
assert.equal(unknown.status, 404);

const hashFile = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const receipt = {
  receiptType: 'GBTSELF_ENDPOINT_ETCH_VERIFICATION',
  version: '1.1.0',
  verifiedAt: new Date().toISOString(),
  endpoint: {
    exactEndpoint: base,
    status: endpointState.endpointStatus,
    stability: endpointState.stability,
    localOrigin: 'http://127.0.0.1:49321',
    apiAuthentication: 'BEARER_REQUIRED',
    apiKeyMaterialRecorded: false,
    tunnelId: '99bdf918-3d14-480e-ad86-312a68fc82db'
  },
  checks: {
    passed: checks.length,
    total: checks.length,
    failed: 0,
    results: checks,
    pipePortalAdmission: 'DENIED',
    authenticatedReality: 'UNAVAILABLE_FAIL_CLOSED',
    preflightStatus: preflight.body?.status ?? null,
    originReceiptRequestId: preflight.body?.originReceipt?.requestId ?? null
  },
  implementation: {
    serverSha256: hashFile(path.join(root, 'src/server.mjs')),
    openApiSha256: hashFile(path.join(root, 'openapi.yaml')),
    gptSessionOpenApiSha256: hashFile(path.join(root, 'openapi.gpt-session-preflight.yaml')),
    sourcePipePortalSha256: hashFile('/Users/millysituated/OURSELF/ourself-core/runtime/aetherbridge/pipeportal-server.mjs')
  },
  boundaries: {
    bridgeListener: '127.0.0.1:49321',
    existingPipePortalListener: '127.0.0.1:49320',
    onlyAllowlistedRoutes: true,
    customGptEditorConfiguration: 'UPDATE_REQUIRED_TO_ONLINE_HOST',
    customGptActionInvocationAfterHostChange: 'NOT_YET_VERIFIED',
    executionAgentCallable: false,
    executionDispatched: false,
    externalEffect: false,
    deployment: 'NAMED_CLOUDFLARE_TUNNEL_AETHERBRIDGE',
    gitCommit: false,
    gitPush: false
  },
  requiredNextTransitions: [
    'Update each intended Custom GPT Action server URL to https://gbtself.getsituated.online and configure API Key / Bearer with the existing locally stored GBTSELF ingress token.',
    'Invoke GET /health and POST /REALIZE/ACTIONGPT from each configured GPT Preview; correlate originReceipt.requestId with the bridge append-only audit record.',
    'Restore PipePortal trust bundle and independent admission evidence before claiming authenticated /reality observation is available.',
    'Keep REALIZE_ACTIONGPT preflight-only until exact action contract, independent authority, callable execution agent, and institutional admission are established.'
  ]
};
const output = path.join(root, 'evidence/endpoint-etch-verification-20261117.json');
fs.writeFileSync(output, JSON.stringify(receipt, null, 2) + '\n', { mode: 0o600 });
console.log(JSON.stringify({ status: 'PASS', passed: checks.length, total: checks.length, endpoint: base, verificationReceipt: output, preflight: preflight.body?.status, reality: 'PIPEPORTAL_ADMISSION_DENIED', executionDispatched: false }, null, 2));
