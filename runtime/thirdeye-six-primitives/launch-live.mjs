import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { executeSixPrimitiveMorph, SIX_PRIMITIVES } from './six-primitives.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sourceCommit = 'eb4c9e2e55a2b937ad37450e1c2a28ba53900792';
const sourcePath = resolve(root, 'specifications/selfgraph-agentbridge/AGENTBRIDGE-SELFGRAPH.v0.3.json');
const liveDir = process.env.THIRDEYE_MORPH_STATE_DIR || resolve(os.homedir(), 'Library/Application Support/OURSELF/THIRDEYE-SIX-PRIMITIVES');
await mkdir(liveDir, { recursive:true, mode:0o700 });
const source = JSON.parse(await readFile(sourcePath, 'utf8'));
const result = executeSixPrimitiveMorph({
  reality:{ reality_id:'OURSELFTELLIGENCE-THIRDEYE', lineage_id:'AGENTBRIDGE-SELFGRAPH-v0.3' },
  intent:{ intent_id:'MORPH-SIX-LIVE-001', operation:'ADDITIVE_GRAPH_MORPH', parameters:{ primitive_count:6 } },
  boundary:{ scope:'LOCAL_SPECIFICATION', requested_effect:'LOCAL_SPECIFICATION' },
  model_proposal:{ proposal:'Launch six-primitives morph as validated loopback live reality; no external action' },
  graph:source,
  observed_inputs:[{ type:'MAIN_RECONTACT', commit:sourceCommit }]
});
if (result.status !== 'LOCAL_MORPH_EXECUTED') throw new Error('Morph did not execute: '+result.status);
const liveGraph = {
  ...result.graph,
  graph_id:'AGENTBRIDGE-SELFGRAPH-THIRDEYE-LIVE',
  version:'0.4.0',
  morph_overlay:{
    morph_id:'THIRDEYE-SIX-PRIMITIVES-001',
    version:'0.1.0',
    source_graph_version:source.version,
    source_commit:sourceCommit,
    primitive_ids:SIX_PRIMITIVES.map(x=>x.id),
    added_node_ids:result.stages[4].added_node_ids,
    reused_node_ids:result.stages[4].reused_node_ids,
    runtime_status:'LIVE_LOCAL_LOOPBACK',
    authority:'UNCHANGED',
    admission:'NOT_GRANTED',
    dispatch:false,
    external_effect:false
  }
};
const graphBytes=Buffer.from(JSON.stringify(liveGraph,null,2)+'\n');
const graphSha=createHash('sha256').update(graphBytes).digest('hex');
const manifest={
  reality_id:'OURSELFTELLIGENCE-THIRDEYE',
  reality_version:'0.4.0',
  status:'LIVE_LOCAL_LOOPBACK',
  lineage:['AgentBridge SELFGRAPH v0.3','THIRDEYE six-primitives additive morph v0.1'],
  source_commit:sourceCommit,
  source_graph_version:source.version,
  morph_execution:'EXECUTED_BEFORE_RUNTIME_BIND',
  morph_status:result.status,
  primitive_order:SIX_PRIMITIVES.map(x=>x.id),
  primitive_integration:{ added:result.stages[4].added_node_ids, reused:result.stages[4].reused_node_ids },
  graph_counts:{ nodes:liveGraph.nodes.length, edges:liveGraph.edges.length },
  live_graph_file_sha256:graphSha,
  integrity_receipt_sha256:result.receipt.sha256,
  authority:'UNCHANGED',
  admission:'NOT_GRANTED',
  dispatch:false,
  external_effect:false,
  signed:false,
  independent_witness:false,
  activated_at:new Date().toISOString()
};
const receipt={
  receipt_id:'THIRDEYE-SIX-PRIMITIVES-LIVE-LAUNCH-20261202-001',
  status:'REALITY_UPDATED_THEN_RUNTIME_LAUNCHED',
  execution_order:['MORPH_EXECUTED','LIVE_GRAPH_PERSISTED_AND_HASHED','RUNTIME_VALIDATED_GRAPH','LOOPBACK_SERVICE_LISTENED'],
  source_commit:sourceCommit,
  reality_version:manifest.reality_version,
  graph_sha256:graphSha,
  primitive_order:manifest.primitive_order,
  graph_counts:manifest.graph_counts,
  authority:'UNCHANGED',
  admission:'NOT_GRANTED',
  dispatch:false,
  external_effect:false,
  signature:false,
  independent_witness:false
};
await writeFile(resolve(liveDir,'current-reality.json'),graphBytes,{mode:0o644});
await writeFile(resolve(liveDir,'live-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{mode:0o644});
await writeFile(resolve(liveDir,'live-launch-receipt.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600});
process.stdout.write(JSON.stringify({event:'REALITY_UPDATED',manifest,receipt},null,2)+'\n');
await import('./live-server.mjs');
