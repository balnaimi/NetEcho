<div align="center">
  <img src="public/logo-mark.svg" alt="NetEcho logo" width="76" />
  <h1>NetEcho</h1>
  <p><strong>Every device leaves an echo.</strong></p>
  <p>A calm, focused local network scanner for Linux.</p>

  <p>
    <a href="https://github.com/balnaimi/NetEcho/actions/workflows/ci.yml"><img src="https://github.com/balnaimi/NetEcho/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
    <a href="https://github.com/balnaimi/NetEcho/actions/workflows/pages.yml"><img src="https://github.com/balnaimi/NetEcho/actions/workflows/pages.yml/badge.svg" alt="Pages status" /></a>
    <a href="https://github.com/balnaimi/NetEcho/releases"><img src="https://img.shields.io/github/v/release/balnaimi/NetEcho?display_name=tag" alt="Latest release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2dd4bf.svg" alt="MIT License" /></a>
  </p>

  <p>
    <a href="https://balnaimi.github.io/NetEcho/">Website</a> ·
    <a href="https://github.com/balnaimi/NetEcho/releases">Releases</a> ·
    <a href="https://github.com/balnaimi/NetEcho/issues">Issues</a> ·
    <a href="mailto:bghub@balnaimi.com">bghub@balnaimi.com</a>
  </p>
</div>

![NetEcho desktop application showing a completed network scan](public/screenshots/app-scanner.webp)

## Why NetEcho

NetEcho finds the devices that are actually awake on a local network. It looks past ICMP alone: a device is considered online when it answers a ping **or** when any of the probed TCP service ports answers. That means firewalled hosts, appliances and small services still show up.

The application keeps the discovery loop simple:

1. Choose an interface or a custom IP range.
2. Choose Fast (12 core services) or Extended (37 services).
3. Read the live pulse, inspect each device and keep the result.

NetEcho is local-first. It has no accounts, analytics or telemetry. The only network request it makes outside your LAN is an update check against GitHub Releases.

## Features

- **Two discovery layers** — ICMP echo plus TCP connection probes, so ping-blocked hosts can still be found.
- **Fast and Extended modes** — start with the services most likely to answer, or widen the probe list.
- **Bounded concurrency** — host and port probes run in parallel without opening an unbounded number of sockets.
- **Cancellation and batching** — stop a long scan promptly and receive results in progress batches.
- **Device enrichment** — ARP MAC addresses and optional reverse DNS hostnames.
- **Live results** — search, filter, paginate and open a detail panel for any address.
- **A device ledger** — a cumulative, searchable list of every device NetEcho has seen.
- **Scan history** — completed and interrupted scans stay on the machine and can be reviewed or removed.
- **CSV and JSON export** — save a file through the native dialog or copy CSV to the clipboard.
- **External localization** — English is the default. Arabic is loaded at runtime from `public/locales/ar.json` and switches the interface to RTL.
- **Light, dark and system themes** — persisted in the main process.
- **A public website** — GitHub Pages with product tour, download links, changelog highlights, FAQ, dark/light themes and an English/Arabic switch.

![NetEcho showing filtered online results](public/screenshots/app-home.webp)

> Screenshots use synthetic lab addresses and open ports. No personal network data is included.

## Download

The current release is a Linux AppImage:

1. Open [Releases](https://github.com/balnaimi/NetEcho/releases) and download the latest `NetEcho-<version>.AppImage`.
2. Make it executable and run it:

   ```bash
   chmod +x NetEcho-*.AppImage
   ./NetEcho-*.AppImage
   ```

3. Verify the download with the `SHA256SUMS.txt` asset from the same release.

Requirements: a 64-bit Linux desktop and FUSE for AppImage. NetEcho does not require root privileges.

On minimal systems without FUSE, run the same file with `--appimage-extract-and-run`.

## How discovery works

Each host runs a ping and a bounded set of TCP probes. The probes use the OS `ping` command when available and ordinary TCP sockets. The process never opens raw sockets.

| Mode     | Ports                                                                               |
| -------- | ----------------------------------------------------------------------------------- |
| Fast     | 12 core services                                                                    |
| Extended | 37 services across remote access, web, file sharing, databases and device protocols |

The scan engine caps the total range at 65,536 addresses, defaults to 48 concurrent hosts and a 700 ms probe timeout, and writes settings, history and the device ledger under Electron's local user-data folder. Writes are atomic.

## Interface languages

Localization is intentionally file-based:

- [`public/locales/en.json`](public/locales/en.json) contains the English interface.
- [`public/locales/ar.json`](public/locales/ar.json) contains the Arabic interface.
- The desktop app loads the selected file at runtime from `resources/locales` in the packaged application (outside `app.asar`).
- The website loads the same files from `/locales` and defaults to English.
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
```

For the headless smoke test in a container, run `xvfb-run -a npm run smoke:ci` after building.

## Project layout

```text
src/
  main/        Electron main process, scanner, storage, updates, security
  preload/     contextBridge API exposed to the renderer
  shared/      shared types, constants and Zod schemas
  renderer/    React 19 interface
site/          Vite + React product website
public/
  locales/     external English and Arabic locale files
  screenshots/ website and README images
scripts/       content guard, asset generation and release tooling
tests/         Vitest unit tests and Playwright website tests
build/         application icon source and generated icon sizes
.github/       CI, Pages, CodeQL, release and repository templates
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the detailed design.

## Testing and quality

The test suite covers IP/CIDR math, concurrency helpers, local socket and ping behavior, scanning result shapes, cancellation, port lists, device merging, history limits, settings persistence, schema validation, external URL policy, update parsing, locale parity, translation-key coverage, export formatting and saved scan forms. The Playwright suite verifies the site's English default, external Arabic load, RTL layout, theme switch, mobile menu and horizontal overflow.

CI runs linting, formatting, four TypeScript projects, Vitest with coverage thresholds, the content guard, a production build, Electron smoke, browser tests and a high-severity dependency audit. Release tags rerun the checks and browser tests before packaging.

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

The release script moves the Unreleased notes into a dated section, updates `package.json` and `package-lock.json`, commits, tags, and pushes. The **Release** workflow then builds the AppImage, extracts the tag's changelog section, publishes a GitHub Release with checksums and attaches the artifact. Use `npm run release:minor -- --dry-run` to preview without changing files.

## Website

The product site is built from `site/` and deployed by GitHub Actions to GitHub Pages:

**https://balnaimi.github.io/NetEcho/**

It uses the same external English and Arabic locale files as the application. The default page is English; the `AR` control switches the complete page to RTL Arabic.

## Contact

Created by **balnaimi** — [bghub@balnaimi.com](mailto:bghub@balnaimi.com).

## License

[MIT](LICENSE) © 2026 balnaimi.
