import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { currentBridgeBuildSha256, evaluateReverSelf } from '../src/reverself.mjs';

const canonicalJson = value => {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
};
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function setup(t) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'gbtself-reverself-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const identityDir = path.join(home, 'OURSELF', 'identity');
  await mkdir(identityDir, { recursive: true, mode: 0o700 });

  const buildSha = await currentBridgeBuildSha256();
  const requestSchemaArtifact = {
    recordType: 'GBTSELF_ACTION_REQUEST_SCHEMA',
    schemaVersion: 1,
    schemaId: 'synthetic-request-schema-v1',
    schema: {
      type: 'object',
      required: ['commandId'],
      additionalProperties: false,
      properties: { commandId: { type: 'string' } }
    }
  };
  const responseContractArtifact = {
    recordType: 'GBTSELF_ACTION_RESPONSE_CONTRACT',
    schemaVersion: 1,
    schemaId: 'synthetic-response-schema-v1',
    schema: {
      type: 'object',
      required: ['status', 'externalEffect'],
      additionalProperties: false,
      properties: { status: { type: 'string' }, externalEffect: { type: 'boolean' } }
    }
  };
  const requestSchemaBytes = Buffer.from(JSON.stringify(requestSchemaArtifact, null, 2) + '\n');
  const responseContractBytes = Buffer.from(JSON.stringify(responseContractArtifact, null, 2) + '\n');
  await writeFile(path.join(identityDir, 'gbtself-action-request-schema.v1.json'), requestSchemaBytes, { mode: 0o600 });
  await writeFile(path.join(identityDir, 'gbtself-action-response-contract.v1.json'), responseContractBytes, { mode: 0o600 });
  const contract = {
    recordType: 'GBTSELF_ACTION_EXECUTION_CONTRACT',
    schemaVersion: 1,
    contractId: 'test-contract-only',
    runtimeId: 'GBTSELF_ACTION_BRIDGE',
    commandId: 'REALIZE_ACTIONGPT',
    capabilityId: 'REALIZE_ACTIONGPT_EXECUTION',
    endpoint: 'https://example.invalid/v1/actions/REALIZE_ACTIONGPT',
    method: 'POST',
    operationId: 'executeGbtselfAction',
    requestSchemaSha256: sha256(requestSchemaBytes),
    responseContractSha256: sha256(responseContractBytes),
    bridgeBuildSha256: buildSha,
    effectBoundary: {
      class: 'LOCAL_MUTATION',
      target: 'SYNTHETIC_TEST_TARGET_ONLY',
      scope: 'isolated-test-fixture',
      reversible: false
    }
  };
  const contractBytes = Buffer.from(JSON.stringify(contract, null, 2) + '\n');
  const contractSha = sha256(contractBytes);
  const manifest = {
    manifest_id: 'OURSELF-ECOSYSTEM-MANIFEST-001',
    identity: { name: 'OURSELFECOSYSTEM' },
    standing: { institution: 'ESTABLISHED', environment: 'ESTABLISHED', launch: 'ESTABLISHED', admission: 'ESTABLISHED' }
  };
  const manifestSha = sha256(Buffer.from(JSON.stringify(manifest)));

  const execKeys = crypto.generateKeyPairSync('ed25519');
  const institutionKeys = crypto.generateKeyPairSync('ed25519');
  const issuers = [
    {
      issuer: 'independent-execution-authority-test',
      keyId: 'test-exec-key',
      purpose: 'EXECUTION_AUTHORITY',
      algorithm: 'Ed25519',
      publicKeyPem: execKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      enabled: true,
      allowedRuntimeIds: ['GBTSELF_ACTION_BRIDGE'],
      allowedCommands: ['REALIZE_ACTIONGPT'],
      allowedCapabilityIds: ['REALIZE_ACTIONGPT_EXECUTION']
    },
    {
      issuer: 'independent-institution-test',
      keyId: 'test-institution-key',
      purpose: 'INSTITUTIONAL_ADMISSION',
      algorithm: 'Ed25519',
      publicKeyPem: institutionKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      enabled: true,
      allowedRuntimeIds: ['GBTSELF_ACTION_BRIDGE'],
      allowedCommands: ['REALIZE_ACTIONGPT'],
      allowedCapabilityIds: ['REALIZE_ACTIONGPT_EXECUTION']
    }
  ];
  const registry = {
    schemaVersion: 1,
    registryId: 'GBTSELF_THIRD_EYE_TRUST_REGISTRY',
    defaultDecision: 'DENY',
    issuers
  };
  const registryBytes = Buffer.from(JSON.stringify(registry, null, 2) + '\n');
  const registrySha = sha256(registryBytes);
  const now = new Date();
  const iso = ms => new Date(now.getTime() + ms).toISOString();

  const sign = (record, privateKey) => {
    const signature = crypto.sign(null, Buffer.from(canonicalJson(record)), privateKey).toString('base64url');
    return { ...record, signature };
  };
  const grant = sign({
    recordType: 'GBTSELF_RUNTIME_EXECUTION_AUTHORIZATION',
    schemaVersion: 1,
    receiptId: crypto.randomUUID(),
    issuer: issuers[0].issuer,
    keyId: issuers[0].keyId,
    commandId: 'REALIZE_ACTIONGPT',
    runtimeId: 'GBTSELF_ACTION_BRIDGE',
    capabilityId: 'REALIZE_ACTIONGPT_EXECUTION',
    actionContractSha256: contractSha,
    issuedAt: iso(-1000),
    expiresAt: iso(120000),
    decision: 'ALLOW'
  }, execKeys.privateKey);
  const admission = sign({
    recordType: 'GBTSELF_INSTITUTIONAL_ADMISSION',
    schemaVersion: 1,
    admissionId: crypto.randomUUID(),
    issuer: issuers[1].issuer,
    keyId: issuers[1].keyId,
    commandId: 'REALIZE_ACTIONGPT',
    runtimeId: 'GBTSELF_ACTION_BRIDGE',
    capabilityId: 'REALIZE_ACTIONGPT_EXECUTION',
    actionContractSha256: contractSha,
    manifestSha256: manifestSha,
    environment: 'GBTSELF_ACTION_BRIDGE',
    effectAuthority: 'CONFERRED_FOR_GBTSELF_EXECUTION',
    issuedAt: iso(-1000),
    expiresAt: iso(3600000),
    decision: 'ADMIT'
  }, institutionKeys.privateKey);

  const write = async (name, bytesOrValue) => {
    const bytes = Buffer.isBuffer(bytesOrValue)
      ? bytesOrValue
      : Buffer.from(JSON.stringify(bytesOrValue, null, 2) + '\n');
    await writeFile(path.join(identityDir, name), bytes, { mode: 0o600 });
  };
  await write('gbtself-action-execution-contract.v1.json', contractBytes);
  await write('gbtself-execution-authorization.v1.json', grant);
  await write('gbtself-institutional-admission.v1.json', admission);
  await write('gbtself-trusted-issuers.v1.json', registryBytes);

  const authority = {
    protocol: 'OURSELFD_AUTHORITY',
    status: 'DECLARED',
    delegated_membrane: { name: 'ourselfd' },
    admission: { required: true, receipt_required: true },
    execution: { default: 'DENY', remote: false }
  };
  return {
    home,
    authority,
    manifest,
    manifestSha,
    registrySha,
    grantPath: path.join(identityDir, 'gbtself-execution-authorization.v1.json'),
    admissionPath: path.join(identityDir, 'gbtself-institutional-admission.v1.json'),
    contractPath: path.join(identityDir, 'gbtself-action-execution-contract.v1.json'),
    registryPath: path.join(identityDir, 'gbtself-trusted-issuers.v1.json'),
    requestSchemaPath: path.join(identityDir, 'gbtself-action-request-schema.v1.json'),
    responseContractPath: path.join(identityDir, 'gbtself-action-response-contract.v1.json'),
    contractSha,
    execKeys,
    institutionKeys,
    issuers,
    async evaluate({ trustRegistrySha256Pin = registrySha, agentOverrides = {}, institutionManifest = manifest, authorityOverride = authority } = {}) {
      return evaluateReverSelf({
        authority: authorityOverride,
        authorityRecontacted: true,
        institutionManifest,
        institutionRecontacted: true,
        institutionManifestSha256: manifestSha,
        home,
        trustRegistrySha256Pin,
        agent: {
          serviceReachable: true,
          serviceStatus: 'READY',
          requestedCapabilityExposed: true,
          capabilityReadiness: 'EXECUTABLE',
          capabilityContractSha256: contractSha,
          ...agentOverrides
        },
        now
      });
    }
  };
}

test('valid synthetic receipts do not override the current explicit remote-execution denial', async t => {
  const f = await setup(t);
  const result = await f.evaluate();
  assert.equal(result.executionEligible, false);
  assert.deepEqual(result.gates, {
    actionContractEstablished: true,
    executionAuthorityEstablished: false,
    callableExecutionAgentAvailable: true,
    institutionalStandingEstablished: true
  });
  assert.equal(result.executionAuthorization.status, 'SIGNATURE_VERIFIED');
  assert.equal(result.institutionalAdmission.status, 'SIGNATURE_VERIFIED');
  assert.equal(result.institutionalAdmission.issuerIndependentOfExecutionAuthority, true);
  assert.ok(result.reasons.includes('remoteExecutionNotGrantedByCurrentAuthority'));
  assert.equal(result.dispatchBoundary, 'PREFLIGHT_ONLY_NO_DISPATCH');
  assert.equal(result.externalEffect, false);
});

test('a present issuer registry is not trusted unless its digest is pinned outside the registry', async t => {
  const f = await setup(t);
  const result = await f.evaluate({ trustRegistrySha256Pin: '' });
  assert.equal(result.executionEligible, false);
  assert.equal(result.trustedIssuerRegistry.independentlyPinned, false);
  assert.equal(result.trustedIssuerRegistry.status, 'TRUST_REGISTRY_UNPINNED');
  assert.ok(result.reasons.includes('trustedIssuerRegistryNotIndependentlyPinned'));
  assert.equal(result.externalEffect, false);
});

test('tampered execution authorization signature fails closed', async t => {
  const f = await setup(t);
  const grant = JSON.parse(await (await import('node:fs/promises')).readFile(f.grantPath, 'utf8'));
  grant.expiresAt = new Date(Date.parse(grant.expiresAt) + 1000).toISOString();
  await writeFile(f.grantPath, JSON.stringify(grant, null, 2) + '\n', { mode: 0o600 });
  const result = await f.evaluate();
  assert.equal(result.executionEligible, false);
  assert.equal(result.executionAuthorization.status, 'SIGNATURE_INVALID');
  assert.equal(result.gates.executionAuthorityEstablished, false);
});

test('one issuer cannot self-certify the institutional admission gate', async t => {
  const f = await setup(t);
  const grant = JSON.parse(await (await import('node:fs/promises')).readFile(f.grantPath, 'utf8'));
  const admission = JSON.parse(await (await import('node:fs/promises')).readFile(f.admissionPath, 'utf8'));
  const { signature: _signature, ...unsignedAdmission } = admission;
  unsignedAdmission.issuer = f.issuers[0].issuer;
  unsignedAdmission.keyId = f.issuers[0].keyId;
  const signature = crypto.sign(null, Buffer.from(canonicalJson(unsignedAdmission)), f.execKeys.privateKey).toString('base64url');
  await writeFile(f.admissionPath, JSON.stringify({ ...unsignedAdmission, signature }, null, 2) + '\n', { mode: 0o600 });
  const result = await f.evaluate();
  assert.equal(result.gates.executionAuthorityEstablished, false);
  assert.equal(result.gates.institutionalStandingEstablished, false);
  assert.equal(result.executionEligible, false);
  assert.equal(result.institutionalAdmission.issuerIndependentOfExecutionAuthority, false);
  assert.equal(result.externalEffect, false);
});

test('health alone cannot promote a missing or non-executable capability contract', async t => {
  const f = await setup(t);
  const result = await f.evaluate({
    agentOverrides: { capabilityReadiness: 'UNRESOLVED', capabilityContractSha256: null }
  });
  assert.equal(result.gates.callableExecutionAgentAvailable, false);
  assert.equal(result.executionEligible, false);
  assert.ok(result.reasons.includes('executionAgentCapabilityNotExecutionReady'));
  assert.equal(result.dispatchBoundary, 'PREFLIGHT_ONLY_NO_DISPATCH');
});


test('different issuer labels cannot disguise reuse of the same signing key', async t => {
  const f = await setup(t);
  const registry = JSON.parse(await (await import('node:fs/promises')).readFile(f.registryPath, 'utf8'));
  registry.issuers[1].publicKeyPem = registry.issuers[0].publicKeyPem;
  const registryBytes = Buffer.from(JSON.stringify(registry, null, 2) + '\n');
  await writeFile(f.registryPath, registryBytes, { mode: 0o600 });

  const admission = JSON.parse(await (await import('node:fs/promises')).readFile(f.admissionPath, 'utf8'));
  delete admission.signature;
  admission.signature = crypto.sign(
    null,
    Buffer.from(canonicalJson(admission)),
    f.execKeys.privateKey
  ).toString('base64url');
  await writeFile(f.admissionPath, JSON.stringify(admission, null, 2) + '\n', { mode: 0o600 });

  const result = await f.evaluate({ trustRegistrySha256Pin: sha256(registryBytes) });
  assert.equal(result.trustedIssuerRegistry.status, 'TRUST_REGISTRY_INVALID');
  assert.equal(result.gates.executionAuthorityEstablished, false);
  assert.equal(result.gates.institutionalStandingEstablished, false);
  assert.equal(result.institutionalAdmission.issuerIndependentOfExecutionAuthority, false);
  assert.equal(result.executionEligible, false);
  assert.equal(result.externalEffect, false);
});


test('action-contract gate rejects unrecognized properties instead of guessing semantics', async t => {
  const f = await setup(t);
  const contract = JSON.parse(await (await import('node:fs/promises')).readFile(f.contractPath, 'utf8'));
  contract.dispatchArbitraryCommand = true;
  await writeFile(f.contractPath, JSON.stringify(contract, null, 2) + '\n', { mode: 0o600 });
  const result = await f.evaluate();
  assert.equal(result.actionContract.status, 'CONTRACT_FIELDS_MISMATCH');
  assert.equal(result.gates.actionContractEstablished, false);
  assert.equal(result.executionEligible, false);
  assert.equal(result.externalEffect, false);
});


test('request and response schema bytes are hash-bound to the exact action contract', async t => {
  const f = await setup(t);
  const artifact = JSON.parse(await (await import('node:fs/promises')).readFile(f.requestSchemaPath, 'utf8'));
  artifact.schema.properties.commandId.description = 'tampered schema after contract signing';
  await writeFile(f.requestSchemaPath, JSON.stringify(artifact, null, 2) + '\n', { mode: 0o600 });
  const result = await f.evaluate();
  assert.equal(result.actionContract.status, 'REQUEST_SCHEMA_DIGEST_MISMATCH');
  assert.equal(result.gates.actionContractEstablished, false);
  assert.equal(result.executionEligible, false);
  assert.equal(result.externalEffect, false);
});

 
test('a signed action admission cannot promote unresolved standing in the current institution manifest', async t => {
  const f = await setup(t);
  const unresolvedManifest = {
    ...f.manifest,
    standing: {
      institution: 'UNRESOLVED_RECONTACT_REQUIRED',
      environment: 'UNRESOLVED_RECONTACT_REQUIRED',
      launch: 'NOT_ESTABLISHED',
      admission: 'NOT_ESTABLISHED'
    }
  };
  const result = await f.evaluate({ institutionManifest: unresolvedManifest });
  assert.equal(result.institutionalAdmission.status, 'SIGNATURE_VERIFIED');
  assert.equal(result.institutionalAdmission.baseInstitutionalStandingEstablished, false);
  assert.equal(result.gates.institutionalStandingEstablished, false);
  assert.equal(result.executionEligible, false);
  assert.equal(result.externalEffect, false);
});

 
test('institutional admission is evaluated independently from a missing action-authority receipt', async t => {
  const f = await setup(t);
  await rm(f.grantPath, { force: true });
  const result = await f.evaluate();
  assert.equal(result.gates.actionContractEstablished, true);
  assert.equal(result.executionAuthorization.status, 'NOT_FOUND');
  assert.equal(result.gates.executionAuthorityEstablished, false);
  assert.equal(result.institutionalAdmission.status, 'SIGNATURE_VERIFIED');
  assert.equal(result.institutionalAdmission.baseInstitutionalStandingEstablished, true);
  assert.equal(result.gates.institutionalStandingEstablished, true);
  assert.equal(result.executionEligible, false);
  assert.equal(result.externalEffect, false);
});
