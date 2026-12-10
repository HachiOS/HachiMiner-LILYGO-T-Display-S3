# HachiMiner Windows installer — development preview

**Not a qualified public release.** This branch is public for review, not a recommendation to install on a production miner. Keep your running miner disconnected. Firmware and source/licensing review remain separate.

## Test on Windows 10/11 x64

1. Download the branch ZIP and extract it locally. Do not run files from inside the ZIP.
2. Open `installer` and double-click `Install-HachiMiner.bat`. Keep its companion PowerShell script in the same folder.
3. Confirm the standard LILYGO T-Display-S3, connect only the spare board using USB data, and follow the prompts.
4. Back up flash (two matching reads) or explicitly skip on a disposable board. Confirm INSTALL to write.
5. Reconnect normally and check the display and setup portal. Join HACHI-MOCHI-* and open http://192.168.4.1/ when prompted.

No Python, PlatformIO, VS Code, admin rights or manual flash offsets required. The first run downloads approximately 64 MB of official Espressif tools plus the staged firmware from GitHub; internet is required. The installer verifies the archives and all four image files against fixed SHA-256 values. It caches downloads locally. It does not erase all flash, alter eFuses or override flash image header settings. Chip checks cannot identify the physical display board model; the user must confirm that model.

Windows may block scripts downloaded from the internet. Review the source first; use the Windows file Properties > Unblock option on the downloaded ZIP before extraction if required. Do not disable Defender or change system-wide execution policy.

If the device is not detected, check the USB data cable, close other serial apps, disconnect other boards, and use the LILYGO BOOT/RESET procedure. The COM port may change in download mode. Stop if any compatibility or verification check fails. Never force a write or erase to work around a failed check.

Backups and logs are stored under %LOCALAPPDATA%\HachiMiner\Installer\Runs. Backups can contain Wi-Fi credentials and must remain private. Rollback is not implemented in this preview. A successful write is not proof of successful boot.

## Qualification checklist

- Fresh Windows x64 machine: launcher, network downloads, checksum fail-closed and cached re-run.
- Zero, one and multiple COM ports; wrong chip, wrong flash size, unexpected security state.
- Backup match and mismatch; backup cancellation; device disconnect and identity change.
- Four image writes, successful reset and first boot, Wi-Fi portal, pool-side accepted shares.
- Interrupted write/recovery and original-image restoration separately.
- Review dependency and firmware licensing, user-facing documentation, installer security/signing before public release.

Upstream flasher: https://github.com/espressif/esptool/releases/tag/v5.3.0 (downloaded directly from Espressif, not redistributed in this branch). Firmware is pinned to the existing HachiOS v0.1.0-beta.1 staged ZIP. The legacy dashboard, display, setup portal and pool identifiers remain unchanged until a separately validated HachiMiner firmware build is available. The installer does not rebuild or modify the mining engine.
