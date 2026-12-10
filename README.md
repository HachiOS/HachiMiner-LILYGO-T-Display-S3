# HachiMiner — LILYGO T-Display-S3

HachiMiner is experimental Bitcoin SHA-256d solo-mining firmware for the LILYGO T-Display-S3.

## Release status

**v0.1.0-beta.1 — undergoing installation qualification.** The historical HachiOS beta is available as a pre-release for testing only; it is not approved for general distribution. This repository is the public home of the S3 edition; release assets will be published after hardware validation and release review.

**Naming transition:** HachiMiner was previously called HachiOS. Existing v0.1.0-beta.1 files and tags retain their original name and hashes; the next qualified build will carry the HachiMiner name.

## Compatibility

- LILYGO T-Display-S3 (ESP32-S3; the standard display board).
- USB data cable and a computer.
- A compatible Wi-Fi network, a Bitcoin receiving address and a compatible Stratum mining endpoint for configuration.

Do not flash this firmware onto ESP32-WROOM boards or other display variants.

## Getting started

1. Check the board model and visit [Releases](https://github.com/HachiOS/HachiOS-LILYGO-T-Display-S3/releases).
2. When a qualified release is available, download its firmware archive and SHA256SUMS.
3. Verify the archive checksum and extract it.
4. Follow the installation guide and flash manifest included with that release. No source compilation should be needed for a binary installation.
5. Connect the board via a USB data cable; back up existing firmware if you want to preserve it. Flashing may erase settings or existing firmware.
6. Follow the release's configuration instructions and confirm mining starts and the pool accepts shares.

Never enter a wallet recovery phrase or private key into mining firmware. Only use a public receiving address.

## Support

When reporting an issue, include the exact hardware model, firmware version, installation method and relevant error messages. Remove Wi-Fi passwords and other private details.

Solo mining does not guarantee earnings. Hashrate and stability vary by hardware and operating conditions.

Source code, licensing notices and applicable corresponding-source/rebuild materials will accompany the approved release.
