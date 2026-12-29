# Architecture

NetEcho is a Linux desktop application plus a static public website. Both load their interface strings from the same external locale files.

```text
┌─────────────────────────────┐        ┌───────────────────────────────┐
│ Electron renderer           │        │ Electron main process         │
│ React 19 + TypeScript       │◀──────▶│ IPC with Zod-validated input  │
│ sandboxed, no Node          │  IPC   │ scanner / storage / updates   │
└─────────────────────────────┘        └───────────────┬───────────────┘
                                                       │
                            ┌──────────────────────────┼─────────────────────────┐
                            │                          │                         │
                    localhost network          local user-data             GitHub Releases
                    ICMP + TCP probes          settings/history/devices    update metadata

┌─────────────────────────────┐        ┌───────────────────────────────┐
│ Website (Vite + React)      │        │ public/locales/*.json         │
│ GitHub Pages, /NetEcho/     │◀──────▶│ en.json · ar.json             │
└─────────────────────────────┘  fetch └───────────────────────────────┘
```

## Desktop processes

- **Main process** — owns the window, single-instance lock, data files, scan service, scheduler, OUI database, Wake-on-LAN sender, update checker, native save dialog and external links.
- **Preload** — exposes a narrow, typed API on `window.api` via `contextBridge`; no `ipcRenderer`, Node modules or filesystem access reach the renderer.
- **Renderer** — React 19, interpreted from `out/renderer`; no Node integration, sandbox enabled, navigation handled in main.

The main process sets the native theme source from the persisted theme preference before opening the window. Production windows disable DevTools. In smoke-test mode the renderer reports readiness after its locale bundle has loaded and the first screen is ready to render.

## Workspace modes

`uiMode` is a validated settings field whose default is `simple` for new and migrated profiles. Both modes run inside the same providers so they can share one source of truth:

- `App` reads the persisted mode and renders either `SimpleShell` or the sidebar-based `Shell`. Both top bars include the same `ModeSwitch`, language switch and theme control.
- `SimpleShell` has no sidebar or navigation. `QuickScanPage` exposes one primary action and a concise list of responsive devices; it highlights the default-route range and shows no probe settings, MAC addresses, port lists, labels, history or exports.
- `ScanContext` owns scan status, progress, results, the last scanned range and device-library changes for both modes. `startQuickScan()` reads the default-route interface range, mirrors it into the shared scan form and runs the same `scan:start` pipeline that Advanced uses.
- `ModeSwitch` persists the choice through the settings update IPC. Changing mode does not cancel an active scan or discard results; a scan continues across shells and updates the shared device ledger and history.

Simple mode hides advanced information rather than deleting it. Switching to Advanced reveals the same results, devices, history and schedules.

## Scan pipeline

1. The renderer requests network interfaces. Main returns external IPv4 and non-link-local IPv6 interfaces, their CIDR ranges and the default-route interface.
   In Simple mode, `startQuickScan()` selects the default-route interface and uses its range for this request.
2. `scan:start` receives a narrow request and validates it with `scanRequestSchema`.
3. `ScanService` normalizes the IP range, rejects mixed IPv4/IPv6 endpoints and ranges over 65,536 hosts, and allows only one active scan.
4. `scanRange` runs a worker pool of host probes. Each host runs ping and a bounded number of TCP probes; probes respect an `AbortSignal`.
5. Progress is batched in main and emitted as `scan:progress` events. The renderer replaces the live list with the final sorted result when the invocation resolves.
6. On completion or cancellation, the scan service enriches results with ARP MACs (IPv4), neighbor-table MACs (IPv6), local OUI vendor names and optional reverse DNS hostnames.
7. The service compares the online results with the existing ledger, records newly discovered addresses, merges responsive devices into the ledger and adds a history entry.
8. The summary returns to the renderer with the scan id, range, results, timing, cancellation flag and history id.

The renderer never persists scan results itself. This keeps data consistent if the page is unmounted while a scan is running.

## Scheduling

`ScanScheduler` owns a single timer and shares the scan service slot with manual scans. The saved schedule is validated when the app starts or the schedule settings change. A valid schedule arms a timer for the configured interval; an invalid range is reported through the schedule status instead of creating a timer.

The scheduler runs only while the app process is alive. There is no tray icon, autostart entry or background service. Each completed run emits `library:changed` to all renderer windows. When the run produced new addresses and notifications are enabled, main also displays a desktop notification. If a manual scan is already active when the timer fires, the service returns `SCAN_BUSY`, the scheduler records that error and arms the next interval.

## Data

Data lives in Electron's per-user application data folder:

- `settings.json` — validated settings with English defaults, including the workspace mode and schedule preferences.
- `history.json` — newest-first scan history, capped at 100 entries; only online results are stored per scan.
- `devices.json` — cumulative device ledger, capped at 5,000 entries, updated by IP address. New fields (vendor, label, notes) default to empty strings when older files are read.

`SettingsStore` and `JsonStore` write to temporary files with user-only permissions and rename them into place. Corrupt or schema-invalid files are ignored safely. Settings and device files written by 1.0.0 remain readable through schema defaults.

## IPC surface

The preload API contains only these operations:

- App state, renderer-ready signal, settings update.
- Locale bundle load for a whitelisted language.
- Update check.
- Interface list, scan start/cancel, scan progress and scheduled-scan library events.
- History list/delete/clear.
- Device list/clear, metadata updates (label and notes) and Wake-on-LAN requests.
- Schedule status and settings updates that refresh the scheduler.
- Save text through a native dialog; copy text to the clipboard.
- Open an allowlisted external URL; open the data folder.

`src/shared/schemas.ts` defines the runtime shapes for settings, scan requests, results, stored history, devices, locale bundles, save requests and external URL input.

## Localization

Both interface languages are external resources:

- `public/locales/en.json` — default English strings.
- `public/locales/ar.json` — Arabic strings and RTL interface copy.

The desktop packager copies `public/locales` to `resources/locales`, outside the asar archive. The renderer loads a bundle through `locale:load`; the app never imports the Arabic file into its JavaScript. The website fetches `/locales/<language>.json` relative to the page, loads English first, and only fetches Arabic when needed.

The renderer initializes i18next with no embedded resources. On boot it reads the persisted language, loads the matching bundle, adds it at runtime and sets `lang`/`dir`. Language switching through the top bar or Settings loads and validates the new bundle before persisting the choice. The user guide is rendered from a localized section array in the same files, and main reads notification copy from a `notifications` section.

## Security model

- Context isolation, sandbox, no Node integration, disabled webviews.
- Denied permission requests and checks.
- Navigation and new-window requests are blocked unless the target is allowlisted; allowed external URLs open in the system browser.
- Production CSP restricts scripts, styles, images, fonts and connections to the app origin.
- Settings, scan requests, stored data and saved text use runtime schemas or explicit limits.
- External URLs are resolved against GitHub/Pages paths, and update asset URLs must remain inside the NetEcho repository.
- Devtools are disabled in packaged builds.
- The AppImage uses electron-builder's static runtime toolset so the desktop entry does not launch Chromium with an unconditional `--no-sandbox` flag; the runtime only falls back when user namespaces are unavailable.
- Vendor lookup uses the bundled OUI database; no manufacturer lookup leaves the machine.
- Wake-on-LAN sends a standard magic packet to local broadcast addresses only when the user requests it.
- Scheduled scans, library events and desktop notifications run inside the local app process.
- Release assets are accompanied by a CycloneDX SBOM and GitHub build provenance attestations.
- The content guard scans visible files for Arabic outside the Arabic locale, legacy identifiers, unexpected emails, private keys and token-like strings.

## Website

`site/` is a Vite + React application with a relative base so it works on the project Pages URL. It imports the shared app metadata constants for links and versioning, loads its own fonts, and fetches translation bundles from the copied `public/locales` directory. The site has its own production CSP injection. Release cards document the new features, the download card links the checksum and SBOM assets and shows a verification command, and the FAQ explains the Simple/Advanced modes, scheduling and IPv6 limits.

## Release flow

1. A change adds an entry under `[Unreleased]` in `CHANGELOG.md`.
2. `npm run release:patch|minor|major` moves those notes into a dated version, updates `package.json` and the lockfile, commits, creates an annotated `v*` tag and pushes.
3. The tag triggers **Release**: validation, checks, AppImage packaging, checksum and SBOM generation, build provenance attestation, and GitHub Release publication of the AppImage, `SHA256SUMS.txt` and `sbom.cdx.json`.
4. The matching main-branch push triggers **Pages** with the new version embedded in the website.

CI runs on main and pull requests. CodeQL runs on main, pull requests and a weekly schedule. Dependabot proposes updates for npm and GitHub Actions.

## Failure handling

- A missing locale falls back to English when available; otherwise the app displays a fatal startup message.
- A failed update check is shown only in Settings; the sidebar notice appears only for a verified newer release.
- A failed history or device read returns empty lists; a corrupt settings file falls back to defaults.
- A schedule with an invalid or mixed-family range is reported through the schedule status and does not arm a timer.
- A scheduled scan that meets a manual scan records `SCAN_BUSY` and waits for the next interval.
- A missing or unreadable OUI file simply yields no manufacturer names.
- Wake-on-LAN returns distinct errors for a missing device, a missing MAC address and a send failure.
- Desktop notifications are skipped when unsupported and may be muted by the operating system.
- A scan can be cancelled at any time. Workers stop scheduling hosts, active probes are aborted and the partial result is saved as an interrupted history entry.
- Save cancellation is not an error. Write failures show a translated error toast.
