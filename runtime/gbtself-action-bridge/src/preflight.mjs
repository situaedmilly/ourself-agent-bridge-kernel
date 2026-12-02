import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { evaluateReverSelf } from './reverself.mjs';

const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function readJsonEvidence(filePath) {
  try {
    const stat = await fs.lstat(filePath);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      return { ok: false, status: 'UNSAFE_FILE_TYPE', sha256: null, value: null };
    }
    const bytes = await fs.readFile(filePath);
    return {
      ok: true,
      status: 'RECONTACTED',
      sha256: sha256(bytes),
      value: JSON.parse(bytes.toString('utf8'))
    };
  } catch (error) {
    return {
      ok: false,
      status: error instanceof SyntaxError ? 'INVALID_JSON' : (error.code === 'ENOENT' ? 'NOT_FOUND' : 'READ_FAILED'),
      sha256: null,
      value: null
    };
  }
}


async function resolveAgentHealthTarget({ agentHealthUrl, agentRuntimeFile }) {
  if (agentRuntimeFile) {
    try {
      const stat = await fs.lstat(agentRuntimeFile);
      if (!stat.isFile() || stat.isSymbolicLink() || (stat.mode & 0o077) !== 0) {
        return { ok: false, status: 'UNSAFE_RUNTIME_FILE', url: null, runtime: null, sha256: null };
      }
      const bytes = await fs.readFile(agentRuntimeFile);
      const runtime = JSON.parse(bytes.toString('utf8'));
      const valid = runtime?.status === 'READY' && runtime?.host === '127.0.0.1' &&
        Number.isInteger(runtime?.port) && runtime.port > 0 && runtime.port <= 65535 &&
        Number.isInteger(runtime?.pid) && runtime.pid > 0 &&
        typeof runtime?.instance_id === 'string' && runtime.instance_id.length > 0 &&
        typeof runtime?.boot_id === 'string' && runtime.boot_id.length > 0;
      if (!valid) return { ok: false, status: 'RUNTIME_CONTRACT_INVALID', url: null, runtime: null, sha256: sha256(bytes) };
      return { ok: true, status: 'READY', url: `http://${runtime.host}:${runtime.port}/health`, runtime, sha256: sha256(bytes) };
    } catch (error) {
      return { ok: false, status: error.code === 'ENOENT' ? 'RUNTIME_FILE_NOT_FOUND' : 'RUNTIME_FILE_INVALID', url: null, runtime: null, sha256: null };
    }
  }
  return { ok: true, status: 'STATIC_ENDPOINT_CONFIGURED', url: agentHealthUrl || 'http://127.0.0.1:49307/health', runtime: null, sha256: null };
}

/**
 * Read-only observation of the evidence required to decide whether GBTSELF
 * execution could become admissible. This module cannot execute the action.
 * Inject dependencies in tests; production performs only local file reads and
 * a bounded GET /health against the existing local OURSELFD service.
 */
export async function observePreflightDependencies({
  authorityPath,
  institutionPath,
  actionWitnessPath,
  agentHealthUrl = null,
  agentRuntimeFile = null,
  fetchImpl = globalThis.fetch,
  now = () => new Date()
}) {
  const [authorityEvidence, institutionEvidence, witnessEvidence] = await Promise.all([
    readJsonEvidence(authorityPath),
    readJsonEvidence(institutionPath),
    readJsonEvidence(actionWitnessPath)
  ]);

  const authority = authorityEvidence.value;
  const authorityRecontacted = authorityEvidence.ok &&
    authority?.protocol === 'OURSELFD_AUTHORITY' &&
    authority?.delegated_membrane?.name === 'ourselfd';
  let authorityEstablished = false; // Promoted only by the independent signed-receipt verifier below.

  const manifest = institutionEvidence.value;
  const institutionalRecontacted = institutionEvidence.ok &&
    manifest?.manifest_id === 'OURSELF-ECOSYSTEM-MANIFEST-001' &&
    manifest?.identity?.name === 'OURSELFECOSYSTEM';
  let institutionalEstablished = false; // Manifest text alone is not institutional admission.

  const witness = witnessEvidence.value;
  const gpt = witness?.gpt;
  const gptConfigurationObserved = witnessEvidence.ok &&
    witness?.receiptType === 'GBTSELF_ACTIONGPT_PAIRING_WITNESS' &&
    gpt?.savedState === 'LIVE_ONLY_ME' &&
    gpt?.authenticationUi === 'API_KEY_BEARER' &&
    gpt?.bearerCredentialSet === true &&
    gpt?.schemaParserErrors === 0 &&
    gpt?.schemaServerUrl === 'https://gbtself.getmomentum.cloud';

  const healthTarget = await resolveAgentHealthTarget({ agentHealthUrl, agentRuntimeFile });
  let agent = {
    recontacted: false,
    serviceReachable: false,
    httpStatus: null,
    serviceStatus: 'UNRESOLVED',
    capabilityIds: [],
    requiredCapability: 'REALIZE_ACTIONGPT_EXECUTION',
    requestedCapabilityExposed: false,
    capabilityReadiness: 'UNRESOLVED',
    capabilityContractSha256: null,
    runtimeFileStatus: healthTarget.status,
    runtimeFileSha256: healthTarget.sha256,
    runtimeEndpoint: healthTarget.url,
    runtimeIdentityVerified: null,
    standing: 'UNRESOLVED'
  };
  if (!healthTarget.ok) {
    agent = { ...agent, recontacted: true, standing: 'RUNTIME_STATE_UNAVAILABLE' };
  } else try {
    const response = await fetchImpl(healthTarget.url, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(1500)
    });
    let body = null;
    try { body = await response.json(); } catch {}
    const capabilities = Array.isArray(body?.result?.capabilities)
      ? body.result.capabilities
      : (Array.isArray(body?.capabilities) ? body.capabilities : []);
    const serviceStatus = body?.result?.service_status ?? body?.status ?? 'UNRESOLVED';
    const runtime = healthTarget.runtime;
    const runtimeIdentityChecks = runtime ? {
      pid: body?.result?.pid === runtime.pid,
      port: body?.result?.port === runtime.port,
      host: body?.result?.host === runtime.host,
      instance_id: (body?.instance_id ?? body?.result?.instance_id) === runtime.instance_id,
      boot_id: body?.result?.boot_id === runtime.boot_id
    } : null;
    const runtimeIdentityVerified = runtime ? Object.values(runtimeIdentityChecks).every(Boolean) : null;
    const serviceIdentityAllowed = !runtime || runtimeIdentityVerified === true;
    agent = {
      recontacted: true,
      serviceReachable: response.ok && serviceIdentityAllowed,
      httpStatus: response.status,
      serviceStatus,
      capabilityIds: capabilities.filter(value => typeof value === 'string').slice(0, 32),
      requiredCapability: 'REALIZE_ACTIONGPT_EXECUTION',
      requestedCapabilityExposed: capabilities.includes('REALIZE_ACTIONGPT_EXECUTION'),
      capabilityReadiness: body?.result?.capability_readiness?.REALIZE_ACTIONGPT_EXECUTION ?? 'UNRESOLVED',
      capabilityContractSha256: typeof body?.result?.capability_contract_sha256 === 'string' ? body.result.capability_contract_sha256 : null,
      runtimeFileStatus: healthTarget.status,
      runtimeFileSha256: healthTarget.sha256,
      runtimeEndpoint: healthTarget.url,
      runtimeIdentityChecks,
      runtimeIdentityVerified,
      standing: response.ok && serviceStatus === 'READY' && serviceIdentityAllowed ? 'SERVICE_READY_CAPABILITY_SCOPED' : (runtime && !runtimeIdentityVerified ? 'RUNTIME_IDENTITY_MISMATCH' : 'SERVICE_NOT_READY')
    };
  } catch {
    agent = { ...agent, recontacted: true, standing: 'HEALTH_PROBE_FAILED' };
  }

  const reverSelf = await evaluateReverSelf({
    authority,
    authorityRecontacted,
    institutionManifest: manifest,
    institutionRecontacted: institutionalRecontacted,
    institutionManifestSha256: institutionEvidence.sha256,
    agent,
    now: now()
  });
  authorityEstablished = reverSelf.gates.executionAuthorityEstablished;
  institutionalEstablished = reverSelf.gates.institutionalStandingEstablished;

  const reasons = [];
  if (!gptConfigurationObserved) reasons.push('savedCustomGptConfigurationNotRecontacted');
  // The bridge itself cannot identify the caller in this response. Caller
  // correlation is established externally by matching the returned receipt
  // to the actual Custom GPT transcript after the response is observed.
  reasons.push('customGptInvocationNotCorrelatedToOriginReceipt');
  if (!authorityRecontacted) reasons.push('executionAuthorityRecontactFailed');
  if (!agent.serviceReachable || agent.serviceStatus !== 'READY') {
    reasons.push('callableOURSELFExecutionAgentServiceUnavailable');
  }
  if (agent.runtimeFileStatus && !['READY', 'STATIC_ENDPOINT_CONFIGURED'].includes(agent.runtimeFileStatus)) {
    reasons.push('ourselfdRuntimeStateUnavailableOrInvalid');
  }
  if (agent.runtimeIdentityVerified === false) reasons.push('executionAgentRuntimeIdentityMismatch');
  if (!institutionalRecontacted) reasons.push('institutionalStandingRecontactFailed');
  reasons.push(...reverSelf.reasons);

  return {
    observedAt: now().toISOString(),
    executionPermitted: false,
    observations: {
      savedCustomGptConfiguration: {
        observed: gptConfigurationObserved,
        evidenceStatus: witnessEvidence.status,
        evidenceSha256: witnessEvidence.sha256,
        savedState: gptConfigurationObserved ? gpt.savedState : 'UNRESOLVED',
        authentication: gptConfigurationObserved ? gpt.authenticationUi : 'UNRESOLVED',
        schemaParserErrors: gptConfigurationObserved ? gpt.schemaParserErrors : null,
        serverUrl: gptConfigurationObserved ? gpt.schemaServerUrl : null
      },
      authority: {
        recontacted: authorityRecontacted,
        evidenceStatus: authorityEvidence.status,
        evidenceSha256: authorityEvidence.sha256,
        declarationStatus: authorityRecontacted ? (authority.status ?? 'UNRESOLVED') : 'UNRESOLVED',
        defaultDecision: authorityRecontacted ? (authority.execution?.default ?? 'UNRESOLVED') : 'UNRESOLVED',
        remoteExecutionAllowed: authorityRecontacted && authority.execution?.remote === true,
        runtimeBoundGrantEstablished: authorityEstablished
      },
      executionAgent: agent,
      thirdEyeReverSelf: reverSelf,
      institution: {
        recontacted: institutionalRecontacted,
        evidenceStatus: institutionEvidence.status,
        evidenceSha256: institutionEvidence.sha256,
        container: institutionalRecontacted ? (manifest.standing?.container ?? 'UNRESOLVED') : 'UNRESOLVED',
        institution: institutionalRecontacted ? (manifest.standing?.institution ?? 'UNRESOLVED') : 'UNRESOLVED',
        environment: institutionalRecontacted ? (manifest.standing?.environment ?? 'UNRESOLVED') : 'UNRESOLVED',
        launch: institutionalRecontacted ? (manifest.standing?.launch ?? 'UNRESOLVED') : 'UNRESOLVED',
        admission: institutionalRecontacted ? (manifest.standing?.admission ?? 'UNRESOLVED') : 'UNRESOLVED',
        effectAuthority: institutionalRecontacted ? (manifest.standing?.effect_authority ?? 'UNRESOLVED') : 'UNRESOLVED',
        establishedForGbtselfExecution: institutionalEstablished
      }
    },
    reasons: [...new Set(reasons)]
  };
}
