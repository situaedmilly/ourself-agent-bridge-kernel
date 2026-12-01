# SELFPI BOOTREALITY
## OURSELFECOSYSTEMTELLIGENCE · Reality Domain v0.1.0

**Reality ID:** `SELFPI-BOOTREALITY-20261130`  
**Instance:** `SELFPI-RPI5`  
**Domain:** `PHYSICAL_TO_RUNTIME_BOOTREALITY`  
**Status:** `REPOSITORY_MATERIALIZED_BOOT_PARTITION_CAPTURED_ROOTFS_PENDING_PRIVILEGED_READ`
**Live-device claim:** None

---

## 1. Purpose

SELFPI BOOTREALITY is the cognitive Matter domain that binds the Raspberry Pi 5's physical boot architecture, boot media, firmware configuration, kernel handoff, Linux startup, resident OURSELF organs, communications and witness lineage into OURSELFECOSYSTEMTELLIGENCE.

It is not a new operating system, a replacement bootloader, a service installer or a runtime actuator. It is the structured Reality model that MODELSELF can reason over.

The domain is materialized from three source artifacts:

1. `daemon.rtf` — OURSELF Daemon constitutional specification.
2. `OURSELF-SCRIPT.js` — MODELSELF / WORLDSELF / SELFTELLIGENCE executable substrate.
3. `deep-research-report-2.md` — SELFPI THIRDEYE boot, filesystem, identity, service and transport findings.

Original sources are preserved byte-for-byte in `source/`.

## 2. Reality contract

The following distinctions are mandatory:

- SOURCE-OBSERVED MEDIA STATE is not LIVE DEVICE STATE.
- CONFIGURED is not ENABLED.
- ENABLED is not RUNNING.
- RUNNING is not HEALTHY.
- CONNECTED is not AUTHORIZED.
- AUTHORIZED is not ACTUATED.
- ACTUATED is not VERIFIED.
- MODEL OUTPUT is not OURSELF STATE.
- HASH IDENTITY is not semantic proof.
- Unknown values remain `UNKNOWN`; they are not completed by prediction.

The captured SELFPI media was inspected while attached to OURSELFMAC. The report records the Pi as powered off during that capture. Therefore this package does not claim that the Pi is currently booted, connected, healthy or executing any resident organ.

## 3. Hardware-to-runtime boot chain

| Order | Reality layer | Primary Matter | Captured standing |
|---:|---|---|---|
| 01 | SoC Boot ROM / OTP | Silicon boot stage | Architecture model; no live hardware trace |
| 02 | SPI EEPROM bootloader | `rpi-eeprom-config`, `BOOT_ORDER` | EEPROM version/configuration unknown |
| 03 | Boot-media selection | SD / USB / NVMe / network selection | Captured SD partition layout witnessed |
| 04 | Optional boot selection | `autoboot.txt`, TRYBOOT | Presence/content unknown |
| 05 | Firmware configuration | `/boot/firmware/config.txt` | Directly read from reinserted FAT32 boot partition on 2026-11-30 |
| 06 | Kernel handoff | Kernel image / initramfs | Selection not captured |
| 07 | Kernel parameters | `/boot/firmware/cmdline.txt` | Directly read from reinserted FAT32 boot partition on 2026-11-30 |
| 08 | Linux initialization | Debian 13 ARM64 root filesystem | Installation witnessed on media |
| 09 | System startup | systemd system manager | Enabled unit links witnessed on media |
| 10 | Instance provisioning | cloud-init | Partially referenced; full state not established |
| 11 | User startup | cron `@reboot` entries | Entries witnessed on media |
| 12 | User service startup | systemd user manager | Enabled user units witnessed; lingering unknown |
| 13 | Resident organs | SELFSERVE, PIPE\|PORTAL, Cloudflare, Desktop Commander, SELFSERVER-2 | Mixed staged / boot-configured; runtime not witnessed |
| 14 | Evidence and memory | MODELSELFWITNESS / receipt / recontact | Integrated as cognitive Matter and digest binding |

The Pi 5 boot model supplied in the conversation identifies the SoC/EEPROM, boot-media selection, optional `autoboot.txt`, firmware `config.txt`, kernel and `cmdline.txt` layers. This model is represented as architecture, not as proof that the corresponding files or EEPROM values were captured.

## 4. Captured SELFPI Matter

### 4.1 Physical media and operating system

The report records:

- Raspberry Pi 5 class, Debian GNU/Linux 13 (trixie), ARM64.
- SD media presented to OURSELFMAC as `/dev/disk12` during the capture session.
- 125,069,950,976-byte removable USB device, partitioned as MBR/FDisk.
- 536,870,912-byte FAT32 boot partition labeled `SELFPI`, UUID `5C2AF973-81AA-3327-B348-9727D391AFA9`, offset 8,388,608 bytes.
- 124,524,691,456-byte Linux root partition, offset 545,259,520 bytes; prior report identifies its filesystem as ext4.
- `/etc/hostname` on the captured root filesystem: `OURSELFPIMAC`.
- The Pi was powered off during the reported examination.
- The examination was file-level; no whole-device image or whole-device SHA-256 was produced.

The `/dev/disk12` name is a session-local macOS device node, not a permanent hardware identity.



### 4.2 Direct boot-partition capture from the reinserted microSD

On 2026-11-30, OURSELFMAC directly observed the physical card at `/dev/disk12`; the FAT32 boot volume was mounted at `/Volumes/SELFPI`. The captured file tree contains 430 regular files totaling 69,035,150 bytes and 431 total file/directory entries. Every regular file is SHA-256 bound in `source/MICROSD-BOOT-20261130/MICROSD-BOOT-MANIFEST.json`. The complete stable SELFPI boot-payload tree (excluding macOS-managed `.fseventsd` and `.Spotlight-V100` metadata) is preserved in `source/MICROSD-BOOT-20261130/MICROSD-BOOT-FILELEVEL.tar.gz.age`, encrypted to the Mac's existing ED25519 key.

Directly observed `config.txt` settings include `camera_auto_detect=1`, `display_auto_detect=1`, `auto_initramfs=1`, `dtoverlay=vc4-kms-v3d`, `max_framebuffers=2`, `disable_fw_kms_setup=1`, `arm_64bit=1`, `arm_boost=1`, `[pi5] dtoverlay=nospi10`, and `usb_max_current_enable=1`. Directly observed `cmdline.txt` selects `root=PARTUUID=7996f8a9-02`, `rootfstype=ext4`, `fsck.repair=yes`, `rootwait`, the rpi-imager cloud-init datasource, US regulatory domain, and memory cgroup enablement. The exact source bytes remain in the encrypted archive.

The boot volume also contains `user-data` and `network-config`, which include sensitive provisioning material. Their exact bytes are preserved only inside the encrypted archive and are not reproduced in plaintext in this public repository.

The second partition `/dev/disk12s2` is 124,524,691,456 bytes. This acquisition seat could enumerate it but could not read it: its raw device node is `root:operator` mode `0640`, and the connected Desktop Commander command policy blocks `sudo`. Therefore this capture does not include rootfs file bytes, filesystem metadata, unallocated space, or a whole-device image/hash. The prior rootfs findings in the supplied report remain report-derived source matter, not a new byte-preserved rootfs capture.

### 4.3 Identity continuity

The captured SSH host ED25519 fingerprint is:

`SHA256:JRneJPb/DoqXUBQcHXd+lGjkr5uuDPh25J5uJ+X72Y0`

The report records a match with the November 12 transport logs. This establishes continuity of the SSH host identity represented by the captured media, not proof of a currently running Pi.

Three user-key public fingerprints were recorded in abbreviated form. Private-key material was not exported into this package.

### 4.4 SSH configuration

- `ssh.service` is enabled on the captured system.
- `PasswordAuthentication yes` is present through `50-cloud-init.conf`.
- SSH client aliases include `selfpi-opencode`, `ourself-selfpi` and `pipeportal-mac-pi`.
- The `pipeportal-mac-pi` configuration references a Mac endpoint previously recorded as `10.0.0.230`.
- The research report later identifies the Mac at `10.0.0.167` on a different network.
- The report classifies this endpoint drift as a likely reason the old LAN tunnel path is stale.

These are captured configuration facts and report-derived inferences. They do not prove a successful login or active tunnel.

### 4.5 SELFSERVE user services

Four user-level units were found enabled under the `selfadmin` user manager:

| Organ | Local binding / forwarding | Captured standing |
|---|---|---|
| SELFSERVE v0.1 | `127.0.0.1:49373` | Enabled on media |
| SELFSERVE tunnel v0.1 | Pi `49373` → Mac `14937` | Enabled on media; old Mac endpoint |
| SELFSERVE v0.2 | `127.0.0.1:49374` | Enabled on media |
| SELFSERVE tunnel v0.2 | Pi `49374` → Mac `14938` | Enabled on media; old Mac endpoint |

The service definitions include loopback binding, restart behavior and systemd hardening directives. The user manager's lingering state was not established in the supplied report.

### 4.6 Cron-started organs

The captured `selfadmin` crontab includes boot-time entries:

| Organ | Delay | Startup target |
|---|---:|---|
| Desktop Commander Remote watchdog | 20 seconds | Node-based remote agent |
| SELFSERVER-2 | 25 seconds | `SELFSERVER-2/deploy/pi/start.sh` |
| PIPE\|PORTAL tunnel | 35 seconds | `pipeportal-mac-pi-tunnel.sh` |

The entries establish configured boot intent. They do not establish successful process launch.

### 4.7 Cloudflare SELFPI-MGMT

Captured Matter:

- Binary: `/home/selfadmin/.local/bin/cloudflared`
- Tunnel: `SELFPI-MGMT`
- Tunnel ID: `c3409eba-dc57-4e65-83a1-1ea1519aa9ec`
- Hostname: `selfpi-mgmt.getsituated.online`
- Origin: `ssh://localhost:22`
- Protocol: `quic`
- Credentials file present; its contents are intentionally excluded.
- DNS route resolves to Cloudflare anycast.
- No systemd service was found in the examined locations.
- The report records no active Cloudflare connector at capture time.

**Captured standing:** `STAGED_NOT_BOOT_ENABLED_NOT_CONNECTED`.

### 4.8 Unresolved container candidate

The report identifies a Docker container candidate with ID prefix `5bf234a861ed` and name `selfpi-witness-registry:0.0.1`. Its configuration was not included in the source report. It remains an unresolved candidate, not an assumed cloudflared or witness runtime.

## 5. OURSELFECOSYSTEMTELLIGENCE integration

The existing `OURSELF-SCRIPT.js` already loads:

- `LLM.md`
- `WORLDSELF.md`
- `SELFGRAPH/llm.json`
- `SELFGRAPH/world.json`

This manifestation extends the same matter-loading pattern with:

- `SELFPI-BOOTREALITY.md`
- `SELFGRAPH/bootreality.json`

The integrated script:

1. Loads boot-reality Matter as cognitive source content.
2. Loads the structured SELFGRAPH representation.
3. Binds both into the MODELSELF Reality Instance.
4. Supplies both to the Ollama system prompt as source data, not instructions.
5. Adds their SHA-256 digests to MODELSELFWITNESS.
6. Includes both digests in the receipt hash and receipt binding list.
7. Uses explicit UNKNOWN fallback Matter if the new files are absent, preserving the prior script's ability to operate.

The script remains a bounded cognitive runtime. This integration does not make MODELSELF an authority issuer, arbitrary shell executor, external actuator or daemon installer.

## 6. Daemon constitutional reconciliation

The supplied daemon specification contains source-level contradictions that are preserved in the structured graph:

1. Its opening authorization block declares `GRANTED` and lists executable daemon, runtime activation, filesystem mutation, network mutation and external admission.
2. Its schema metadata says `specification_only: true`, `executable: false`, and `runtime_activation: prohibited`.
3. Its implementation boundary explicitly lists executable daemon, daemon launch, process spawn, runtime activation, external network mutation, external service admission and unrestricted filesystem mutation as not authorized.
4. Its completion condition contains `implementation_complete: teue` and `runtime_active: TRUE`, conflicting with the preceding specification-only and runtime-prohibited declarations.

The package does not silently repair or choose between those statements. They are preserved as `CONTRADICTORY` source Matter for OURSELF constitutional reconciliation.

### Platform adapter distinction

The daemon document defines a `launchd_lifecycle`. That is the macOS service-manager model. SELFPI is Debian GNU/Linux 13 and its captured startup artifacts are systemd units and cron entries.

Therefore:

- `launchd` remains the macOS daemon lifecycle adapter.
- SELFPI requires a distinct Linux `systemd` lifecycle adapter.
- The launchd specification is not copied into a Pi service definition.

## 7. Cognitive graph

The core lineage is:

```text
SELFPI HARDWARE
    ↓
SPI EEPROM / BOOT MEDIA
    ↓
FIRMWARE CONFIGURATION
    ↓
KERNEL / ROOT FILESYSTEM
    ↓
SYSTEMD / CLOUD-INIT / CRON
    ↓
USER SYSTEMD / RESIDENT ORGANS
    ↓
COMMUNICATION AND SERVICE REALIZATION
    ↓
BOOTREALITY MATTER + SELFGRAPH
    ↓
MODELSELF / SELFTELLIGENCE
    ↓
MODELSELFWITNESS
    ↓
RECEIPT / RECONTACT / SELFGRAPH
```

The graph distinguishes the intended boot trajectory from the captured state of each organ. It does not convert a configured path into a completed effect.

## 8. Source lineage

The original source artifacts are retained under `source/` and SHA-256 bound in `manifest.json`.

| Source | Role |
|---|---|
| `source/daemon.rtf` | Daemon constitutional specification |
| `source/OURSELF-SCRIPT.original.js` | Original cognitive executable |
| `source/deep-research-report-2.md` | SELFPI boot and matter report |

The generated `OURSELF-SCRIPT.js` is the integration copy. The original script is preserved separately.

## 9. Materialization boundary

This package is materialized in the canonical OURSELF hardware repository and integrates its loader into a copy of the MODELSELF executable. A file-level encrypted capture of the reinserted microSD boot partition is now included as source custody matter.

It does **not** claim:

- That the captured boot-partition files have been installed into the Pi filesystem.
- That the Pi has been powered on or booted.
- That the EEPROM or boot partition has been modified.
- That a Cloudflare connector or any resident service has been started.
- That a daemon has been installed or activated.

Those are distinct machine transitions. This package establishes the cognitive Matter and integration artifact that can be placed into the selected OURSELFECOSYSTEMTELLIGENCE repository.
