# SELFPI microSD boot-partition capture

Capture ID: `SELFPI-MICROSD-BOOT-20261130`

This is a file-level capture of the mounted FAT32 `SELFPI` boot partition from the physical microSD inserted into `OURSELFMAC` on 2026-11-30. It is not a whole-device image.

## Source media

- Session-local device: `/dev/disk12`
- Device size: `125,069,950,976` bytes
- Boot partition: `/dev/disk12s1`, FAT32, `536,870,912` bytes, offset `8,388,608` bytes
- Volume label: `SELFPI`
- Volume UUID: `5C2AF973-81AA-3327-B348-9727D391AFA9`
- Root partition: `/dev/disk12s2`, Linux partition, `124,524,691,456` bytes, offset `545,259,520` bytes

## Captured boot tree

- 430 regular files; 431 total file/directory entries
- Regular-file payload: 69,035,150 bytes
- Every regular file has a SHA-256 entry in `MICROSD-BOOT-MANIFEST.json`
- The encrypted tar archive preserves the observed `SELFPI/` directory tree and file bytes
- `.fseventsd` and `.Spotlight-V100` are excluded as macOS-managed mutable metadata, not SELFPI boot payload
- The archive includes `user-data` and `network-config`; both remain encrypted and are not reproduced in plaintext in this public repository

## Decryption and restoration

The archive is encrypted to the Mac's existing OpenSSH ED25519 public key, fingerprint:

`SHA256:FSCQpQu4Re4ImKFyvv29RuhJJ/U5mGRLstD56y6qqWg`

On the Mac with the matching private key:

```sh
age -d -i ~/.ssh/id_ed25519 MICROSD-BOOT-FILELEVEL.tar.gz.age | tar -xz -C /path/to/restore
```

Encrypted archive SHA-256: `b5ca307044d2c435c2127ef904030886672437f029a8b80804373fc4b3021fcd`. Plaintext tar SHA-256 before encryption: `c2ba5d73472477d0a853fe64a7bbc30aab1edc1f92ebf230aef8a94c7979c74a`.

## Acquisition boundary

This capture is file-level, not sector-level. It does not contain FAT allocation tables, unallocated space, free clusters, or a whole-device digest. No whole-device image was created.

The ext4 root partition (`/dev/disk12s2`) is not included. Its raw device node is `root:operator` mode `0640`; the connected Desktop Commander execution seat cannot read it, and its command policy blocks `sudo`. The previous file-level findings in `SELFPI-BOOTREALITY.md` remain report-derived source matter, not a new byte-preserved rootfs capture.

No explicit source-file write or filesystem mutation was issued by this acquisition process.
