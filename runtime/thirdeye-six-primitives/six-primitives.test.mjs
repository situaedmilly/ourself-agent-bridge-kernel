import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SIX_PRIMITIVES, executeSixPrimitiveMorph } from './six-primitives.mjs';

const root = resolve(import.meta.dirname, '../..');
const sourceGraph = JSON.parse(readFileSync(resolve(root, 'specifications/selfgraph-agentbridge/AGENTBRIDGE-SELFGRAPH.v0.3.json'), 'utf8'));
const fixture = graph => ({
  reality: { reality_id: 'OURSELFTELLIGENCE-THIRDEYE', lineage_id: 'AGENTBRIDGE-SELFGRAPH-v0.3' },
  intent: { intent_id: 'MORPH-SIX-001', operation: 'ADDITIVE_GRAPH_MORPH', parameters: { primitives: 6 } },
  boundary: { scope: 'LOCAL_SPECIFICATION', requested_effect: 'LOCAL_SPECIFICATION' },
  model_proposal: { proposal: 'Integrate six named primitives as non-authoritative graph nodes' },
  graph,
  observed_inputs: [{ type: 'SOURCE_RECONTACT', commit: 'eb4c9e2e55a2b937ad37450e1c2a28ba53900792' }]
});

test('the six primitive registry is exact and ordered', () => {
  assert.deepEqual(SIX_PRIMITIVES.map(item => item.id), [
    'CHAMBOXREALITY', 'ACTIMANIRUN', 'SELFMOAT', 'MODELSELF', 'OURSELFGRAPHS', 'EVIDENCE'
  ]);
});

test('morph executes as an additive graph transformation against canonical SELFGRAPH v0.3', () => {
  const result = executeSixPrimitiveMorph(fixture(sourceGraph));
  assert.equal(result.status, 'LOCAL_MORPH_EXECUTED');
  assert.equal(result.stages.length, 6);
  const ids = new Set(result.graph.nodes.map(node => node.node_id));
  for (const primitive of SIX_PRIMITIVES) assert.ok(ids.has(primitive.id), 'missing ' + primitive.id);
  for (const edge of result.graph.edges) {
    assert.ok(ids.has(edge.source), 'unresolved source ' + edge.id);
    assert.ok(ids.has(edge.target), 'unresolved target ' + edge.id);
  }
  assert.equal(result.authority, 'UNCHANGED');
  assert.equal(result.admission, 'NOT_GRANTED');
  assert.equal(result.dispatch, false);
  assert.equal(result.external_effect, false);
});

test('morph is idempotent and does not mutate the source graph', () => {
  const before = JSON.stringify(sourceGraph);
  const first = executeSixPrimitiveMorph(fixture(sourceGraph));
  const second = executeSixPrimitiveMorph(fixture(first.graph));
  assert.equal(JSON.stringify(sourceGraph), before);
  assert.equal(first.stages[4].graph_hash, second.stages[4].graph_hash);
  assert.deepEqual(first.stages[4].reused_node_ids, ['MODELSELF']);
  assert.equal(first.receipt.sha256, second.receipt.sha256);
  assert.equal(first.graph.nodes.length, second.graph.nodes.length);
  assert.equal(first.graph.edges.length, second.graph.edges.length);
});

test('SELFMOAT halts unadmitted external effects before graph morph', () => {
  const result = executeSixPrimitiveMorph({
    ...fixture(sourceGraph),
    boundary: { scope: 'REMOTE', requested_effect: 'EXTERNAL_MUTATION' }
  });
  assert.equal(result.status, 'MORPH_HALTED_AT_MOAT');
  assert.equal(result.stages.length, 3);
  assert.equal(result.dispatch, false);
  assert.equal(result.external_effect, false);
});

test('evidence is explicitly integrity-only, unsigned, and non-independent', () => {
  const result = executeSixPrimitiveMorph(fixture(sourceGraph));
  assert.match(result.receipt.sha256, /^[a-f0-9]{64}$/);
  assert.equal(result.receipt.signed, false);
  assert.equal(result.receipt.independent_witness, false);
  assert.equal(result.receipt.proves_runtime_effect, false);
});

test('invalid reality/action inputs fail closed', () => {
  assert.throws(() => executeSixPrimitiveMorph({ ...fixture(sourceGraph), reality: {} }), /reality_id/);
  assert.throws(() => executeSixPrimitiveMorph({ ...fixture(sourceGraph), intent: {} }), /intent_id/);
});
