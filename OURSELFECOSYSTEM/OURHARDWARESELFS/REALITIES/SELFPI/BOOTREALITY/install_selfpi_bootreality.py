#!/usr/bin/env python3
"""Install the bounded SELFPI BOOTREALITY package into an existing MODELSELF root.

This installs cognitive matter and the integration script only. It does not
install or activate the OURSELF daemon, systemd units, cron jobs, tunnels,
bootloader settings, firmware settings, or external actuators.
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

PACKAGE_ROOT = Path(__file__).resolve().parent
MODELSELF_ROOT_RAW = os.environ.get("MODELSELF_ROOT", "").strip()
if not MODELSELF_ROOT_RAW:
    raise SystemExit("BLOCKED: set MODELSELF_ROOT to the existing MODELSELF working root")
MODELSELF_ROOT = Path(MODELSELF_ROOT_RAW).expanduser().resolve()
if not MODELSELF_ROOT.is_dir():
    raise SystemExit(f"BLOCKED: MODELSELF_ROOT is not a directory: {MODELSELF_ROOT}")

manifest = json.loads((PACKAGE_ROOT / "manifest.json").read_text(encoding="utf-8"))
for relative, metadata in manifest["files"].items():
    source = PACKAGE_ROOT / relative
    if not source.is_file():
        raise SystemExit(f"BLOCKED: package file missing: {relative}")
    data = source.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if len(data) != metadata["bytes"] or digest != metadata["sha256"]:
        raise SystemExit(f"BLOCKED: package integrity mismatch: {relative}")

targets = {
    "OURSELF-SCRIPT.js": PACKAGE_ROOT / "OURSELF-SCRIPT.js",
    "SELFPI-BOOTREALITY.md": PACKAGE_ROOT / "SELFPI-BOOTREALITY.md",
    "SELFGRAPH/bootreality.json": PACKAGE_ROOT / "SELFGRAPH" / "bootreality.json",
}
expected = {
    "OURSELF-SCRIPT.js": manifest["files"]["OURSELF-SCRIPT.js"]["sha256"],
    "SELFPI-BOOTREALITY.md": manifest["files"]["SELFPI-BOOTREALITY.md"]["sha256"],
    "SELFGRAPH/bootreality.json": manifest["files"]["SELFGRAPH/bootreality.json"]["sha256"],
}
original_script_sha = manifest["source_artifacts"]["OURSELF-SCRIPT.js"]["sha256"]

conflicts = []
for relative, source in targets.items():
    target = MODELSELF_ROOT / relative
    if not target.exists():
        continue
    current = hashlib.sha256(target.read_bytes()).hexdigest()
    if current == expected[relative]:
        continue
    if relative == "OURSELF-SCRIPT.js" and current == original_script_sha:
        continue
    conflicts.append({"path": relative, "sha256": current})

if conflicts:
    print(json.dumps({
        "status": "BLOCKED_CONFLICT",
        "modelself_root": str(MODELSELF_ROOT),
        "conflicts": conflicts,
        "action": "No files changed. Preserve and reconcile the existing target files before retrying."
    }, indent=2))
    raise SystemExit(2)

stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
backup_root = MODELSELF_ROOT / ".ourself" / "backups" / f"SELFPI-BOOTREALITY-{stamp}"
stage_root = Path(tempfile.mkdtemp(prefix=".selfpi-bootreality-", dir=str(MODELSELF_ROOT)))
previous = {}
installed = []

try:
    for relative, source in targets.items():
        target = MODELSELF_ROOT / relative
        previous[relative] = target.exists()
        if target.exists():
            backup = backup_root / relative
            backup.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(target, backup)
        staged = stage_root / relative
        staged.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, staged)

    for relative in targets:
        target = MODELSELF_ROOT / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        os.replace(stage_root / relative, target)
        installed.append(relative)

    node = shutil.which("node")
    node_check = "SKIPPED_NODE_NOT_FOUND"
    if node:
        result = subprocess.run(
            [node, "--check", str(MODELSELF_ROOT / "OURSELF-SCRIPT.js")],
            capture_output=True, text=True
        )
        if result.returncode != 0:
            raise RuntimeError("node --check failed: " + (result.stderr or result.stdout))
        node_check = "PASS"

except Exception:
    for relative in reversed(installed):
        target = MODELSELF_ROOT / relative
        backup = backup_root / relative
        if previous.get(relative) and backup.is_file():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(backup, target)
        elif not previous.get(relative):
            target.unlink(missing_ok=True)
    raise
finally:
    shutil.rmtree(stage_root, ignore_errors=True)

receipt = {
    "status": "INSTALLED",
    "package_id": manifest["package_id"],
    "reality_id": manifest["reality_id"],
    "modelself_root": str(MODELSELF_ROOT),
    "backup_root": str(backup_root) if backup_root.exists() else None,
    "installed_files": [
        {
            "path": relative,
            "sha256": hashlib.sha256((MODELSELF_ROOT / relative).read_bytes()).hexdigest()
        }
        for relative in installed
    ],
    "node_syntax_check": node_check,
    "services_started": False,
    "boot_configuration_changed": False,
    "daemon_activated": False
}
print(json.dumps(receipt, indent=2))
