import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const DEFAULT_CONTRACT = new URL("../../contracts/ourselfd-capability-registry.v2.json", import.meta.url);
const LIFECYCLE = ["DECLARED","CONFIGURED","AVAILABLE","AUTHORIZED","ADMITTED","DISPATCHED","ACTUATED","EFFECT_VERIFIED","RECORDED"];
const canonical = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
};

export class CapabilityRegistry {
  constructor({ contract = null, overrides = {} } = {}) {
    this.contract = contract;
    this.overrides = structuredClone(overrides);
    this.definition = null;
  }

  async load() {
    const raw = this.contract
      ? await fs.readFile(path.resolve(this.contract), "utf8")
      : await fs.readFile(fileURLToPath(DEFAULT_CONTRACT), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed.schema_version !== "2.0.0" || !parsed.capabilities || !parsed.lifecycle) {
      throw new Error("CAPABILITY_REGISTRY_SCHEMA_INVALID");
    }
    for (const [id, capability] of Object.entries(parsed.capabilities)) {
      if (!Array.isArray(capability.operations) || capability.operations.length === 0) {
        throw new Error(`CAPABILITY_OPERATIONS_MISSING:${id}`);
      }
      const override = this.overrides[id] || {};
      const mode = override.mode || capability.default_mode;
      const modeRank = { DISABLED: 0, LOCAL_ONLY: 1, REMOTE_WITH_ADMISSION: 2 };
      if (!(mode in modeRank) || !(capability.default_mode in modeRank) ||
          modeRank[mode] > modeRank[capability.default_mode]) {
        throw new Error(`CAPABILITY_MODE_EXCEEDS_DEFAULT_CEILING:${id}`);
      }
      capability.runtime = {
        mode,
        state: "CONFIGURED",
        available: false,
        adapter_id: override.adapter_id || capability.adapter?.adapter_id || null
      };
    }
    this.definition = parsed;
    return this.snapshot();
  }

  snapshot() {
    if (!this.definition) throw new Error("CAPABILITY_REGISTRY_NOT_LOADED");
    return structuredClone(this.definition);
  }

  get(capabilityId) {
    if (!this.definition) throw new Error("CAPABILITY_REGISTRY_NOT_LOADED");
    const capability = this.definition.capabilities[capabilityId];
    return capability ? structuredClone(capability) : null;
  }

  setAvailability(capabilityId, available) {
    if (!this.definition) throw new Error("CAPABILITY_REGISTRY_NOT_LOADED");
    const capability = this.definition.capabilities[capabilityId];
    if (!capability) throw new Error("CAPABILITY_NOT_FOUND");
    if (available === true && capability.runtime.mode === "DISABLED") {
      throw new Error("DISABLED_CAPABILITY_CANNOT_BE_AVAILABLE");
    }
    capability.runtime.available = available === true;
    capability.runtime.state = available === true ? "AVAILABLE" : "CONFIGURED";
    return this.get(capabilityId);
  }

  list() {
    if (!this.definition) throw new Error("CAPABILITY_REGISTRY_NOT_LOADED");
    return Object.entries(this.definition.capabilities).map(([id, definition]) => ({
      id,
      family: definition.family,
      mutability: definition.mutability,
      risk: definition.risk,
      mode: definition.runtime.mode,
      state: definition.runtime.state,
      available: definition.runtime.available,
      operations: [...definition.operations]
    }));
  }
}

export class CapabilityLifecycle {
  constructor({ capabilityId, requestId }) {
    if (!capabilityId || !requestId) throw new Error("LIFECYCLE_IDENTITY_REQUIRED");
    this.capabilityId = capabilityId;
    this.requestId = requestId;
    this.state = "DECLARED";
    this.history = [{ state: "DECLARED", at: new Date().toISOString(), evidence_digest: null }];
  }

  advance(nextState, evidence) {
    const currentIndex = LIFECYCLE.indexOf(this.state);
    if (currentIndex < 0 || LIFECYCLE[currentIndex + 1] !== nextState) {
      throw new Error(`LIFECYCLE_TRANSITION_INVALID:${this.state}->${nextState}`);
    }
    if (!evidence || typeof evidence !== "object" || Object.keys(evidence).length === 0) {
      throw new Error("LIFECYCLE_EVIDENCE_REQUIRED");
    }
    const evidenceDigest = crypto.createHash("sha256").update(canonical(evidence)).digest("hex");
    this.state = nextState;
    this.history.push({ state: nextState, at: new Date().toISOString(), evidence_digest: evidenceDigest });
    return this.snapshot();
  }

  snapshot() {
    return structuredClone({
      capability_id: this.capabilityId,
      request_id: this.requestId,
      state: this.state,
      history: this.history
    });
  }
}
