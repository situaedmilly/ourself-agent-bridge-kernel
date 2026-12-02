import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { observePreflightDependencies } from '../src/preflight.mjs';

async function fixture(t, { authority, institution, witness } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gbtself-preflight-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const writeJson = async (name, value) => {
    const filePath = path.join(root, name);
    await writeFile(filePath, JSON.stringify(value), { mode: 0o600 });
    return filePath;
  };
  return {
    authorityPath: authority === undefined ? path.join(root, 'missing-authority.json') : await writeJson('authority.json', authority),
    institutionPath: institution === undefined ? await writeJson('institution.json', { manifest_id: 'OURSELF-ECOSYSTEM-MANIFEST-001', identity: { name: 'OURSELFECOSYSTEM' }, standing: { container: 'FORMED', institution: 'UNRESOLVED_RECONTACT_REQUIRED', environment: 'UNRESOLVED_RECONTACT_REQUIRED', launch: 'NOT_ESTABLISHED', admission: 'NOT_ESTABLISHED', effect_authority: 'NOT_CONFERRED_BY_THIS_MANIFEST' } }) : await writeJson('institution.json', institution),
    actionWitnessPath: witness === undefined ? await writeJson('witness.json', { receiptType: 'GBTSELF_ACTIONGPT_PAIRING_WITNESS', gpt: { savedState: 'LIVE_ONLY_ME', authenticationUi: 'API_KEY_BEARER', bearerCredentialSet: true, schemaParserErrors: 0, schemaServerUrl: 'https://gbtself.getmomentum.cloud' } }) : await writeJson('witness.json', witness),
  };
}

const validDeclaredAuthority = {
  protocol: 'OURSELFD_AUTHORITY',
  status: 'DECLARED',
  delegated_membrane: { name: 'ourselfd', scope: 'LOCAL_MAC' },
  execution: { remote: false, arbitrary: false, network_polling: false, system_mutation: false, default: 'DENY' }
};

const readyWitnessOnly = async () => ({
  ok: true,
  status: 200,
  json: async () => ({
    schema_version: 1,
    status: 'COMPLETED',
    code: 'SERVICE_READY',
    result: { service_status: 'READY', capabilities: ['CREATE_LOCAL_WITNESS'], issuer_registry_default_deny: true, graph_boundary: 'LOCAL_FILE_ADAPTER_ONLY' }
  })
});

test('freshly recontacted declarations do not become runtime authority or execution capability', async t => {
  const paths = await fixture(t, { authority: validDeclaredAuthority });
  const result = await observePreflightDependencies({
    ...paths,
    agentHealthUrl: 'http://local.test/health',
    fetchImpl: readyWitnessOnly,
    now: () => new Date('2026-10-24T17:00:00.000Z')
  });
  const { observations, reasons, executionPermitted } = result;
  assert.equal(executionPermitted, false);
  assert.equal(observations.savedCustomGptConfiguration.observed, true);
  assert.equal(observations.authority.recontacted, true);
  assert.equal(observations.authority.declarationStatus, 'DECLARED');
  assert.equal(observations.authority.defaultDecision, 'DENY');
  assert.equal(observations.authority.remoteExecutionAllowed, false);
  assert.equal(observations.authority.runtimeBoundGrantEstablished, false);
  assert.equal(observations.executionAgent.serviceReachable, true);
  assert.equal(observations.executionAgent.serviceStatus, 'READY');
  assert.deepEqual(observations.executionAgent.capabilityIds, ['CREATE_LOCAL_WITNESS']);
  assert.equal(observations.executionAgent.requestedCapabilityExposed, false);
  assert.equal(observations.institution.recontacted, true);
  assert.equal(observations.institution.establishedForGbtselfExecution, false);
  assert.ok(reasons.includes('customGptInvocationNotCorrelatedToOriginReceipt'));
  assert.ok(reasons.includes('executionAuthorityNotEstablishedForThisRuntime'));
  assert.ok(reasons.includes('callableOURSELFExecutionAgentNotExposedForRequestedCapability'));
  assert.ok(reasons.includes('institutionalStandingUnresolved'));
});

test('missing authority and institution evidence fail closed', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gbtself-preflight-missing-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const witnessPath = path.join(root, 'witness.json');
  await writeFile(witnessPath, JSON.stringify({ receiptType: 'OTHER' }), { mode: 0o600 });
  const result = await observePreflightDependencies({
    authorityPath: path.join(root, 'no-authority.json'),
    institutionPath: path.join(root, 'no-institution.json'),
    actionWitnessPath: witnessPath,
    agentHealthUrl: 'http://local.test/health',
    fetchImpl: async () => { throw new Error('offline'); }
  });
  assert.equal(result.executionPermitted, false);
  assert.equal(result.observations.authority.recontacted, false);
  assert.equal(result.observations.authority.runtimeBoundGrantEstablished, false);
  assert.equal(result.observations.institution.recontacted, false);
  assert.equal(result.observations.institution.establishedForGbtselfExecution, false);
  assert.equal(result.observations.executionAgent.serviceReachable, false);
  assert.ok(result.reasons.includes('executionAuthorityRecontactFailed'));
  assert.ok(result.reasons.includes('institutionalStandingRecontactFailed'));
  assert.ok(result.reasons.includes('callableOURSELFExecutionAgentServiceUnavailable'));
  assert.ok(result.reasons.includes('savedCustomGptConfigurationNotRecontacted'));
});

test('a plausible JSON runtime grant is not authority without a trusted admitted receipt verifier', async t => {
  const authority = {
    ...validDeclaredAuthority,
    status: 'ESTABLISHED',
    execution: { remote: true, default: 'ALLOW' },
    runtime_grant: { commandId: 'REALIZE_ACTIONGPT', runtime: 'GBTSELF_ACTION_BRIDGE', capability: 'REALIZE_ACTIONGPT_EXECUTION', effectBoundary: 'EXPLICITLY_BOUNDED', expiresAt: '2099-01-01T00:00:00.000Z' }
  };
  const paths = await fixture(t, { authority });
  const result = await observePreflightDependencies({
    ...paths,
    agentHealthUrl: 'http://local.test/health',
    fetchImpl: readyWitnessOnly
  });
  assert.equal(result.observations.authority.recontacted, true);
  assert.equal(result.observations.authority.runtimeBoundGrantEstablished, false);
  assert.ok(result.reasons.includes('executionAuthorityNotEstablishedForThisRuntime'));
  assert.equal(result.executionPermitted, false);
});

test('dynamic OURSELFD runtime state resolves the ephemeral port and verifies service identity', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gbtself-preflight-runtime-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const runtime = { schema_version: 1, status: 'READY', instance_id: 'runtime-instance-1', boot_id: 'runtime-boot-1', pid: 5854, host: '127.0.0.1', port: 49376 };
  const runtimeFile = path.join(root, 'runtime.json');
  await writeFile(runtimeFile, JSON.stringify(runtime), { mode: 0o600 });
  let observedUrl = null;
  const result = await observePreflightDependencies({
    ...await fixture(t, { authority: validDeclaredAuthority }),
    agentRuntimeFile: runtimeFile,
    fetchImpl: async url => {
      observedUrl = url;
      return { ok: true, status: 200, json: async () => ({ status: 'COMPLETED', instance_id: runtime.instance_id, result: { service_status: 'READY', boot_id: runtime.boot_id, pid: runtime.pid, host: runtime.host, port: runtime.port, capabilities: ['CREATE_LOCAL_WITNESS'] } }) };
    }
  });
  assert.equal(observedUrl, 'http://127.0.0.1:49376/health');
  assert.equal(result.observations.executionAgent.serviceReachable, true);
  assert.equal(result.observations.executionAgent.runtimeIdentityVerified, true);
  assert.equal(result.observations.executionAgent.runtimeFileStatus, 'READY');
  assert.equal(result.observations.executionAgent.requestedCapabilityExposed, false);
  assert.equal(result.executionPermitted, false);
});

test('invalid or non-loopback OURSELFD runtime state fails closed without probing', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'gbtself-preflight-runtime-invalid-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const runtimeFile = path.join(root, 'runtime.json');
  await writeFile(runtimeFile, JSON.stringify({ status: 'READY', host: '0.0.0.0', port: 49376, pid: 1, instance_id: 'x', boot_id: 'y' }), { mode: 0o600 });
  let probed = false;
  const result = await observePreflightDependencies({
    ...await fixture(t),
    agentRuntimeFile: runtimeFile,
    fetchImpl: async () => { probed = true; throw new Error('must not probe invalid target'); }
  });
  assert.equal(probed, false);
  assert.equal(result.observations.executionAgent.runtimeFileStatus, 'RUNTIME_CONTRACT_INVALID');
  assert.equal(result.observations.executionAgent.serviceReachable, false);
  assert.ok(result.reasons.includes('ourselfdRuntimeStateUnavailableOrInvalid'));
  assert.equal(result.executionPermitted, false);
});
