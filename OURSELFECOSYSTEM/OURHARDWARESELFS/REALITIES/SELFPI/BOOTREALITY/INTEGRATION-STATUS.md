# SELFPI BOOTREALITY repository integration

- Package: `OURSELFECOSYSTEMTELLIGENCE-SELFPI-BOOTREALITY-v0.1.0`
- Canonical repository: `situaedmilly/ourself-agent-bridge-kernel`
- Repository path: `OURSELFECOSYSTEM/OURHARDWARESELFS/REALITIES/SELFPI/BOOTREALITY/`
- Repository base at integration: `b0ff4b8e7d11c01db2f0a48469a3b8413d5e4250`
- Package archive SHA-256: `51f9b5e704797ebfba3103bbc9e74a68b37acb1f5ffe944e99a3af014d242b5b`

## Integration contract

The package is stored as an independently versioned SELFPI boot-reality matter domain. Its original three source artifacts are retained under `source/`; the integration copy of `OURSELF-SCRIPT.js` is separate from the byte-preserved original.

The ecosystem registry records this boot-reality domain as repository-materialized while preserving the SELFPI hardware binding as unresolved. Repository presence does not prove device installation or runtime execution.

## Pi installation state at capture

`NOT_INSTALLED_DEVICE_UNREACHABLE`

The Mac execution seat was online, but:
- SSH alias `ourself-selfpi` could not resolve `ourselfpimac.local`.
- The SELFPI-MGMT Cloudflare tunnel reported no active connector.
- Tailscale showed the Mac only, with no SELFPI peer.
- A LAN SSH scan found no reachable Pi SSH endpoint.

No files, services, boot settings, firmware settings, cron entries, systemd units, or tunnels were changed on SELFPI in this session.

## Install behavior

`install_selfpi_bootreality.py` installs only:
- `OURSELF-SCRIPT.js`
- `SELFPI-BOOTREALITY.md`
- `SELFGRAPH/bootreality.json`

It requires `MODELSELF_ROOT` to point to the existing MODELSELF working root. It verifies package hashes, refuses conflicting existing files, backs up an original script when its hash matches the preserved source, stages files before replacement, runs `node --check` when Node is available, and rolls back changed files if validation fails.

It does not activate the daemon or start, enable, modify, or restart any service.
