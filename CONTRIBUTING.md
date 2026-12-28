# Contributing to NetEcho

Thanks for helping improve NetEcho. The project is small on purpose: a focused desktop scanner, a static product site and a release process that stays readable.

## Ground rules

- Use English for code, comments, commit messages, documentation and workflows.
- Keep Arabic and any other translation strings only in locale files. The only Arabic file is `public/locales/ar.json`; both the app and site read it at runtime.
- Never commit tokens, credentials, private keys, personal scan data or real network captures.
- Follow the existing TypeScript strictness, Zod validation and error-handling patterns.
- Keep changes focused and add or update tests with the code.
- Contributions are accepted under the project license, GPL-3.0-or-later.

## Getting started

```bash
npm ci
npm run dev
npm run check
```

For the site:

```bash
npm run dev:site
```

The browser suite needs Playwright Chromium:

```bash
npx playwright install chromium
npm run test:e2e
npm run test:e2e:app
```

## Pull requests

1. Branch from `main`.
2. Add or update tests.
3. Run `npm run check`, `npm run test:e2e` and `npm run test:e2e:app` (the Electron test needs a display or `xvfb-run`).
4. Add a `[Unreleased]` entry in `CHANGELOG.md`.
5. Bump the version by the size of the change. Do not combine unrelated changes into one release.
6. Describe the testing you performed and mention any platform-specific behavior.

Please avoid screenshots or logs containing real IP addresses, hostnames, MAC addresses or open ports from a private network. The repository's documentation screenshots use synthetic lab data.

## Versioning policy

Every change to the application is released as a new semantic version:

| Change                                                    | Version |
| --------------------------------------------------------- | ------- |
| Breaking storage, IPC, platform or core behavior          | Major   |
| New user-visible feature or meaningful improvement        | Minor   |
| Fix, copy change, dependency, docs or small visual polish | Patch   |

Maintainers release with:

```bash
npm run release:patch
npm run release:minor
npm run release:major
```

Preview a release without writing files:

```bash
npm run release:minor -- --dry-run
```

The release command requires a clean working tree and a non-empty `[Unreleased]` section. It creates the version commit and tag, then pushes the branch and tag. GitHub Actions builds and publishes the release. The website deploys from the matching main commit.

When a release adds or changes a major feature, also refresh `site.release.highlights` in both locale files so the website's changelog card describes the new version.

If a change adds or updates a bundled runtime dependency, run `npm run notices` to regenerate `THIRD_PARTY_NOTICES.md`, and check the SBOM with `npm run sbom`.

## Commit style

Conventional commits are preferred:

```text
feat: add an export action
fix: keep the active page when the window is resized
docs: explain the release process
chore: update dependencies
```

## Security

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Do not include exploit details in a public issue.
