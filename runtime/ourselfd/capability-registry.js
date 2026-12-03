import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_CONTRACT = new URL("../../contracts/ourselfd-capability-registry.v2.json", import.meta.url);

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
      if (!["DISABLED", "LOCAL_ONLY", "REMOTE_WITH_ADMISSION"].includes(mode)) {
        throw new Error(`CAPABILITY_MODE_INVALID:${id}`);
      }
      capability.runtime = { mode, available: false, adapter_id: override.adapter_id || capability.adapter?.adapter_id || null };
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
    if (!this.definition.capabilities[capabilityId]) throw new Error("CAPABILITY_NOT_FOUND");
    this.definition.capabilities[capabilityId].runtime.available = Boolean(available);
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
      available: definition.runtime.available,
      operations: [...definition.operations]
    }));
  }
}
