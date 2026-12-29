<div align="center">
  <img src="public/logo-mark.svg" alt="NetEcho logo" width="76" />
  <h1>NetEcho</h1>
  <p><strong>Every device leaves an echo.</strong></p>
  <p>A calm, focused local network scanner for Linux with Simple and Advanced modes, IPv6, scheduled scans and a built-in guide.</p>
  <p><strong>Built for my own needs, shared so others can learn from it.</strong></p>

  <p>
    <a href="https://github.com/balnaimi/NetEcho/actions/workflows/ci.yml"><img src="https://github.com/balnaimi/NetEcho/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
    <a href="https://github.com/balnaimi/NetEcho/actions/workflows/pages.yml"><img src="https://github.com/balnaimi/NetEcho/actions/workflows/pages.yml/badge.svg" alt="Pages status" /></a>
    <a href="https://github.com/balnaimi/NetEcho/releases"><img src="https://img.shields.io/github/v/release/balnaimi/NetEcho?display_name=tag" alt="Latest release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--or--later-2dd4bf.svg" alt="GPL-3.0-or-later License" /></a>
  </p>

  <p>
    <a href="https://balnaimi.github.io/NetEcho/">Website</a> ·
    <a href="https://github.com/balnaimi/NetEcho/releases">Releases</a> ·
    <a href="https://github.com/balnaimi/NetEcho/issues">Issues</a> ·
    <a href="mailto:bghub@balnaimi.com">bghub@balnaimi.com</a>
  </p>
</div>

![NetEcho in Simple mode after a quick scan of the local network](public/screenshots/app-home.webp)

## A personal project

I built NetEcho for myself, around my own requirements and needs. I don't know everyone else's needs, so it is not a general-purpose product and does not try to cover them all. I shared it so other people can see how I made it or learn from it; my goal is simply to learn and make something for myself.

## Why NetEcho

NetEcho finds the devices that are actually awake on a local network. It looks past ICMP alone: a device is considered online when it answers a ping **or** when any of the probed TCP service ports answers. That means firewalled hosts, appliances and small services still show up.

NetEcho opens in **Simple mode**: one button scans the network this computer is connected to and lists the devices that answered. Switch to **Advanced** whenever you want the full workspace. The choice is remembered, and both modes share your results, devices and history.

The advanced workspace keeps the discovery loop simple:

1. Choose an interface or a custom IP range.
2. Choose Fast (12 core services) or Extended (37 services).
3. Read the live pulse, inspect each device and keep the result.

NetEcho is local-first. It has no accounts, analytics or telemetry. The only network request it makes outside your LAN is an update check against GitHub Releases.

## Features

- **Two discovery layers** — ICMP echo plus TCP connection probes, so ping-blocked hosts can still be found.
- **Simple and Advanced modes** — start with a one-press scan of the current network and a concise device list, then switch to the full workspace for custom ranges, IPv6, schedules, labels or exports.
- **Fast and Extended port modes** — start with the services most likely to answer, or widen the probe list.
- **Bounded concurrency** — host and port probes run in parallel without opening an unbounded number of sockets.
- **Cancellation and batching** — stop a long scan promptly and receive results in progress batches.
- **Device enrichment** — ARP and IPv6 neighbor-table MAC addresses, local vendor lookup and optional reverse DNS hostnames.
- **IPv6 support** — scan global and unique-local IPv6 ranges with IPv6-aware validation, sorting and neighbor-table MAC enrichment.
- **Scheduled scans** — repeat a scan at a chosen interval and request a desktop notification when a new address answers.
- **Local vendor lookup** — identify manufacturers from a bundled OUI database without sending lookups anywhere.
- **Device labels and notes** — give devices names and context that you can search later.
- **Wake-on-LAN** — send a magic packet to a known device that supports network wake.
- **Live results** — search, filter, paginate and open a detail panel for any address.
- **A device ledger** — a cumulative, searchable list of every device NetEcho has seen.
- **Scan history** — completed and interrupted scans stay on the machine and can be reviewed or removed.
- **CSV and JSON export** — save a file through the native dialog or copy CSV to the clipboard.
- **External localization** — English is the default. Arabic is loaded at runtime from `public/locales/ar.json` and switches the interface to RTL.
- **A built-in user guide** — an English and Arabic guide inside the app covers Simple and Advanced modes, scanning, IPv6 limits, labels, Wake-on-LAN, schedules and release verification.
- **Verifiable releases** — every release publishes SHA-256 checksums, a CycloneDX SBOM and GitHub build provenance attestations.
- **Light, dark and system themes** — persisted in the main process.
- **A public website** — GitHub Pages with product tour, download links, changelog highlights, FAQ, dark/light themes and an English/Arabic switch.

![NetEcho in Advanced mode showing the scanner, live pulse and statistics](public/screenshots/app-scanner.webp)

> Screenshots use synthetic lab addresses and open ports. No personal network data is included.

## Simple and Advanced modes

NetEcho opens in **Simple mode**, the default for new and migrated profiles. It scans the default-route interface with one press and lists only the devices that answered, with their hostname, vendor and IP address. There is no range picker, port mode, history or detail panel to configure.

Switch with the control at the top of the window or with **Open Advanced**. **Advanced mode** is the complete workspace: custom ranges and interfaces, Fast and Extended port modes, scan defaults, IPv6, device labels and notes, the device ledger, history, scheduled scans, Wake-on-LAN and CSV/JSON exports.

The mode is remembered between launches. Both modes share one scan state, device ledger, history and schedule, so switching never cancels a scan or discards results. Simple mode hides MAC addresses, port lists, labels and history; nothing is deleted, and Advanced shows everything.

## Download

The current release is a Linux AppImage:

1. Open [Releases](https://github.com/balnaimi/NetEcho/releases) and download the latest `NetEcho-<version>.AppImage`, `SHA256SUMS.txt` and `sbom.cdx.json`.
2. Make it executable and run it:

   ```bash
   chmod +x NetEcho-*.AppImage
   ./NetEcho-*.AppImage
   ```

3. Verify the AppImage checksum:

   ```bash
   sha256sum -c SHA256SUMS.txt
   ```

4. Verify GitHub build provenance (requires the GitHub CLI):

   ```bash
   gh attestation verify NetEcho-*.AppImage --repo balnaimi/NetEcho
   ```

Every release workflow generates the SBOM with CycloneDX, publishes the three assets together and attests the AppImage, checksum file and SBOM. The attestation uses GitHub's OIDC/Sigstore build provenance; it is not a detached GPG signature.

Requirements: a 64-bit Linux desktop and FUSE for AppImage. NetEcho does not require root privileges.

On minimal systems without FUSE, run the same file with `--appimage-extract-and-run`.

## How discovery works

Each host runs a ping and a bounded set of TCP probes. The probes use the OS `ping` command when available and ordinary TCP sockets. The process never opens raw sockets.

| Mode     | Ports                                                                               |
| -------- | ----------------------------------------------------------------------------------- |
| Fast     | 12 core services                                                                    |
| Extended | 37 services across remote access, web, file sharing, databases and device protocols |

The renderer receives external IPv4 interfaces and non-link-local IPv6 interfaces. IPv6 CIDR ranges are only exposed when they contain at most 65,536 addresses; link-local `fe80::/10` interfaces and scope IDs are not scanned. IPv4 results use the ARP table for MAC addresses, while IPv6 results use the Linux neighbor table.

The scan engine caps the total range at 65,536 addresses, defaults to 48 concurrent hosts and a 700 ms probe timeout, and writes settings, history and the device ledger under Electron's local user-data folder. Writes are atomic.

## Scheduling, IPv6 and Wake-on-LAN

- **Scheduled scans** run inside the desktop app. NetEcho must stay open or minimized; there is no tray icon, autostart entry or background service. If a manual scan is already running when the schedule fires, that scheduled run is skipped and the next interval starts after it.
- **New-device notifications** use the desktop notification system. They appear only when the setting is enabled and a scheduled scan finds an address that is not already in the device ledger.
- **IPv6** supports global and unique-local addresses. Link-local `fe80::/10` interfaces and zone IDs are not scanned. The scan limit is 65,536 addresses per range, so a `/64` does not auto-fill; enter a range within `/112` or a narrower prefix.
- **Vendor lookup** uses the bundled IEEE OUI database (`oui-data`) and never makes a network request. A device without a known MAC address shows no manufacturer.
- **Wake-on-LAN** sends a standard magic packet over UDP port 9 to the local broadcast addresses. It requires a known MAC address, a device that supports network wake, and a layer-2 network path; routers, client isolation and some Wi-Fi networks block the packet.

## User guide

The desktop app includes a bilingual guide, available from the More section of the sidebar or the book icon in the top bar. It walks through Simple and Advanced modes, scan ranges, IPv6 limits, labels, vendor lookup, Wake-on-LAN, schedules and notification behavior, privacy and release verification.

![NetEcho user guide](public/screenshots/app-guide.webp)

## Interface languages

Localization is intentionally file-based:

- [`public/locales/en.json`](public/locales/en.json) contains the English interface.
- [`public/locales/ar.json`](public/locales/ar.json) contains the Arabic interface.
- The desktop app loads the selected file at runtime from `resources/locales` in the packaged application (outside `app.asar`).
- The website loads the same files from `/locales` and defaults to English.
- The in-app guide and desktop-notification copy are part of the same locale files.
- No Arabic text is compiled into the JavaScript bundles, CSS, HTML, workflows or documentation. The content guard in `npm run check:content` enforces this.
- The first launch is always English. A saved user preference is honored on later launches.

To add another language, add a locale file with the same key shape and extend the supported-language whitelist and loader. Keep the directory-free package structure intact.

## Privacy and security

- The renderer is sandboxed with context isolation and no Node integration.
- The AppImage preserves Chromium's sandbox on systems with user namespaces and falls back only when they are unavailable.
- IPC input is validated with Zod schemas.
- External navigation is restricted to the project's GitHub repository, its Pages site and `mailto:bghub@balnaimi.com`.
- Browser permission requests are denied.
- A strict CSP is injected into production builds.
- Update checks use only the public GitHub Releases API and send no scan data.
- Vendor lookup uses the bundled OUI database and makes no network request.
- Wake-on-LAN transmits a standard magic packet to local broadcast addresses only when you press the button.
- Scheduled scans and new-device notifications operate locally inside the running app.
- The content guard rejects unexpected email addresses, stale identifiers, private keys and common token formats in visible files.
- Dependabot, CodeQL, secret scanning and push protection are enabled for the repository.

See [SECURITY.md](SECURITY.md) for reporting a vulnerability.

## Development

Requirements: Node.js 22.12 or newer (the project is developed and tested on Node 26) and npm.

```bash
npm ci
npm run dev          # Electron app with HMR
npm run dev:site     # public website
npm run build        # production desktop bundle
npm run build:site   # production website
npm run package:linux
```

Useful quality commands:

```bash
npm run check        # lint, format, typecheck, tests and content guard
npm run test:coverage
npm run test:e2e     # Playwright browser tests for the website
npm run test:e2e:app # Electron integration test (needs a display or xvfb-run)
npm run smoke        # built app + headless Electron startup check
npm run assets       # regenerate icons from build/icon.svg
npm run notices      # regenerate THIRD_PARTY_NOTICES.md from bundled packages
npm run sbom         # generate dist/sbom.cdx.json from the lockfile
```

For the headless smoke test in a container, run `xvfb-run -a npm run smoke:ci` after building.

## Project layout

```text
src/
  main/        Electron main process, scan service, scheduler, OUI lookup, Wake-on-LAN, storage, updates, security
  preload/     contextBridge API exposed to the renderer
  shared/      shared types, constants, IPv4/IPv6 helpers and Zod schemas
  renderer/    React 19 interface with Simple and Advanced workspaces
site/          Vite + React product website
public/
  locales/     external English and Arabic locale files
  screenshots/ website and README images
scripts/       content guard, asset, notice and SBOM release tooling
tests/         Vitest unit tests and Playwright website tests
build/         application icon source and generated icon sizes
.github/       CI, Pages, CodeQL, release and repository templates
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the detailed design.

## Testing and quality

The test suite covers IPv4/IPv6 math and CIDR handling, concurrency helpers, local sockets and ping, scanning result shapes, cancellation, port lists, device merging, history limits, local OUI lookup, Wake-on-LAN packets, scan outcome persistence, scheduled scan timing and notifications, settings and device schema migration, external URL policy, update parsing, locale parity, translation-key coverage, export formatting and saved scan forms. The website Playwright suite verifies the English default, external Arabic load, RTL layout, theme switch, mobile menu, horizontal overflow, SBOM and license links. The Electron Playwright suite verifies the Simple default, language switching, a quick scan against a stubbed loopback interface, shared results in Advanced, switching modes during a running scan, mode persistence across restarts, a localhost scan, device labels and notes, schedule settings, guide navigation and local records.

CI runs linting, formatting, four TypeScript projects, Vitest with coverage thresholds, the content guard, a production build, SBOM generation, Electron smoke, browser and Electron integration tests, plus a high-severity dependency audit. Release tags rerun the checks and browser tests before packaging, SBOM generation, build-provenance attestation and publication.

## Versioning and releases

NetEcho follows [Semantic Versioning](https://semver.org):

- **Major** — breaking changes to stored data, the IPC contract, supported platforms or core behavior.
- **Minor** — new user-visible features and meaningful improvements.
- **Patch** — fixes, copy changes, documentation, dependency updates and small visual polish.

Every application change gets a new version. Add the change under `[Unreleased]` in [CHANGELOG.md](CHANGELOG.md), then run one of:

```bash
npm run release:patch
npm run release:minor
npm run release:major
```

The release script moves the Unreleased notes into a dated section, updates `package.json` and `package-lock.json`, commits, tags, and pushes. The **Release** workflow then builds the AppImage, extracts the tag's changelog section, creates checksums and the CycloneDX SBOM, attests the release assets with GitHub build provenance, and publishes a GitHub Release with all three files. Use `npm run release:minor -- --dry-run` to preview without changing files.

## Website

The product site is built from `site/` and deployed by GitHub Actions to GitHub Pages:

**https://balnaimi.github.io/NetEcho/**

It uses the same external English and Arabic locale files as the application. The default page is English; the `AR` control switches the complete page to RTL Arabic.

## Contact

Created by **balnaimi** — [bghub@balnaimi.com](mailto:bghub@balnaimi.com).

## License

NetEcho is a personal project built for my own needs. It is free software licensed under the GNU General Public License v3.0 or later (GPL-3.0-or-later). The project copyright and "or later" notice are in [NOTICE.md](NOTICE.md); the complete license text is in [LICENSE](LICENSE). You may redistribute it and/or modify it under those terms.

Third-party components distributed with the application and website are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), including the BSD-2-Clause license for the bundled OUI vendor data. The complete source code is available at [github.com/balnaimi/NetEcho](https://github.com/balnaimi/NetEcho).

© 2026 balnaimi.
