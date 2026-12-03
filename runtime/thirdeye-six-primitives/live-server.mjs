import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const liveDir = process.env.THIRDEYE_MORPH_STATE_DIR || resolve(os.homedir(), 'Library/Application Support/OURSELF/THIRDEYE-SIX-PRIMITIVES');
const graphPath = resolve(liveDir, 'current-reality.json');
const manifestPath = resolve(liveDir, 'live-manifest.json');
const host = '127.0.0.1';
const port = Number(process.env.THIRDEYE_MORPH_PORT || 49322);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const readState = async () => {
  const [graphBytes, manifestBytes] = await Promise.all([readFile(graphPath), readFile(manifestPath)]);
  const graph = JSON.parse(graphBytes);
  const manifest = JSON.parse(manifestBytes);
  if (sha(graphBytes) !== manifest.live_graph_file_sha256) throw new Error('LIVE_GRAPH_DIGEST_MISMATCH');
  const required = ['CHAMBOXREALITY','ACTIMANIRUN','SELFMOAT','MODELSELF','OURSELFGRAPHS','EVIDENCE'];
  const nodes = new Set(graph.nodes.map(n => n.node_id));
  const missing = required.filter(id => !nodes.has(id));
  if (missing.length) throw new Error('LIVE_GRAPH_PRIMITIVES_MISSING:' + missing.join(','));
  for (const edge of graph.edges) {
    if (!nodes.has(edge.source) || !nodes.has(edge.target)) throw new Error('LIVE_GRAPH_EDGE_CLOSURE_FAILURE:' + edge.id);
  }
  return { graph, manifest, graphBytes, manifestBytes, missing };
};
const state = await readState();
const response = (res, status, body) => {
  const bytes = Buffer.from(JSON.stringify(body));
  res.writeHead(status, {
    'content-type':'application/json; charset=utf-8',
    'cache-control':'no-store',
    'content-length':bytes.length,
    'x-content-type-options':'nosniff'
  });
  res.end(bytes);
};
const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  if (req.method !== 'GET') return response(res, 405, { error:'READ_ONLY_MORPH_RUNTIME', method:req.method, external_effect:false });
  if (url.pathname === '/health') return response(res, 200, {
    service:'THIRDEYE_SIX_PRIMITIVES_LIVE_RUNTIME',
    status:'LIVE',
    bind:host,
    port,
    reality_id:state.manifest.reality_id,
    reality_version:state.manifest.reality_version,
    live_graph_sha256:state.manifest.live_graph_file_sha256,
    primitive_count:6,
    node_count:state.graph.nodes.length,
    edge_count:state.graph.edges.length,
    authority:'UNCHANGED',
    admission:'NOT_GRANTED',
    dispatch:false,
    external_effect:false
  });
  if (url.pathname === '/reality') return response(res, 200, {
    reality_id:state.manifest.reality_id,
    reality_version:state.manifest.reality_version,
    lineage:state.manifest.lineage,
    graph:state.graph,
    graph_sha256:state.manifest.live_graph_file_sha256,
    live_status:'LOADED_AND_VALIDATED',
    authority:'UNCHANGED',
    admission:'NOT_GRANTED',
    external_effect:false
  });
  if (url.pathname === '/manifest') return response(res, 200, state.manifest);
  return response(res, 404, { error:'NOT_FOUND' });
});
server.on('error', error => {
  process.stderr.write(JSON.stringify({ service:'THIRDEYE_SIX_PRIMITIVES_LIVE_RUNTIME', error:error.code || error.message })+'\n');
  process.exitCode = 1;
});
server.listen(port, host, () => {
  process.stdout.write(JSON.stringify({
    event:'MORPH_RUNTIME_LAUNCHED',
    status:'LIVE',
    bind:host,
    port,
    reality_id:state.manifest.reality_id,
    reality_version:state.manifest.reality_version,
    graph_sha256:state.manifest.live_graph_file_sha256,
    node_count:state.graph.nodes.length,
    edge_count:state.graph.edges.length,
    authority:'UNCHANGED',
    admission:'NOT_GRANTED',
    dispatch:false,
    external_effect:false
  })+'\n');
});
