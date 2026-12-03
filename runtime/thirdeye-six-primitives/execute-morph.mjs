import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { executeSixPrimitiveMorph, SIX_PRIMITIVES } from './six-primitives.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const baseCommit = 'eb4c9e2e55a2b937ad37450e1c2a28ba53900792';
const sourcePath = resolve(root, 'specifications/selfgraph-agentbridge/AGENTBRIDGE-SELFGRAPH.v0.3.json');
const outputDir = resolve(root, 'runtime/thirdeye-six-primitives/output');
await mkdir(outputDir, { recursive: true });
const source = JSON.parse(await readFile(sourcePath, 'utf8'));
const result = executeSixPrimitiveMorph({
  reality: { reality_id: 'OURSELFTELLIGENCE-THIRDEYE', lineage_id: 'AGENTBRIDGE-SELFGRAPH-v0.3' },
  intent: { intent_id: 'MORPH-SIX-001', operation: 'ADDITIVE_GRAPH_MORPH', parameters: { primitive_count: 6 } },
  boundary: { scope: 'LOCAL_SPECIFICATION', requested_effect: 'LOCAL_SPECIFICATION' },
  model_proposal: { proposal: 'Founder-named six-primitives additive morph; non-authoritative graph realization' },
  graph: source,
  observed_inputs: [{ type: 'CANONICAL_SOURCE_COMMIT', commit: baseCommit }]
});
if (result.status !== 'LOCAL_MORPH_EXECUTED') throw new Error('Morph did not complete: ' + result.status);
const morphedGraph = {
  ...result.graph,
  morph_overlay: {
    morph_id: result.morph_id,
    version: '0.1.0',
    base_graph_version: source.version,
    base_commit: baseCommit,
    primitive_ids: SIX_PRIMITIVES.map(item => item.id),
    added_node_ids: result.stages[4].added_node_ids,
    reused_node_ids: result.stages[4].reused_node_ids,
    authority: 'UNCHANGED',
    admission: 'NOT_GRANTED',
    runtime_realization: 'NOT_CLAIMED'
  }
};
const graphBytes = JSON.stringify(morphedGraph, null, 2) + '\n';
const graphSha256 = createHash('sha256').update(graphBytes).digest('hex');
const receipt = {
  receipt_id: 'THIRDEYE-SIX-PRIMITIVES-LOCAL-MORPH-20261202-001',
  observed_at: new Date().toISOString(),
  execution: 'LOCAL_NODE_PROCESS',
  status: result.status,
  base_commit: baseCommit,
  base_graph_version: source.version,
  primitive_order: SIX_PRIMITIVES.map(item => item.id),
  graph_integration: {
    added_node_ids: result.stages[4].added_node_ids,
    reused_node_ids: result.stages[4].reused_node_ids,
    primitive_count: SIX_PRIMITIVES.length
  },
  stages: result.stages.map(stage => ({ primitive: stage.primitive, state: stage.state })),
  graph_counts: {
    source_nodes: source.nodes.length,
    morphed_nodes: morphedGraph.nodes.length,
    source_edges: source.edges.length,
    morphed_edges: morphedGraph.edges.length
  },
  derived_graph_sha256: graphSha256,
  integrity_receipt_sha256: result.receipt.sha256,
  authority: 'UNCHANGED',
  admission: 'NOT_GRANTED',
  dispatch: false,
  external_effect: false,
  signed: false,
  independent_witness: false
};
await writeFile(resolve(outputDir, 'AGENTBRIDGE-SELFGRAPH.v0.3-THIRDEYE-SIX-PRIMITIVES.json'), graphBytes, { mode: 0o644 });
await writeFile(resolve(outputDir, 'THIRDEYE-SIX-PRIMITIVES-EXECUTION-RECEIPT.json'), JSON.stringify(receipt, null, 2) + '\n', { mode: 0o644 });
process.stdout.write(JSON.stringify(receipt, null, 2) + '\n');
