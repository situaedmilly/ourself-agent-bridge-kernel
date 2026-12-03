import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const stable = (value) => {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
};
const deny = (code, checks) => ({ decision: "DENY", code, checks, evaluated_at: new Date().toISOString() });

export class MetamoatPolicyEngine {
  constructor({ registry, verifyIdentityBinding, verifyAuthorityDecision, resolvePolicy, consumeNonce, clock = () => Date.now(), maxClockSkewMs = 30_000 } = {}) {
    if (!registry) throw new Error("REGISTRY_REQUIRED");
    this.registry = registry;
    this.verifyIdentityBinding = verifyIdentityBinding || (async () => false);
    this.verifyAuthorityDecision = verifyAuthorityDecision || (async () => false);
    this.resolvePolicy = resolvePolicy || (async () => null);
    this.consumeNonce = consumeNonce || (async () => false);
    this.clock = clock;
    this.maxClockSkewMs = maxClockSkewMs;
  }

  async evaluate(request) {
    const checks = [];
    const pass = (name) => checks.push({ moat: name, result: "PASS" });
    const fail = (name, code) => checks.push({ moat: name, result: "DENY", code });
    if (!request || typeof request !== "object") return deny("REQUEST_INVALID", checks);
    if (!request.target || typeof request.target.ref !== "string" || !request.target.ref) {
      fail("TARGET", "TARGET_REFERENCE_REQUIRED");
      return deny("TARGET_REFERENCE_REQUIRED", checks);
    }

    const required = ["request_id","client_id","principal_id","runtime_id","host_id","session_id","capability_id","operation_id","target","nonce","issued_at","expires_at","authority_decision","actuator_id"];
    for (const key of required) {
      if (request[key] === undefined || request[key] === null || request[key] === "") {
        fail("IDENTITY", `FIELD_REQUIRED:${key}`);
        return deny("REQUEST_INCOMPLETE", checks);
      }
    }

    const cap = this.registry.get(request.capability_id);
    if (!cap) { fail("CAPABILITY", "CAPABILITY_NOT_REGISTERED"); return deny("CAPABILITY_NOT_REGISTERED", checks); }
    if (!cap.operations.includes(request.operation_id)) { fail("CAPABILITY", "OPERATION_NOT_REGISTERED"); return deny("OPERATION_NOT_REGISTERED", checks); }
    pass("CAPABILITY");

    const identity = request.identity_binding;
    let identityValid = false;
    try { identityValid = await this.verifyIdentityBinding(identity, request); }
    catch { identityValid = false; }
    if (!identityValid || !identity || identity.client_id !== request.client_id ||
        identity.principal_id !== request.principal_id || identity.runtime_id !== request.runtime_id ||
        identity.host_id !== request.host_id || identity.session_id !== request.session_id ||
        identity.actuator_id !== request.actuator_id) {
      fail("IDENTITY", "IDENTITY_BINDING_INVALID");
      return deny("IDENTITY_BINDING_INVALID", checks);
    }
    pass("IDENTITY");

    let authorityValid = false;
    try { authorityValid = await this.verifyAuthorityDecision(request.authority_decision, request); }
    catch { authorityValid = false; }
    if (!authorityValid) { fail("AUTHORITY", "OSOS_DECISION_UNVERIFIED"); return deny("OSOS_DECISION_UNVERIFIED", checks); }
    pass("AUTHORITY_SIGNATURE");

    const decision = request.authority_decision;
    if (decision.decision !== "ADMIT" || decision.client_id !== request.client_id ||
        decision.principal_id !== request.principal_id || decision.capability_id !== request.capability_id ||
        decision.operation_id !== request.operation_id || decision.target_ref !== request.target.ref ||
        decision.target_digest !== sha256(stable(request.target)) ||
        decision.parameters_digest !== request.parameters_digest ||
        decision.runtime_id !== request.runtime_id || decision.host_id !== request.host_id ||
        decision.audience !== request.runtime_id || decision.request_id !== request.request_id ||
        typeof decision.jti !== "string" || !decision.jti) {
      fail("AUTHORITY", "OSOS_DECISION_SCOPE_MISMATCH");
      return deny("OSOS_DECISION_SCOPE_MISMATCH", checks);
    }
    pass("AUTHORITY_SCOPE");

    const now = this.clock();
    const decisionIssued = Date.parse(decision.issued_at);
    const decisionNotBefore = decision.not_before ? Date.parse(decision.not_before) : decisionIssued;
    const decisionExpires = Date.parse(decision.expires_at);
    if (!Number.isFinite(decisionIssued) || !Number.isFinite(decisionNotBefore) || !Number.isFinite(decisionExpires) ||
        decisionIssued > now + this.maxClockSkewMs || decisionNotBefore > now + this.maxClockSkewMs ||
        decisionExpires <= now || decisionExpires <= decisionIssued || decisionExpires - decisionIssued > 5 * 60_000) {
      fail("AUTHORITY", "OSOS_DECISION_TIME_INVALID");
      return deny("OSOS_DECISION_TIME_INVALID", checks);
    }
    pass("AUTHORITY_TIME");

    let policy;
    try {
      policy = await this.resolvePolicy({
        client_id: request.client_id,
        principal_id: request.principal_id,
        capability_id: request.capability_id,
        operation_id: request.operation_id,
        target: request.target
      });
    } catch {
      policy = null;
    }
    if (!policy || policy.enabled !== true) { fail("SCOPE", "POLICY_NOT_ENABLED"); return deny("POLICY_NOT_ENABLED", checks); }
    const modeRank = { DISABLED: 0, LOCAL_ONLY: 1, REMOTE_WITH_ADMISSION: 2 };
    const configuredMode = cap.runtime.mode;
    const policyMode = policy.execution_mode || configuredMode;
    if (!(policyMode in modeRank) || !(configuredMode in modeRank) ||
        modeRank[policyMode] > modeRank[configuredMode]) {
      fail("CAPABILITY", "POLICY_MODE_EXCEEDS_REGISTRY_CEILING");
      return deny("POLICY_MODE_EXCEEDS_REGISTRY_CEILING", checks);
    }
    if (configuredMode === "DISABLED" || policyMode === "DISABLED") {
      fail("CAPABILITY", "CAPABILITY_DISABLED");
      return deny("CAPABILITY_DISABLED", checks);
    }
    if (!cap.runtime.available) { fail("CAPABILITY", "ACTUATOR_UNAVAILABLE"); return deny("ACTUATOR_UNAVAILABLE", checks); }
    const mode = policyMode;
    pass("CAPABILITY_STATE");

    const issued = Date.parse(request.issued_at);
    const expires = Date.parse(request.expires_at);
    if (!Number.isFinite(issued) || !Number.isFinite(expires) || issued > now + this.maxClockSkewMs ||
        expires <= now || expires <= issued || expires - issued > 5 * 60_000) {
      fail("TEMPORAL", "AUTHORIZATION_WINDOW_INVALID");
      return deny("AUTHORIZATION_WINDOW_INVALID", checks);
    }
    pass("TEMPORAL_WINDOW");

    const scope = policy.scope;
    if (!scope || typeof scope !== "object") { fail("SCOPE", "SCOPE_REQUIRED"); return deny("SCOPE_REQUIRED", checks); }
    if (cap.family === "repository" || cap.family === "file" || cap.family === "filesystem") {
      if (typeof request.target.path !== "string" || !Array.isArray(scope.allowed_roots) || scope.allowed_roots.length === 0) {
        fail("TARGET", "PATH_SCOPE_REQUIRED"); return deny("PATH_SCOPE_REQUIRED", checks);
      }
      const target = path.resolve(request.target.path);
      let realTarget;
      try {
        realTarget = await fs.realpath(target);
      } catch {
        try {
          realTarget = path.join(await fs.realpath(path.dirname(target)), path.basename(target));
        } catch {
          fail("TARGET", "TARGET_PARENT_UNRESOLVED");
          return deny("TARGET_PARENT_UNRESOLVED", checks);
        }
      }
      const roots = [];
      try {
        for (const root of scope.allowed_roots) roots.push(await fs.realpath(path.resolve(root)));
      } catch {
        fail("SCOPE", "AUTHORIZED_ROOT_UNRESOLVED");
        return deny("AUTHORIZED_ROOT_UNRESOLVED", checks);
      }
      const within = roots.some((root) => {
        const relative = path.relative(root, realTarget);
        return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
      });
      if (!within) { fail("SCOPE", "TARGET_OUTSIDE_AUTHORIZED_ROOT"); return deny("TARGET_OUTSIDE_AUTHORIZED_ROOT", checks); }
      if (realTarget !== target && scope.allow_symlinks !== true) {
        fail("SCOPE", "SYMLINK_TRAVERSAL_DENIED"); return deny("SYMLINK_TRAVERSAL_DENIED", checks);
      }
      pass("TARGET_SCOPE");
    } else if (cap.family === "shell" || cap.family === "process") {
      if (!scope.executable_allowlist?.includes(request.target.executable) ||
          !Array.isArray(request.parameters?.argv) ||
          request.parameters.argv.some((arg) => typeof arg !== "string")) {
        fail("SCOPE", "EXECUTABLE_OR_ARGV_NOT_ALLOWED"); return deny("EXECUTABLE_OR_ARGV_NOT_ALLOWED", checks);
      }
      if (request.parameters.shell === true) { fail("SCOPE", "SHELL_INTERPOLATION_DENIED"); return deny("SHELL_INTERPOLATION_DENIED", checks); }
      pass("EXECUTION_SCOPE");
    } else if (cap.family === "network") {
      if (!scope.allowed_destinations?.includes(request.target.destination) ||
          !scope.allowed_protocols?.includes(request.target.protocol)) {
        fail("SCOPE", "NETWORK_DESTINATION_NOT_ALLOWED"); return deny("NETWORK_DESTINATION_NOT_ALLOWED", checks);
      }
      pass("NETWORK_SCOPE");
    } else if (cap.family === "service") {
      if (!scope.allowed_services?.includes(request.target.service_id)) {
        fail("SCOPE", "SERVICE_NOT_ALLOWED"); return deny("SERVICE_NOT_ALLOWED", checks);
      }
      pass("SERVICE_SCOPE");
    }

    if (mode === "LOCAL_ONLY" && request.execution_context?.local !== true) {
      fail("TARGET", "LOCAL_ONLY_CAPABILITY"); return deny("LOCAL_ONLY_CAPABILITY", checks);
    }

    if (!policy.effect?.observer_id || policy.effect.independent !== true || !policy.effect.receipt_sink_id) {
      fail("EFFECT", "INDEPENDENT_OBSERVER_OR_RECEIPT_SINK_REQUIRED");
      return deny("INDEPENDENT_OBSERVER_OR_RECEIPT_SINK_REQUIRED", checks);
    }
    if (policy.effect.observer_id === request.actuator_id) {
      fail("EFFECT", "ACTUATOR_CANNOT_SELF_VERIFY");
      return deny("ACTUATOR_CANNOT_SELF_VERIFY", checks);
    }
    pass("EFFECT");

    if (["mutating", "destructive", "external"].includes(cap.mutability) &&
        (!policy.recovery?.plan_ref || policy.recovery.verified !== true)) {
      fail("RECOVERY", "VERIFIED_RECOVERY_PLAN_REQUIRED");
      return deny("VERIFIED_RECOVERY_PLAN_REQUIRED", checks);
    }
    pass("RECOVERY");

    if (request.parameters_digest !== sha256(stable(request.parameters || {}))) {
      fail("CAPABILITY", "PARAMETERS_DIGEST_MISMATCH");
      return deny("PARAMETERS_DIGEST_MISMATCH", checks);
    }
    pass("PARAMETERS_BOUND");

    let nonceAccepted = false;
    try {
      nonceAccepted = await this.consumeNonce({
        nonce: request.nonce,
        decision_jti: decision.jti,
        request_id: request.request_id,
        expires_at: request.expires_at
      });
    } catch {
      nonceAccepted = false;
    }
    if (nonceAccepted !== true) {
      fail("TEMPORAL", "NONCE_REPLAY_OR_LEDGER_UNAVAILABLE");
      return deny("NONCE_REPLAY_OR_LEDGER_UNAVAILABLE", checks);
    }
    pass("NONCE_CONSUMED");

    const authorization_digest = sha256(stable({
      request_id: request.request_id,
      client_id: request.client_id,
      principal_id: request.principal_id,
      capability_id: request.capability_id,
      operation_id: request.operation_id,
      target: request.target,
      parameters_digest: request.parameters_digest,
      authority_decision_id: decision.decision_id,
      decision_jti: decision.jti,
      nonce: request.nonce
    }));
    return {
      decision: "ADMIT",
      code: "POLICY_CHECKS_PASSED",
      capability_id: request.capability_id,
      operation_id: request.operation_id,
      authorization_digest,
      checks,
      evaluated_at: new Date(now).toISOString(),
      note: "Admission decision only. No dispatch, actuation, effect verification, or receipt is implied."
    };
  }
}
