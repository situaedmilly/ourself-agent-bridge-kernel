import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const graph = JSON.parse(readFileSync(resolve(root, "specifications/selfgraph-agentbridge/AGENTBRIDGE-SELFGRAPH.v0.3.json"), "utf8"));
const sources = readFileSync(resolve(root, "specifications/selfgraph-agentbridge/AGENTBRIDGE-SOURCE-MANIFEST.v0.3.tsv"), "utf8")
  .split("\n").filter((line) => line && !line.startsWith("#"));

const parsedSources = sources.map((line) => line.split("|"));
const sourceIds = new Set(parsedSources.map((fields) => fields[0]));
const malformedSources = parsedSources.filter((f) => f.length !== 7 || !f.every(Boolean) || !/^[0-9a-f]{40}$/.test(f[4] ?? "") || !/^[0-9a-f]{40}$/.test(f[5] ?? "") || f[6] !== "EXACT_FILE_BLOB");
const duplicateSourceIds = sourceIds.size !== parsedSources.length;
const nodeIds = new Set((graph.nodes ?? []).map((node) => node.node_id));

const unresolvedSources = (graph.nodes ?? []).flatMap((node) =>
  (node.source_ids ?? []).filter((id) => !sourceIds.has(id)).map((id) => ({ node: node.node_id, source: id }))
);

const unresolvedEdges = (graph.edges ?? []).filter((edge) =>
  !nodeIds.has(edge.source) || !nodeIds.has(edge.target)
).map((edge) => edge.id);

const result = {
  graph_id: graph.graph_id,
  version: graph.version,
  source_bindings: sources.length,
  nodes: graph.nodes?.length ?? 0,
  edges: graph.edges?.length ?? 0,
  malformed_source_records: malformedSources.length,
  duplicate_source_ids: duplicateSourceIds,
  unresolved_sources: unresolvedSources,
  unresolved_edges: unresolvedEdges,
  source_reference_integrity: unresolvedSources.length === 0,
  edge_integrity: unresolvedEdges.length === 0,
  runtime_realization: graph.runtime_realization,
  graph_does_not_grant_authority: graph.standing?.authority_grant_by_graph === "FORBIDDEN",
  effect_claim_without_authority_and_witness: graph.standing?.effect_claim_without_authority_and_witness === "FORBIDDEN",
  founder_execution_delegation: graph.standing?.founder_execution_delegation?.status ?? "UNDECLARED"
};

console.log(JSON.stringify(result, null, 2));
