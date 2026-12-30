# Changelog

All notable changes to NetEcho are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/).

Every change to the application is released with a new version:

- **Major** (`X.0.0`) for breaking changes to stored data, the IPC contract, the supported platform or the product's core behavior.
- **Minor** (`0.X.0`) for new user-visible features and meaningful improvements.
- **Patch** (`0.0.X`) for bug fixes, copy changes, documentation, dependencies and small visual polish.

## [Unreleased]

## [1.2.3] - 2026-12-30

### Fixed

- The website's hero radar sweep now rotates around the center of the rings instead of drifting outside them.

## [1.2.2] - 2026-12-29

### Changed

- Clarified the project's purpose on the website and in the README: NetEcho is built for the author's own needs, shared so others can see how it was made or learn from it, and is not intended to cover everyone's requirements.

## [1.2.1] - 2026-12-29

### Added

- A statement on the website and in the README that NetEcho is a personal project for personal use and learning.

## [1.2.0] - 2026-12-29

### Added

- Simple and Advanced workspace modes. Simple mode opens by default, scans the default-route network with one press and lists only the devices that answered; Advanced keeps the full scanner, custom ranges, IPv6, schedules, device labels, history, Wake-on-LAN and exports.
- A persisted mode switch in the top bar shared by both interfaces, with one scan state, device ledger, history and schedule across modes. Switching never cancels a scan or discards results.
- A user-guide section, website feature and FAQ copy, refreshed documentation and bilingual screenshots covering both modes.

### Changed

- New profiles and settings saved by earlier versions open in Simple mode. Choose Advanced at any time; the selection is remembered between launches.

## [1.1.1] - 2026-12-29

### Fixed

- Restored the canonical GPL-3.0 text as `LICENSE` so GitHub recognizes the license; the project copyright and GPL-3.0-or-later notice now live in `NOTICE.md`, which is also shipped inside the AppImage.

## [1.1.0] - 2026-12-29

### Added

- Scheduled scans that run while NetEcho is open or minimized, with optional desktop notifications for newly discovered devices.
- A bundled local IEEE OUI database for manufacturer lookup without network requests.
- Custom device labels and notes, searchable in the device ledger, plus Wake-on-LAN for devices with a known MAC address.
- IPv6 scanning for global and unique-local ranges, with IPv6 CIDR validation, neighbor-table MAC enrichment and IPv6-aware result sorting.
- A built-in English and Arabic user guide covering scanning, device labels, IPv6 limits, schedules, Wake-on-LAN and release verification.
- Release metadata: GitHub build provenance attestations, SHA-256 checksums and a CycloneDX SBOM asset.
- Third-party license notices, shipped inside the AppImage together with the OUI data license.

### Changed

- NetEcho is now licensed under GPL-3.0-or-later.
- Device and settings files from 1.0.0 migrate with defaults for vendor, labels, notes and schedule preferences.
- The scan pipeline was split into a reusable scan service, a scheduler, shared IPv4/IPv6 helpers and dedicated OUI, Wake-on-LAN and notification modules.
- The device details dialog now shows the manufacturer and allows editing labels and notes; result and history views display vendor information.
- The website and README document the new capabilities, IPv6 and scheduling limits, and how to verify a release.

## [1.0.0] - 2026-12-29

### Added

- NetEcho 1.0.0: a new Linux desktop scanner built with Electron 45, React 19 and TypeScript.
- A redesigned interface with a live radar pulse, scan summary cards, searchable results, pagination and per-device detail dialogs.
- ICMP and TCP discovery in Fast and Extended modes, with responsive hosts detected when either ping or any probed service port answers.
- Bounded host concurrency, per-host port concurrency, cancellable probes and batched progress updates.
- ARP MAC enrichment, optional reverse DNS hostname resolution and local interface detection.
- A cumulative device ledger, local scan history with result review, and CSV/JSON export plus clipboard copy.
- External English and Arabic locale files. English is the default; Arabic is loaded at runtime from a separate file and switches the interface to RTL.
- Light, dark and system themes, persisted language/theme settings and scan defaults.
- A public GitHub Pages site with the same external locale architecture, product tour, download links, changelog highlights and FAQ.
- GitHub Releases with changelog-derived notes, an AppImage artifact and SHA-256 checksums.
- GitHub Actions for continuous integration, Pages deployment, CodeQL analysis and releases, plus a content guard that checks for Arabic outside the locale file, legacy identifiers, private keys and accidental secrets.

### Changed

- NetEcho uses its own identity, storage layout and release process. The previous codebase was not reused; the scanner, interface, website and documentation were rebuilt.
- Language and settings persistence moved into the Electron main process with schema validation and atomic file writes.
- Scan results are persisted by the main process when a scan finishes, so history and the device ledger survive navigation and window closure.

### Security

- The renderer runs with context isolation, sandboxing, no Node integration, a restricted CSP and denied browser permissions.
- The AppImage uses electron-builder's static runtime toolset and does not unconditionally launch Chromium with `--no-sandbox`; its launcher only falls back when user namespaces are unavailable.
- External navigation is restricted to the project's GitHub repository, its Pages site and its contact email address.
- IPC input is validated with Zod schemas; locale loading is limited to whitelisted language files.
- The default production package excludes development dependencies, source files, tests and local tooling state.

[Unreleased]: https://github.com/balnaimi/NetEcho/compare/v1.2.3...HEAD
[1.0.0]: https://github.com/balnaimi/NetEcho/releases/tag/v1.0.0
[1.1.0]: https://github.com/balnaimi/NetEcho/releases/tag/v1.1.0
[1.1.1]: https://github.com/balnaimi/NetEcho/releases/tag/v1.1.1
[1.2.0]: https://github.com/balnaimi/NetEcho/releases/tag/v1.2.0
[1.2.1]: https://github.com/balnaimi/NetEcho/releases/tag/v1.2.1
[1.2.2]: https://github.com/balnaimi/NetEcho/releases/tag/v1.2.2
[1.2.3]: https://github.com/balnaimi/NetEcho/releases/tag/v1.2.3
