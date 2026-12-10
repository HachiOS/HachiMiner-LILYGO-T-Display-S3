# HachiMiner Web Installer (preview)

Desktop Chrome / Edge, HTTPS or localhost. Connect the standard LILYGO T-Display-S3, select its USB port, choose a backup, then install. No executable, Python or Windows security bypass.

Uses Espressif esptool-js 0.7.1 (Apache-2.0), built from its published npm bundle. The build fetches the existing staged firmware ZIP from this repository's release, verifies the complete archive and every image, and hosts only the four verified binaries on the same origin. The browser verifies SHA-256 again, checks chip/flash/PSRAM/security state, and compares readback SHA-256 for all images. Board model is a manual check. No eFuse writes or full erase. The preview uses legacy firmware branding and setup AP. Backup is optional, double-read verified; restoration is not implemented. Do not publish for general customers until physical tests, recovery, source/licensing review and deployment validation are complete.

CI builds a static artifact; no automatic public deployment. After merging, enable Settings > Pages > GitHub Actions, then run the Web Installer workflow with deploy_preview enabled on main. Preview remains labeled experimental. The dependency's exact version is pinned, but independent npm archive integrity pinning and bundled dependency licensing review remain required before general release.

Test cases: unsupported browser, missing/corrupt image, wrong chip, wrong flash/PSRAM/security state, backup match/mismatch and cancel, flash interruption, successful readback, reset, setup and pool acceptance. Do not interrupt an ongoing endurance test.
