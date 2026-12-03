import crypto from 'node:crypto';

const hash = value => crypto.createHash('sha256').update(stableJson(value)).digest('hex');
const stable = value => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, stable(value[key])])
  );
  return value;
};
const stableJson = value => JSON.stringify(stable(value));
const requireObject = (value, label) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(label + ' must be an object');
  }
  return value;
};

export const SIX_PRIMITIVES = Object.freeze([
  { id: 'CHAMBOXREALITY', jurisdiction: 'REALITY', function: 'bindReality' },
  { id: 'ACTIMANIRUN', jurisdiction: 'ACTION', function: 'compileIntent' },
  { id: 'SELFMOAT', jurisdiction: 'BOUNDARY', function: 'enforceMoat' },
  { id: 'MODELSELF', jurisdiction: 'COGNITION', function: 'classifyProposal' },
  { id: 'OURSELFGRAPHS', jurisdiction: 'LINEAGE', function: 'morphGraph' },
  { id: 'EVIDENCE', jurisdiction: 'EVIDENCE', function: 'recordIntegrity' }
]);

export function bindReality(input) {
  const reality = requireObject(input.reality, 'reality');
  if (!reality.reality_id || !reality.lineage_id) {
    throw new TypeError('reality.reality_id and reality.lineage_id are required');
  }
  return {
    primitive: 'CHAMBOXREALITY',
    state: 'BOUND',
    reality: { reality_id: reality.reality_id, lineage_id: reality.lineage_id },
    identityHash: hash(reality)
  };
}

export function compileIntent(input) {
  const intent = requireObject(input.intent, 'intent');
  if (!intent.intent_id || !intent.operation) throw new TypeError('intent_id and operation are required');
  return {
    primitive: 'ACTIMANIRUN',
    state: 'PROPOSED_NOT_DISPATCHED',
    action: { intent_id: intent.intent_id, operation: intent.operation, parameters: intent.parameters ?? {} },
    dispatch: false,
    external_effect: false
  };
}

export function enforceMoat(input) {
  const boundary = requireObject(input.boundary, 'boundary');
  const requested = boundary.requested_effect ?? 'NONE';
  const scope = boundary.scope ?? 'UNSPECIFIED';
  const allowed = requested === 'NONE' || requested === 'LOCAL_SPECIFICATION';
  return {
    primitive: 'SELFMOAT',
    state: allowed ? 'WITHIN_DECLARED_MOAT' : 'DENIED_BY_DEFAULT',
    scope,
    requested_effect: requested,
    permitted: allowed,
    reason: allowed ? 'No external actuation requested' : 'External or unclassified effect is not admitted by this morph'
  };
}

export function classifyProposal(input) {
  const proposal = requireObject(input.model_proposal, 'model_proposal');
  return {
    primitive: 'MODELSELF',
    state: 'COGNITIVE_PROPOSAL',
    proposal_hash: hash(proposal),
    authority: false,
    admission: false,
    execution: false
  };
}

export function morphGraph(input) {
  const graph = requireObject(input.graph, 'graph');
  if (!Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) {
    throw new TypeError('graph.nodes and graph.edges must be arrays');
  }
  const nodes = graph.nodes.map(node => ({ ...node }));
  const edges = graph.edges.map(edge => ({ ...edge }));
  const nodeIds = new Set(nodes.map(node => node.node_id));
  const edgeIds = new Set(edges.map(edge => edge.id));
  const primitiveIds = SIX_PRIMITIVES.map(item => item.id);
  for (const id of primitiveIds) {
    if (!nodeIds.has(id)) {
      nodes.push({
        node_id: id,
        kind: 'MORPH_PRIMITIVE',
        jurisdiction: SIX_PRIMITIVES.find(item => item.id === id).jurisdiction,
        standing: 'DEFINED_NOT_ADMITTED',
        source_ids: []
      });
      nodeIds.add(id);
    }
  }
  const morphEdges = [
    ['CHAMBOXREALITY', 'ACTIMANIRUN'],
    ['ACTIMANIRUN', 'SELFMOAT'],
    ['SELFMOAT', 'MODELSELF'],
    ['MODELSELF', 'OURSELFGRAPHS'],
    ['OURSELFGRAPHS', 'EVIDENCE']
  ];
  for (const [source, target] of morphEdges) {
    const id = 'THIRDEYE-MORPH:' + source + '>' + target;
    if (!edgeIds.has(id)) {
      edges.push({ id, source, target, relation: 'MORPH_SEQUENCE', standing: 'DEFINED_NOT_ADMITTED' });
      edgeIds.add(id);
    }
  }
  const result = { ...graph, nodes, edges };
  const known = new Set(nodes.map(node => node.node_id));
  for (const edge of edges) {
    if (!known.has(edge.source) || !known.has(edge.target)) throw new Error('Graph closure failure: ' + edge.id);
  }
  return {
    primitive: 'OURSELFGRAPHS',
    state: 'ADDITIVE_MORPH_VALIDATED',
    graph: result,
    added_node_ids: primitiveIds.filter(id => !graph.nodes.some(node => node.node_id === id)),
    reused_node_ids: primitiveIds.filter(id => graph.nodes.some(node => node.node_id === id)),
    graph_hash: hash(result)
  };
}

export function recordIntegrity(input) {
  const record = {
    reality: input.reality_binding,
    action: input.action_proposal,
    moat: input.moat,
    model: input.model_classification,
    graph_hash: input.graph_morph?.graph_hash ?? null,
    observed_inputs: input.observed_inputs ?? []
  };
  return {
    primitive: 'EVIDENCE',
    state: 'LOCAL_INTEGRITY_RECORD_ONLY',
    sha256: hash(record),
    signed: false,
    independent_witness: false,
    proves_runtime_effect: false,
    record
  };
}

/**
 * Executes the six-primitives morph as a pure, additive graph transformation.
 * It never dispatches an action, changes authority, or claims a live effect.
 */
export function executeSixPrimitiveMorph(input) {
  requireObject(input, 'input');
  const reality = bindReality(input);
  const action = compileIntent(input);
  const moat = enforceMoat(input);
  const model = classifyProposal(input);
  if (!moat.permitted) {
    return { status: 'MORPH_HALTED_AT_MOAT', stages: [reality, action, moat], dispatch: false, external_effect: false };
  }
  const graphMorph = morphGraph(input);
  const evidence = recordIntegrity({
    reality_binding: reality,
    action_proposal: action,
    moat,
    model_classification: model,
    graph_morph: graphMorph,
    observed_inputs: input.observed_inputs
  });
  return {
    morph_id: 'THIRDEYE-SIX-PRIMITIVES-001',
    status: 'LOCAL_MORPH_EXECUTED',
    stages: [reality, action, moat, model, graphMorph, evidence],
    graph: graphMorph.graph,
    receipt: evidence,
    authority: 'UNCHANGED',
    admission: 'NOT_GRANTED',
    dispatch: false,
    external_effect: false
  };
}
