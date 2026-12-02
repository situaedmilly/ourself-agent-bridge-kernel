import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CONFIG_PATH = path.join(ROOT, 'config', 'third-eye-reverself.v1.json');
const SHA256 = /^[0-9a-f]{64}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;
const HEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

async function readJsonEvidence(filePath, { rejectWritableByOthers = false } = {}) {
  try {
    const stat = await fs.lstat(filePath);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      return { ok: false, status: 'UNSAFE_FILE_TYPE', sha256: null, value: null };
    }
    if (rejectWritableByOthers && (stat.mode & 0o022) !== 0) {
      return { ok: false, status: 'UNSAFE_FILE_PERMISSIONS', sha256: null, value: null };
    }
    const bytes = await fs.readFile(filePath);
    let value;
    try { value = JSON.parse(bytes.toString('utf8')); }
    catch { return { ok: false, status: 'INVALID_JSON', sha256: sha256(bytes), value: null }; }
    return { ok: true, status: 'RECONTACTED', sha256: sha256(bytes), value };
  } catch (error) {
    return {
      ok: false,
      status: error.code === 'ENOENT' ? 'NOT_FOUND' : 'READ_FAILED',
      sha256: null,
      value: null
    };
  }
}

export async function currentBridgeBuildSha256() {
  const files = [
    'src/server.mjs',
    'src/preflight.mjs',
    'src/reverself.mjs',
    'openapi.yaml',
    'config/third-eye-reverself.v1.json',
    'config/gbtself-action-execution-contract.schema.json',
    'config/gbtself-execution-agent-contract.schema.json',
    'config/gbtself-reverself-gate-matrix.v1.json',
    'config/gbtself-execution-authorization.schema.json',
    'config/gbtself-institutional-admission.schema.json',
    'config/gbtself-trusted-issuers.schema.json'
  ];
  const hash = crypto.createHash('sha256');
  for (const relative of files) {
    const bytes = await fs.readFile(path.join(ROOT, relative));
    hash.update(relative);
    hash.update(Buffer.from([0]));
    hash.update(bytes);
    hash.update(Buffer.from([0]));
  }
  return hash.digest('hex');
}

function validDateWindow(record, now, maxLifetimeSeconds) {
  const issued = Date.parse(record.issuedAt);
  const expires = Date.parse(record.expiresAt);
  return Number.isFinite(issued) &&
    Number.isFinite(expires) &&
    expires > now.getTime() &&
    issued <= now.getTime() + 30_000 &&
    expires > issued &&
    expires - issued <= maxLifetimeSeconds * 1000 &&
    expires - now.getTime() <= maxLifetimeSeconds * 1000;
}

function validateSchemaArtifact(evidence, expectedRecordType, config) {
  if (!evidence?.ok) {
    return { ok: false, status: `SCHEMA_ARTIFACT_${evidence?.status ?? 'UNAVAILABLE'}`, sha256: evidence?.sha256 ?? null };
  }
  const artifact = evidence.value;
  const required = config.actionSchemaArtifacts.requiredFields;
  if (!artifact || typeof artifact !== 'object' || Array.isArray(artifact) ||
    Object.keys(artifact).sort().join(',') !== [...required].sort().join(',') ||
    artifact.recordType !== expectedRecordType ||
    artifact.schemaVersion !== config.actionSchemaArtifacts.schemaVersion ||
    typeof artifact.schemaId !== 'string' || !artifact.schemaId.trim() ||
    !artifact.schema || typeof artifact.schema !== 'object' || Array.isArray(artifact.schema)) {
    return { ok: false, status: 'SCHEMA_ARTIFACT_INVALID', sha256: evidence.sha256 };
  }
  const schema = artifact.schema;
  if (
    (config.actionSchemaArtifacts.requireObjectSchema && schema.type !== 'object') ||
    (config.actionSchemaArtifacts.requireAdditionalPropertiesFalse && schema.additionalProperties !== false) ||
    (config.actionSchemaArtifacts.requireExplicitRequiredProperties &&
      (!Array.isArray(schema.required) || schema.required.length === 0 ||
       schema.required.some(key => typeof key !== 'string' || !Object.hasOwn(schema.properties ?? {}, key)))) ||
    !schema.properties || typeof schema.properties !== 'object' || Array.isArray(schema.properties)
  ) {
    return { ok: false, status: 'SCHEMA_ARTIFACT_SHAPE_INVALID', sha256: evidence.sha256 };
  }
  return { ok: true, status: 'ESTABLISHED', sha256: evidence.sha256, schemaId: artifact.schemaId };
}

function validateActionContract(contract, { rawSha256, buildSha256, config, requestSchemaEvidence, responseContractEvidence }) {
  const required = config.actionContractContract.requiredFields;
  if (!SHA256.test(buildSha256 ?? '')) {
    return { ok: false, status: 'BRIDGE_BUILD_UNRESOLVED', sha256: rawSha256 };
  }
  if (!contract || typeof contract !== 'object' || Array.isArray(contract)) {
    return { ok: false, status: 'INVALID_CONTRACT', sha256: rawSha256 };
  }
  if (Object.keys(contract).sort().join(',') !== [...required].sort().join(',')) {
    return { ok: false, status: 'CONTRACT_FIELDS_MISMATCH', sha256: rawSha256 };
  }
  if (required.some(key => !Object.hasOwn(contract, key))) {
    return { ok: false, status: 'CONTRACT_FIELDS_MISSING', sha256: rawSha256 };
  }
  const requestSchema = validateSchemaArtifact(
    requestSchemaEvidence,
    config.actionSchemaArtifacts.requestRecordType,
    config
  );
  if (!requestSchema.ok) return { ok: false, status: `REQUEST_${requestSchema.status}`, sha256: rawSha256 };
  const responseContract = validateSchemaArtifact(
    responseContractEvidence,
    config.actionSchemaArtifacts.responseRecordType,
    config
  );
  if (!responseContract.ok) return { ok: false, status: `RESPONSE_${responseContract.status}`, sha256: rawSha256 };
  if (contract.requestSchemaSha256 !== requestSchema.sha256) {
    return { ok: false, status: 'REQUEST_SCHEMA_DIGEST_MISMATCH', sha256: rawSha256 };
  }
  if (contract.responseContractSha256 !== responseContract.sha256) {
    return { ok: false, status: 'RESPONSE_CONTRACT_DIGEST_MISMATCH', sha256: rawSha256 };
  }
  if (
    contract.recordType !== config.actionContractContract.recordType ||
    contract.schemaVersion !== 1 ||
    contract.runtimeId !== config.runtimeId ||
    contract.commandId !== config.commandId ||
    contract.capabilityId !== config.requiredCapabilityId ||
    typeof contract.contractId !== 'string' || contract.contractId.length < 1 ||
    typeof contract.operationId !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{2,127}$/.test(contract.operationId) ||
    contract.method !== config.actionContractContract.method ||
    typeof contract.endpoint !== 'string' ||
    !SHA256.test(contract.requestSchemaSha256 ?? '') ||
    !SHA256.test(contract.responseContractSha256 ?? '') ||
    contract.bridgeBuildSha256 !== buildSha256 ||
    !contract.effectBoundary || typeof contract.effectBoundary !== 'object' ||
    !['LOCAL_MUTATION', 'EXTERNAL_MUTATION'].includes(contract.effectBoundary.class) ||
    typeof contract.effectBoundary.target !== 'string' || !contract.effectBoundary.target.trim() ||
    typeof contract.effectBoundary.scope !== 'string' || !contract.effectBoundary.scope.trim() ||
    typeof contract.effectBoundary.reversible !== 'boolean'
  ) {
    return { ok: false, status: contract.bridgeBuildSha256 !== buildSha256 ? 'BRIDGE_BUILD_MISMATCH' : 'CONTRACT_INVALID', sha256: rawSha256 };
  }
  try {
    const endpoint = new URL(contract.endpoint);
    if (
      !['https:', 'http:'].includes(endpoint.protocol) ||
      endpoint.username || endpoint.password || endpoint.hash || endpoint.search ||
      (endpoint.protocol === 'http:' && !['127.0.0.1', 'localhost', '::1'].includes(endpoint.hostname))
    ) return { ok: false, status: 'CONTRACT_ENDPOINT_INVALID', sha256: rawSha256 };
  } catch {
    return { ok: false, status: 'CONTRACT_ENDPOINT_INVALID', sha256: rawSha256 };
  }
  return {
    ok: true,
    status: 'ESTABLISHED',
    sha256: rawSha256,
    contractId: contract.contractId,
    operationId: contract.operationId,
    endpoint: contract.endpoint,
    method: contract.method,
    effectClass: contract.effectBoundary.class,
    effectTarget: contract.effectBoundary.target,
    effectScope: contract.effectBoundary.scope
  };
}

function validTrustRegistry(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const registryKeys = ['schemaVersion', 'registryId', 'defaultDecision', 'issuers'];
  if (
    Object.keys(value).sort().join(',') !== registryKeys.sort().join(',') ||
    value.schemaVersion !== 1 ||
    value.registryId !== 'GBTSELF_THIRD_EYE_TRUST_REGISTRY' ||
    value.defaultDecision !== 'DENY' ||
    !Array.isArray(value.issuers)
  ) return false;
  const issuerKeys = ['issuer', 'keyId', 'purpose', 'algorithm', 'publicKeyPem', 'enabled', 'allowedRuntimeIds', 'allowedCommands', 'allowedCapabilityIds'];
  const identities = new Set();
  const publicKeyFingerprints = new Set();
  for (const issuer of value.issuers) {
    if (!issuer || typeof issuer !== 'object' || Array.isArray(issuer) ||
      Object.keys(issuer).sort().join(',') !== [...issuerKeys].sort().join(',') ||
      typeof issuer.issuer !== 'string' || !issuer.issuer.trim() ||
      typeof issuer.keyId !== 'string' || !issuer.keyId.trim() ||
      !['EXECUTION_AUTHORITY', 'INSTITUTIONAL_ADMISSION'].includes(issuer.purpose) ||
      issuer.algorithm !== 'Ed25519' ||
      typeof issuer.publicKeyPem !== 'string' || !issuer.publicKeyPem.includes('-----BEGIN PUBLIC KEY-----') ||
      typeof issuer.enabled !== 'boolean' ||
      !Array.isArray(issuer.allowedRuntimeIds) || issuer.allowedRuntimeIds.some(item => typeof item !== 'string' || !item) ||
      !Array.isArray(issuer.allowedCommands) || issuer.allowedCommands.some(item => typeof item !== 'string' || !item) ||
      !Array.isArray(issuer.allowedCapabilityIds) || issuer.allowedCapabilityIds.some(item => typeof item !== 'string' || !item)) return false;
    const identity = JSON.stringify([issuer.issuer, issuer.keyId, issuer.purpose]);
    if (identities.has(identity)) return false;
    identities.add(identity);
    try {
      const key = crypto.createPublicKey(issuer.publicKeyPem);
      if (key.asymmetricKeyType !== 'ed25519') return false;
      const fingerprint = sha256(key.export({ type: 'spki', format: 'der' }));
      if (publicKeyFingerprints.has(fingerprint)) return false;
      publicKeyFingerprints.add(fingerprint);
    } catch {
      return false;
    }
  }
  return true;
}

function issuerPublicKeySha256(registry, purpose, issuerName, keyId) {
  const match = registry?.issuers?.find(entry =>
    entry?.purpose === purpose && entry?.issuer === issuerName && entry?.keyId === keyId && entry?.enabled === true
  );
  if (!match?.publicKeyPem) return null;
  try {
    const publicKey = crypto.createPublicKey(match.publicKeyPem);
    return sha256(publicKey.export({ type: 'spki', format: 'der' }));
  } catch {
    return null;
  }
}

function verifySignedRecord({
  evidence,
  registry,
  purpose,
  expected,
  now,
  maxLifetimeSeconds,
  idField
}) {
  if (!evidence?.ok || !evidence.value) {
    return { ok: false, status: evidence?.status ?? 'NOT_FOUND', sha256: evidence?.sha256 ?? null, issuer: null };
  }
  if (!registry?.ok || !validTrustRegistry(registry.value)) {
    return { ok: false, status: registry?.status ?? 'TRUST_REGISTRY_INVALID', sha256: evidence.sha256, issuer: null };
  }
  const record = evidence.value;
  const requiredFields = [
    'recordType', 'schemaVersion', idField, 'issuer', 'keyId', 'commandId',
    'runtimeId', 'capabilityId', 'actionContractSha256', 'issuedAt', 'expiresAt',
    'decision', 'signature',
    ...(expected.recordType === 'GBTSELF_INSTITUTIONAL_ADMISSION'
      ? ['manifestSha256', 'environment', 'effectAuthority']
      : [])
  ];
  if (
    Object.keys(record).sort().join(',') !== [...requiredFields].sort().join(',') ||
    requiredFields.some(key => !Object.hasOwn(record, key)) ||
    record.recordType !== expected.recordType ||
    record.schemaVersion !== 1 ||
    !HEX.test(record[idField] ?? '') ||
    record.commandId !== expected.commandId ||
    record.runtimeId !== expected.runtimeId ||
    record.capabilityId !== expected.capabilityId ||
    record.actionContractSha256 !== expected.actionContractSha256 ||
    record.decision !== expected.decision ||
    !SHA256.test(record.actionContractSha256 ?? '') ||
    typeof record.issuer !== 'string' ||
    typeof record.keyId !== 'string' ||
    typeof record.signature !== 'string' ||
    !BASE64URL.test(record.signature) ||
    !validDateWindow(record, now, maxLifetimeSeconds)
  ) {
    return { ok: false, status: 'RECEIPT_INVALID_OR_OUT_OF_SCOPE', sha256: evidence.sha256, issuer: null };
  }

  const candidateIssuers = registry.value.issuers.filter(entry =>
    entry && entry.enabled === true &&
    entry.algorithm === 'Ed25519' &&
    entry.purpose === purpose &&
    entry.issuer === record.issuer &&
    entry.keyId === record.keyId &&
    Array.isArray(entry.allowedRuntimeIds) && entry.allowedRuntimeIds.includes(expected.runtimeId) &&
    Array.isArray(entry.allowedCommands) && entry.allowedCommands.includes(expected.commandId) &&
    Array.isArray(entry.allowedCapabilityIds) && entry.allowedCapabilityIds.includes(expected.capabilityId) &&
    typeof entry.publicKeyPem === 'string' &&
    entry.publicKeyPem.includes('-----BEGIN PUBLIC KEY-----')
  );
  if (candidateIssuers.length !== 1) {
    return { ok: false, status: candidateIssuers.length > 1 ? 'TRUST_REGISTRY_AMBIGUOUS' : 'TRUSTED_ISSUER_NOT_FOUND', sha256: evidence.sha256, issuer: null };
  }

  try {
    const key = crypto.createPublicKey(candidateIssuers[0].publicKeyPem);
    const signature = Buffer.from(record.signature, 'base64url');
    if (
      key.asymmetricKeyType !== 'ed25519' ||
      signature.byteLength !== 64 ||
      signature.toString('base64url') !== record.signature
    ) {
      return { ok: false, status: 'SIGNATURE_FORMAT_INVALID', sha256: evidence.sha256, issuer: null };
    }
    const unsigned = { ...record };
    delete unsigned.signature;
    const valid = crypto.verify(null, Buffer.from(canonicalJson(unsigned)), key, signature);
    return valid
      ? { ok: true, status: 'SIGNATURE_VERIFIED', sha256: evidence.sha256, issuer: record.issuer, keyId: record.keyId, id: record[idField] }
      : { ok: false, status: 'SIGNATURE_INVALID', sha256: evidence.sha256, issuer: null };
  } catch {
    return { ok: false, status: 'SIGNATURE_VERIFICATION_FAILED', sha256: evidence.sha256, issuer: null };
  }
}

/**
 * Third Eye / REVERSELF: read-only evaluator for the exact authority, capability,
 * target-contract and institutional-admission preimages. This function never
 * sends network requests, generates trust keys, changes standing, or dispatches.
 */
export async function evaluateReverSelf({
  authority,
  authorityRecontacted,
  institutionManifest,
  institutionRecontacted,
  institutionManifestSha256,
  agent,
  now = new Date(),
  home = os.homedir(),
  trustRegistrySha256Pin = process.env.GBTSELF_TRUST_REGISTRY_SHA256
}) {
  const configEvidence = await readJsonEvidence(CONFIG_PATH);
  const config = configEvidence.value;
  if (
    !configEvidence.ok ||
    config?.schemaVersion !== 1 ||
    config?.configId !== 'GBTSELF_THIRD_EYE_REVERSELF_001' ||
    config?.defaultDecision !== 'DENY' ||
    config?.runtimeId !== 'GBTSELF_ACTION_BRIDGE' ||
    config?.commandId !== 'REALIZE_ACTIONGPT' ||
    config?.requiredCapabilityId !== 'REALIZE_ACTIONGPT_EXECUTION'
  ) {
    return {
      status: 'CONFIGURATION_UNRESOLVED',
      configStatus: configEvidence.status,
      configSha256: configEvidence.sha256,
      executionEligible: false,
      gates: {
        actionContractEstablished: false,
        executionAuthorityEstablished: false,
        callableExecutionAgentAvailable: false,
        institutionalStandingEstablished: false
      },
      reasons: ['thirdEyeConfigurationUnavailableOrInvalid']
    };
  }

  const resolveConfiguredPath = key => path.resolve(home, config.paths[key]);
  const paths = {
    actionContract: resolveConfiguredPath('actionContract'),
    actionRequestSchema: resolveConfiguredPath('actionRequestSchema'),
    actionResponseContract: resolveConfiguredPath('actionResponseContract'),
    executionAuthorization: resolveConfiguredPath('executionAuthorization'),
    institutionalAdmission: resolveConfiguredPath('institutionalAdmission'),
    trustedIssuers: resolveConfiguredPath('trustedIssuers')
  };
  const [contractEvidence, requestSchemaEvidence, responseContractEvidence, grantEvidence, admissionEvidence, trustEvidence] = await Promise.all([
    readJsonEvidence(paths.actionContract, { rejectWritableByOthers: true }),
    readJsonEvidence(paths.actionRequestSchema, { rejectWritableByOthers: true }),
    readJsonEvidence(paths.actionResponseContract, { rejectWritableByOthers: true }),
    readJsonEvidence(paths.executionAuthorization, { rejectWritableByOthers: true }),
    readJsonEvidence(paths.institutionalAdmission, { rejectWritableByOthers: true }),
    readJsonEvidence(paths.trustedIssuers, { rejectWritableByOthers: true })
  ]);

  let buildSha256 = null;
  try { buildSha256 = await currentBridgeBuildSha256(); } catch {}
  const contract = validateActionContract(contractEvidence.value, {
    rawSha256: contractEvidence.sha256,
    buildSha256,
    config,
    requestSchemaEvidence,
    responseContractEvidence
  });
  if (!contractEvidence.ok) {
    contract.ok = false;
    contract.status = contractEvidence.status;
  }

  const expected = {
    commandId: config.commandId,
    runtimeId: config.runtimeId,
    capabilityId: config.requiredCapabilityId,
    actionContractSha256: contract.ok ? contract.sha256 : null
  };
  const registryPinned = trustEvidence.ok &&
    SHA256.test(trustRegistrySha256Pin ?? '') &&
    trustEvidence.sha256 === trustRegistrySha256Pin;
  const trustRegistryStructurallyValid = registryPinned && validTrustRegistry(trustEvidence.value);
  const trustRegistry = trustRegistryStructurallyValid
    ? trustEvidence
    : {
        ok: false,
        status: !trustEvidence.ok
          ? trustEvidence.status
          : !registryPinned
            ? 'TRUST_REGISTRY_UNPINNED'
            : 'TRUST_REGISTRY_INVALID',
        sha256: trustEvidence.sha256,
        value: null
      };

  const authorityReceipt = contract.ok
    ? verifySignedRecord({
        evidence: grantEvidence,
        registry: trustRegistry,
        purpose: 'EXECUTION_AUTHORITY',
        expected: { ...expected, recordType: config.authorityReceiptContract.recordType, decision: config.authorityReceiptContract.decision },
        now,
        maxLifetimeSeconds: config.maxExecutionAuthorizationLifetimeSeconds,
        idField: 'receiptId'
      })
    : { ok: false, status: 'ACTION_CONTRACT_NOT_ESTABLISHED', sha256: grantEvidence.sha256, issuer: null };

  const institutionalReceipt = contract.ok && institutionRecontacted && institutionManifestSha256
    ? verifySignedRecord({
        evidence: admissionEvidence,
        registry: trustRegistry,
        purpose: 'INSTITUTIONAL_ADMISSION',
        expected: { ...expected, recordType: config.institutionalReceiptContract.recordType, decision: config.institutionalReceiptContract.decision },
        now,
        maxLifetimeSeconds: config.maxInstitutionalAdmissionLifetimeSeconds,
        idField: 'admissionId'
      })
    : { ok: false, status: !contract.ok ? 'ACTION_CONTRACT_NOT_ESTABLISHED' : 'INSTITUTION_MANIFEST_NOT_RECONTACTED', sha256: admissionEvidence.sha256, issuer: null };

  const baseInstitutionalStandingEstablished = Boolean(
    institutionRecontacted === true &&
    institutionManifest?.manifest_id === 'OURSELF-ECOSYSTEM-MANIFEST-001' &&
    institutionManifest?.identity?.name === 'OURSELFECOSYSTEM' &&
    Object.entries(config.requiredManifestStanding).every(([key, value]) =>
      institutionManifest?.standing?.[key] === value)
  );
  let admissionScopeValid = false;
  let institutionIssuerKeyIndependent = false;
  if (institutionalReceipt.ok && trustRegistryStructurallyValid) {
    const receipt = admissionEvidence.value;
    const institutionKeySha256 = issuerPublicKeySha256(trustRegistry.value, 'INSTITUTIONAL_ADMISSION', institutionalReceipt.issuer, institutionalReceipt.keyId);
    const executionAuthorityIssuers = trustRegistry.value.issuers.filter(entry =>
      entry.enabled === true &&
      entry.purpose === 'EXECUTION_AUTHORITY' &&
      entry.allowedRuntimeIds.includes(config.runtimeId) &&
      entry.allowedCommands.includes(config.commandId) &&
      entry.allowedCapabilityIds.includes(config.requiredCapabilityId)
    );
    const executionAuthorityKeyDigests = executionAuthorityIssuers.map(entry => {
      const key = crypto.createPublicKey(entry.publicKeyPem);
      return sha256(key.export({ type: 'spki', format: 'der' }));
    });
    institutionIssuerKeyIndependent = Boolean(
      institutionKeySha256 &&
      executionAuthorityIssuers.length > 0 &&
      executionAuthorityKeyDigests.every(digest => digest !== institutionKeySha256) &&
      executionAuthorityIssuers.every(entry => entry.issuer !== institutionalReceipt.issuer)
    );
    admissionScopeValid =
      baseInstitutionalStandingEstablished &&
      institutionIssuerKeyIndependent &&
      receipt.environment === 'GBTSELF_ACTION_BRIDGE' &&
      receipt.effectAuthority === config.institutionalReceiptContract.effectAuthority &&
      receipt.manifestSha256 === institutionManifestSha256 &&
      institutionManifest?.manifest_id === 'OURSELF-ECOSYSTEM-MANIFEST-001' &&
      institutionManifest?.identity?.name === 'OURSELFECOSYSTEM';
  }
  const institutionalStandingEstablished = institutionalReceipt.ok && admissionScopeValid;

  const capabilityExposed = agent?.serviceReachable === true &&
    agent?.serviceStatus === 'READY' &&
    agent?.requestedCapabilityExposed === true;
  const capabilityExecutable = capabilityExposed &&
    agent?.capabilityReadiness === 'EXECUTABLE' &&
    contract.ok &&
    agent?.capabilityContractSha256 === contract.sha256;
  const executionAuthorityEstablished = authorityRecontacted === true &&
    authority?.protocol === 'OURSELFD_AUTHORITY' &&
    authority?.delegated_membrane?.name === 'ourselfd' &&
    authority?.execution?.default === 'DENY' &&
    authority?.execution?.remote === true &&
    authority?.admission?.required === true &&
    authority?.admission?.receipt_required === true &&
    authorityReceipt.ok &&
    contract.ok;
  const gates = {
    actionContractEstablished: contract.ok,
    executionAuthorityEstablished,
    callableExecutionAgentAvailable: capabilityExecutable,
    institutionalStandingEstablished
  };
  const executionEligible = Object.values(gates).every(Boolean);
  const reasons = [];
  if (!contract.ok) reasons.push('actionExecutionContractUnresolved');
  if (!trustEvidence.ok) reasons.push('trustedIssuerRegistryMissingOrInvalid');
  else if (!registryPinned) reasons.push('trustedIssuerRegistryNotIndependentlyPinned');
  else if (!trustRegistryStructurallyValid) reasons.push('trustedIssuerRegistryInvalid');
  else if (trustRegistry.value.issuers.length === 0) reasons.push('trustedIssuerRegistryHasNoIssuers');
  if (!executionAuthorityEstablished) reasons.push('executionAuthorityNotEstablishedForThisRuntime');
  if (authorityRecontacted && authority?.execution?.remote !== true) reasons.push('remoteExecutionNotGrantedByCurrentAuthority');
  if (!capabilityExecutable) reasons.push(
    capabilityExposed ? 'executionAgentCapabilityNotExecutionReady' : 'callableOURSELFExecutionAgentNotExposedForRequestedCapability'
  );
  if (!baseInstitutionalStandingEstablished) reasons.push('institutionalManifestStandingNotEstablished');
  if (!institutionalReceipt.ok) reasons.push('institutionalAdmissionReceiptNotVerified');
  if (!institutionalStandingEstablished) reasons.push('institutionalStandingUnresolved');

  return {
    status: executionEligible ? 'PREFLIGHT_GATES_SATISFIED_NO_DISPATCH' : 'BLOCKED_BY_MISSING_RUNTIME_PREIMAGE',
    configStatus: 'CONFIGURED',
    configSha256: configEvidence.sha256,
    runtimeBuildSha256: buildSha256,
    actionContract: contract,
    trustedIssuerRegistry: {
      status: trustRegistry.status,
      rawEvidenceStatus: trustEvidence.status,
      sha256: trustEvidence.sha256,
      independentlyPinned: registryPinned,
      enabledIssuerCount: trustRegistryStructurallyValid
        ? trustRegistry.value.issuers.filter(entry => entry?.enabled === true).length
        : 0
    },
    executionAuthorization: {
      status: authorityReceipt.status,
      receiptObserved: grantEvidence.ok,
      receiptSha256: authorityReceipt.sha256,
      issuer: authorityReceipt.issuer,
      established: executionAuthorityEstablished
    },
    executionAgent: {
      serviceReady: agent?.serviceReachable === true && agent?.serviceStatus === 'READY',
      requiredCapability: config.requiredCapabilityId,
      capabilityExposed,
      capabilityReadiness: agent?.capabilityReadiness ?? 'UNRESOLVED',
      capabilityContractSha256Matches: Boolean(contract.ok && agent?.capabilityContractSha256 === contract.sha256),
      established: capabilityExecutable
    },
    institutionalAdmission: {
      baseInstitutionalStandingEstablished,
      status: institutionalReceipt.status,
      receiptObserved: admissionEvidence.ok,
      receiptSha256: institutionalReceipt.sha256,
      issuer: institutionalReceipt.issuer,
      issuerIndependentOfExecutionAuthority: institutionIssuerKeyIndependent,
      manifestRecontacted: institutionRecontacted === true,
      manifestSha256Bound: Boolean(institutionalReceipt.ok && admissionEvidence.value?.manifestSha256 === institutionManifestSha256),
      effectAuthority: institutionalReceipt.ok ? (admissionEvidence.value?.effectAuthority ?? 'UNRESOLVED') : 'UNRESOLVED',
      established: institutionalStandingEstablished
    },
    gates,
    executionEligible,
    dispatchBoundary: 'PREFLIGHT_ONLY_NO_DISPATCH',
    externalEffect: false,
    reasons
  };
}
