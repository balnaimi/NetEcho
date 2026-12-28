#!/usr/bin/env node
/**
 * Generates THIRD_PARTY_NOTICES.md from the licenses of the npm packages that
 * are bundled into the desktop application and website. The runtime
 * dependency graph is walked from the packages imported by the application.
 *
 * Run with: npm run notices
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const runtimeRoots = [
  'react',
  'react-dom',
  'i18next',
  'react-i18next',
  'lucide-react',
  'sonner',
  'zod',
  '@radix-ui/react-alert-dialog',
  '@radix-ui/react-dialog',
  '@radix-ui/react-dropdown-menu',
  '@radix-ui/react-switch',
  '@fontsource-variable/manrope',
  '@fontsource-variable/noto-sans-arabic',
  '@fontsource-variable/space-grotesk',
  'oui-data'
]

function packageDirectory(name) {
  return path.join(root, 'node_modules', name)
}

function readPackage(name) {
  const directory = packageDirectory(name)
  const manifestPath = path.join(directory, 'package.json')
  if (!existsSync(manifestPath)) {
    throw new Error(`Missing runtime dependency: ${name}`)
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const licenseFiles = readdirSync(directory)
    .filter((entry) => /^(licen[cs]e|copying)(\.|$)/i.test(entry))
    .sort()
  const licenseText = licenseFiles
    .map((entry) => readFileSync(path.join(directory, entry), 'utf8'))
    .join('\n\n')
    .replace(/\r\n/g, '\n')
    .trim()
  return {
    name,
    version: manifest.version,
    license: manifest.license ?? 'UNKNOWN',
    repository:
      typeof manifest.repository === 'string'
        ? manifest.repository
        : (manifest.repository?.url ?? ''),
    licenseText
  }
}

const packages = new Map()
function visit(name) {
  if (packages.has(name)) return
  const pkg = readPackage(name)
  packages.set(name, pkg)
  const manifest = JSON.parse(
    readFileSync(path.join(packageDirectory(name), 'package.json'), 'utf8')
  )
  for (const dependency of Object.keys(manifest.dependencies ?? {})) visit(dependency)
}
for (const name of runtimeRoots) visit(name)

const inventory = [...packages.values()].sort((left, right) => left.name.localeCompare(right.name))

const groups = new Map()
for (const pkg of inventory) {
  const key = pkg.licenseText || 'MISSING'
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(pkg)
}
const licenseGroups = [...groups.values()].sort((left, right) =>
  (left[0]?.name ?? '').localeCompare(right[0]?.name ?? '')
)

function fenceFor(text) {
  let fence = '```'
  while (text.includes(fence)) fence += '`'
  return fence
}

function codeBlock(text) {
  const fence = fenceFor(text)
  return `${fence}text\n${text}\n${fence}`
}

const electronLicense = readFileSync(
  path.join(root, 'node_modules', 'electron', 'dist', 'LICENSE'),
  'utf8'
)
  .replace(/\r\n/g, '\n')
  .trim()

const lines = []
lines.push('# Third-party notices')
lines.push('')
lines.push(
  'NetEcho — local network scanner',
  '',
  'Copyright (C) 2026 balnaimi <bghub@balnaimi.com>',
  '',
  'NetEcho is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. See [NOTICE.md](NOTICE.md) for the project copyright and GPL-3.0-or-later notice and [LICENSE](LICENSE) for the full license text.',
  '',
  'This file lists the third-party components distributed with the NetEcho desktop application and website. The CycloneDX SBOM published with each release lists the complete npm dependency graph, including build tools that are not shipped.',
  '',
  'The local vendor database shipped as `resources/oui.json` comes from `oui-data` and is used under the BSD-2-Clause license. Its license is reproduced with the other npm packages below.'
)
lines.push('')
lines.push('## Electron and Chromium')
lines.push('')
lines.push(
  'NetEcho runs on Electron, which embeds Chromium and Node.js. Electron is distributed under the MIT license below. Chromium and its third-party components are covered by the notices in `LICENSES.chromium.html`, which is distributed with the application in the AppImage root alongside `LICENSE.electron.txt`.'
)
lines.push('')
lines.push('Electron: https://github.com/electron/electron')
lines.push('Chromium: https://www.chromium.org/')
lines.push('')
lines.push(codeBlock(electronLicense))
lines.push('')
lines.push('## Bundled npm packages')
lines.push('')
lines.push(
  'The following packages are bundled into the NetEcho desktop application and website. Versions match the locked build used for this release.'
)
lines.push('')
lines.push('| Package | Version | License |')
lines.push('| --- | --- | --- |')
for (const pkg of inventory) {
  lines.push(`| \`${pkg.name}\` | ${pkg.version} | ${pkg.license} |`)
}
lines.push('')
lines.push('### License texts')
lines.push('')

let groupNumber = 0
for (const group of licenseGroups) {
  if (!group.length) continue
  const first = group[0]
  if (!first) continue
  groupNumber += 1
  const others = group.length - 1
  const heading =
    others === 0
      ? `${first.license} — ${first.name}`
      : `${first.license} — ${first.name} and ${others} related ${others === 1 ? 'package' : 'packages'}`
  lines.push(`#### ${groupNumber}. ${heading}`)
  lines.push('')
  lines.push(`Applies to: ${group.map((pkg) => `\`${pkg.name}@${pkg.version}\``).join(', ')}.`)
  lines.push('')
  const text =
    first.licenseText ||
    `No license file was found in the ${first.name} package. See its repository for the applicable license.`
  lines.push(codeBlock(text))
  lines.push('')
}

const output = `${lines.join('\n').trimEnd()}\n`
writeFileSync(path.join(root, 'THIRD_PARTY_NOTICES.md'), output)
console.log(
  `Generated THIRD_PARTY_NOTICES.md for ${inventory.length} bundled packages and ${licenseGroups.length} license texts.`
)
