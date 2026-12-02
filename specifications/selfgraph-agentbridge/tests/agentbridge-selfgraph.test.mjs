import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../../..");
const graph = JSON.parse(readFileSync(resolve(root, "specifications/selfgraph-agentbridge/AGENTBRIDGE-SELFGRAPH.v0.3.json"), "utf8"));
const sourceLines = readFileSync(resolve(root, "specifications/selfgraph-agentbridge/AGENTBRIDGE-SOURCE-MANIFEST.v0.3.tsv"), "utf8")
  .split("\n").filter((line) => line && !line.startsWith("#"));

test("AGENTBRIDGE graph is explicitly manifested", () => {
  assert.equal(graph.graph_id, "AGENTBRIDGE");
  assert.equal(graph.version, "0.3.0");
  assert.equal(graph.artifact_status, "MANIFESTED_SOURCE_PINNED_AND_LOCAL_GBTSELF_RUNTIME_RECONTACTED");
});

test("source custody is exact-file/blob bound", () => {
  assert.ok(sourceLines.length >= 100);
  for (const line of sourceLines) {
    const [id, repo, path, ref, commit, blobSha, binding] = line.split("|");
    assert.match(id, /^SRC-[0-9]{3}$/);
    assert.ok(repo);
    assert.ok(path);
    assert.ok(ref);
    assert.match(commit, /^[0-9a-f]{40}$/);
    assert.match(blobSha, /^[0-9a-f]{40}$/);
    assert.equal(binding, "EXACT_FILE_BLOB");
  }
});

test("required AgentBridge jurisdictions are represented", () => {
  const ids = new Set(graph.nodes.map((node) => node.node_id));
  for (const required of [
    "MODELSELF","AGENTBRIDGE-PROFILE","AGENTBRIDGE-CONTRACT",
    "BRIDGESELF","OURSELFD-CORE","TERMINAL-APPROVAL-BRIDGE",
    "RUNTIMESELF-ORCHESTRATOR","OURSELFMCP-BRIDGE",
    "CAUSAL-ACTUATION","IDENTITYSELF","ADMISSIONSELF","AUTHORITYSELF"
  ]) assert.ok(ids.has(required), "missing " + required);
});

test("graph does not claim runtime realization or grant authority", () => {
  assert.equal(graph.runtime_realization, "NOT_ESTABLISHED");
  assert.equal(graph.standing.authority_grant_by_graph, "FORBIDDEN");
  assert.equal(graph.standing.effect_claim_without_authority_and_witness, "FORBIDDEN");
});

test("v0.2 binds SELFPI, hardware, interconnection, and THIRDEYE realities", () => {
  const ids = new Set(graph.nodes.map((node) => node.node_id));
  for (const required of ["SELFPI-BOOTREALITY","OURHARDWARESELF-COMPILER","PIPE-PORTAL-INTERCONNECTION","MODELSELF-HERMES-ADAPTER","BLOBSELF-REVERSE-OBSERVATION","SELFGRAPH-REALISELF-VALIDATOR","ALCHEMYAGENTBRIDGE-THIRDEYE","FOUNDERGPT-EXECUTION-DELEGATION","GBTSELF-ACTION-BRIDGE","GPT-SESSION-ACTION-INGRESS","GBTSELF-REVERSELF-PREFLIGHT","OURSELFD-DYNAMIC-RUNTIME-IDENTITY","GBTSELF-EXECUTION-GATE"]) assert.ok(ids.has(required), "missing " + required);
  assert.equal(graph.standing.founder_execution_delegation.status, "FOUNDER_DECLARED_FOR_THIS_WORKSTREAM");
  assert.equal(graph.standing.founder_execution_delegation.self_elevation, "FORBIDDEN");
  assert.equal(graph.standing.runtime_realization, "NOT_ESTABLISHED");
});

test("v0.3 records the live GBTSELF/OURSELFD recontact without promoting execution", () => {
  const obs = graph.local_runtime_observation;
  assert.equal(obs.GBTSELF_ACTION_BRIDGE.health, "PASS");
  assert.equal(obs.OURSELFD.runtime_identity_match, true);
  assert.deepEqual(obs.OURSELFD.capabilities, ["CREATE_LOCAL_WITNESS"]);
  assert.equal(obs.OURSELFD.requested_capability_exposed, false);
  assert.equal(obs.preflight.execution_permitted, false);
  assert.equal(obs.preflight.dispatch, false);
  assert.equal(obs.preflight.external_effect, false);
  const gate = graph.nodes.find((node) => node.node_id === "GBTSELF-EXECUTION-GATE");
  assert.equal(gate.standing, "BLOCKED_DEFAULT_DENY; FOUR_GATES_NOT_SATISFIED");
});

test("constitutional invariants and source references remain closed", () => {
  for (const invariant of ["MODEL != AUTHORITY","MCP != AUTHORITY","CAPABILITY != AUTHORITY","AUTHORITY != ADMISSION","ADMISSION != ACTUATION","ACTUATION != EXECUTION","EXECUTION != EFFECT","RECEIPT != EFFECT","OBSERVATION != AUTHORITY","IDENTITY != ADDRESS","ADDRESS != LOCATION","TRANSPORT != PROOF","NO_AUTHORITY -> NO_AUTHORIZED_EFFECT","FOREIGN_OBSERVATION -> NO_SELF_AUTHORITY"]) assert.ok(graph.invariants.includes(invariant), "missing invariant: " + invariant);
  const sourceIds = new Set(sourceLines.map((line) => line.split("|")[0]));
  for (const node of graph.nodes) for (const sourceId of node.source_ids ?? []) assert.ok(sourceIds.has(sourceId), node.node_id + " unresolved " + sourceId);
  assert.equal(new Set(sourceLines.map((line) => line.split("|")[0])).size, sourceLines.length);
});

test("every edge resolves to an existing graph node", () => {
  const ids = new Set(graph.nodes.map((node) => node.node_id));
  for (const edge of graph.edges) {
    assert.ok(ids.has(edge.source), edge.id + " source unresolved");
    assert.ok(ids.has(edge.target), edge.id + " target unresolved");
  }
});
