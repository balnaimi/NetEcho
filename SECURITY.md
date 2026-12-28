# Security Policy

## Reporting a vulnerability

Please report security issues privately to **bghub@balnaimi.com**. Do not open a public issue with exploit details. Include:

- A short description of the issue.
- The affected version.
- Reproduction steps or a proof of concept.
- The impact you believe it has.

You can expect an initial response within five working days. This is a personal open-source project, so timelines are best effort. Please do not include real scan data, credentials or personal network details in a report.

## Supported versions

The latest release receives security fixes. Older releases may receive a patch when the fix is small and low risk.

## Scope

In scope:

- The Electron main process, preload bridge and IPC handlers.
- The React application and its local data handling.
- The public website and its translation loading.
- The release and CI workflows.
- Dependency and packaging configuration.

Out of scope:

- Vulnerabilities in third-party services such as GitHub.
- Reports that require physical access to an unlocked machine.
- Social engineering.
- Issues that only affect a developer's local environment and are not present in a release or site artifact.

## Design protections

NetEcho is built around a small trust boundary:

- The renderer is sandboxed with context isolation and no Node integration.
- The AppImage does not unconditionally disable Chromium's sandbox; the runtime falls back only when user namespaces are unavailable.
- The preload bridge exposes named operations only; it does not expose `ipcRenderer`.
- Runtime schemas validate settings, scan requests, stored history, devices, locale bundles, save requests and external URL input.
- Vendor lookup uses the bundled OUI database and makes no network request.
- Scheduled scans and desktop notifications run inside the local app process; there is no tray or background service.
- Wake-on-LAN sends a standard magic packet to local broadcast addresses only when the user requests it.
- External links are restricted to the project's GitHub repository, its Pages site and the contact address.
- Navigation and new-window creation are blocked unless the link passes the allowlist and is opened by the system browser.
- Production builds use a strict CSP and disable DevTools.
- Update assets must remain inside the NetEcho GitHub repository.
- The content guard rejects secrets, private key blocks, unexpected emails, legacy identifiers and Arabic text outside the Arabic locale file.
- CI runs tests, type checks, a production build, SBOM generation, an Electron smoke test, browser and Electron integration tests, and a high-severity dependency audit.

Scan results never leave the machine except when the user explicitly exports them. Update checks contact only the public GitHub Releases API. Release downloads include checksums, a CycloneDX SBOM and GitHub build provenance attestations that users can verify.

## Dependencies

Dependabot monitors npm and GitHub Actions. CodeQL analyzes the JavaScript and TypeScript sources. Secret scanning, push protection, Dependabot security updates and private vulnerability reporting are enabled for the public repository. The packaged app embeds third-party npm code and ships the `oui-data` vendor database; [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists the bundled packages and license texts, and each release includes a CycloneDX SBOM. Build tooling is pinned through `package-lock.json` and audited for high-severity issues.
