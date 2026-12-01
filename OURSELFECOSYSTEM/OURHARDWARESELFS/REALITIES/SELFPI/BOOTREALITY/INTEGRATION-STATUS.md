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


## Physical microSD re-entry capture (2026-11-30)

The physical SELFPI microSD was reinserted into OURSELFMAC and identified as `/dev/disk12` (125,069,950,976 bytes). Its FAT32 boot partition `/dev/disk12s1` (536,870,912 bytes; UUID `5C2AF973-81AA-3327-B348-9727D391AFA9`) was mounted at `/Volumes/SELFPI`. A file-level archive now preserves all 430 regular files (69,035,150 bytes) and 431 total tree entries, each bound by SHA-256 in `source/MICROSD-BOOT-20261130/MICROSD-BOOT-MANIFEST.json`.

The archive `source/MICROSD-BOOT-20261130/MICROSD-BOOT-FILELEVEL.tar.gz.age` is encrypted to the Mac's existing ED25519 key (fingerprint `SHA256:FSCQpQu4Re4ImKFyvv29RuhJJ/U5mGRLstD56y6qqWg`). The boot volume contains sensitive cloud-init and network configuration files; their bytes are retained only inside the encrypted archive, not in plaintext in this public repository.

### Rootfs partition status

`/dev/disk12s2` is the 124,524,691,456-byte Linux partition. Its raw device node is `root:operator` mode `0640`; the Desktop Commander execution seat runs as the standard Mac user, is not in `operator`, and blocks `sudo`. A direct `debugfs` read returned `Permission denied`. Consequently, no new rootfs bytes have been copied, and no whole-device image or digest exists. The previous report's rootfs findings remain report-derived; they are not represented as a byte-preserved rootfs acquisition.

**Acquisition standing:** `BOOT_PARTITION_FILELEVEL_CAPTURED_ENCRYPTED / ROOTFS_PARTITION_PENDING_PRIVILEGED_READ / WHOLE_DEVICE_IMAGE_NOT_ACQUIRED`.
