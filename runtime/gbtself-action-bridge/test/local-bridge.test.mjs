import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectRuntime, checkBridge, researchAppleDocs } from '../src/local-bridge.mjs';

test('inspection probes only fixed loopback services and reports unreachable MetaSelfPi honestly', async () => {
  const seen = [];
  const result = await inspectRuntime({
    now: () => new Date('2026-12-03T22:00:00.000Z'),
    fetchImpl: async url => {
      seen.push(url);
      if (url.includes(':49400/')) throw Object.assign(new Error('refused'), { code: 'ECONNREFUSED' });
      const body = url.includes(':49320/')
        ? { server: 'AETHERBRIDGE-PIPEPORTAL', status: 'LIVE', portal_trust: { configured: false, missing: ['public_key_pem_or_file'] }, protocolself_registry: { status: 'REGISTRY_BOOTED_LISTENERS_DISABLED', network_listeners_started: 0, external_bindings_created: 0, network_transport_authority: 'NOT_GRANTED' } }
        : url.includes(':49321/')
          ? { service: 'GBTSELF_ACTION_BRIDGE', status: 'LISTENING', authentication: 'BEARER_REQUIRED_FOR_API', externalEffect: false }
          : url.includes(':3002/')
            ? { name: 'ÆTHERNET Agent Bridge', status: 'alive', pending_count: 0 }
            : { service: 'THIRDEYE_SIX_PRIMITIVES_LIVE_RUNTIME', status: 'LIVE', authority: 'UNCHANGED', admission: 'NOT_GRANTED', dispatch: false, external_effect: false };
      return { ok: true, status: 200, json: async () => body };
    }
  });
  assert.equal(result.schema, 'GPTSELF_OURSELF_LOCAL_INSPECTION.v1');
  assert.equal(result.summary.observedServices, 5);
  assert.equal(result.summary.reachableServices, 4);
  assert.equal(result.summary.unavailableServices, 1);
  assert.equal(result.services.find(x => x.id === 'METAPISELF').state, 'UNREACHABLE');
  assert.equal(result.services.find(x => x.id === 'AETHERBRIDGE_PIPEPORTAL').observation.portalTrustConfigured, false);
  assert.equal(result.execution.dispatched, false);
  assert.equal(result.execution.externalEffect, false);
  assert.ok(seen.every(url => url.startsWith('http://127.0.0.1:')));
});

test('bridge check always preserves no-dispatch boundary when preflight is blocked', async () => {
  const result = await checkBridge({
    now: () => new Date('2026-12-03T22:00:00.000Z'),
    observeDependencies: async () => ({
      observations: { thirdEyeReverSelf: { executionEligible: false, gates: { actionContractEstablished: false, executionAuthorityEstablished: false } } },
      reasons: ['executionAuthorityNotEstablishedForThisRuntime']
    })
  });
  assert.equal(result.status, 'BLOCKED_BY_MISSING_RUNTIME_PREIMAGE');
  assert.equal(result.executionEligible, false);
  assert.deepEqual(result.reasons, ['executionAuthorityNotEstablishedForThisRuntime']);
  assert.equal(result.dispatch, false);
  assert.equal(result.externalEffect, false);
});

test('Apple Docs research calls only the injected documentation search tool and bounds output', async () => {
  let called;
  const result = await researchAppleDocs({
    query: '  SwiftUI App Intents  ',
    type: 'documentation',
    callTool: async (query, type) => {
      called = { query, type };
      return { content: [{ type: 'text', text: 'Apple documentation search result' }] };
    }
  });
  assert.deepEqual(called, { query: 'SwiftUI App Intents', type: 'documentation' });
  assert.equal(result.source, 'LOCAL_APPLE_DOCS_MCP');
  assert.equal(result.query, 'SwiftUI App Intents');
  assert.equal(result.resultText, 'Apple documentation search result');
  assert.equal(result.externalEffect, false);
});

test('Apple Docs research rejects invalid query and unsupported type', async () => {
  await assert.rejects(researchAppleDocs({ query: 'x', callTool: async () => ({ content: [] }) }), /QUERY_MUST_BE_3_TO_240_CHARACTERS/);
  await assert.rejects(researchAppleDocs({ query: 'SwiftUI', type: 'shell', callTool: async () => ({ content: [] }) }), /UNSUPPORTED_APPLE_DOCS_SEARCH_TYPE/);
});

test('Apple Docs MCP tool errors do not become successful research receipts', async () => {
  await assert.rejects(researchAppleDocs({ query: 'SwiftUI', callTool: async () => ({ isError: true, content: [] }) }), /APPLE_DOCS_MCP_SEARCH_FAILED/);
});
