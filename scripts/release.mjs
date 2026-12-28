#!/usr/bin/env node
/**
 * Bumps the semantic version, moves the Unreleased changelog section into a
 * versioned section, commits, tags and pushes. Pushing a v* tag starts the
 * release workflow that builds the AppImage and publishes the GitHub Release.
 *
 * Usage: npm run release:patch | release:minor | release:major
 *        node scripts/release.mjs patch --dry-run --no-push
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { extractChangelogSection } from './changelog.mjs'

const root = process.cwd()
const args = process.argv.slice(2)
const kind = args.find((argument) => ['major', 'minor', 'patch'].includes(argument)) ?? 'patch'
const dryRun = args.includes('--dry-run')
const noPush = args.includes('--no-push')
const allowDirty = args.includes('--allow-dirty')

function fail(message) {
  console.error(message)
  process.exit(1)
}

function run(command, commandArgs, options = {}) {
  const capture = Boolean(options.capture)
  return execFileSync(command, commandArgs, {
    cwd: root,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit'
  })
}

function nextVersion(current, type) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(current)
  if (!match) fail(`package.json has an invalid semantic version: ${current}`)
  const [major, minor, patch] = [Number(match[1]), Number(match[2]), Number(match[3])]
  if (type === 'major') return `${major + 1}.0.0`
  if (type === 'minor') return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

function localDate(value = new Date()) {
  const pad = (part) => String(part).padStart(2, '0')
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

const pkgPath = path.join(root, 'package.json')
const lockPath = path.join(root, 'package-lock.json')
const changelogPath = path.join(root, 'CHANGELOG.md')
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
const current = pkg.version
const next = nextVersion(current, kind)
const tag = `v${next}`
const date = localDate()

const status = run('git', ['status', '--porcelain'], { capture: true }).trim()
if (status && !allowDirty) {
  fail('Working tree is not clean. Commit the change first, then run the release command.')
}

try {
  run('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`], { capture: true })
  fail(`Tag ${tag} already exists.`)
} catch {
  // The tag does not exist yet.
}

const changelog = readFileSync(changelogPath, 'utf8')
const marker = '## [Unreleased]'
const index = changelog.indexOf(marker)
if (index === -1) fail('CHANGELOG.md is missing the "## [Unreleased]" section.')

const markerEnd = index + marker.length
const tail = changelog.slice(markerEnd)
const nextHeader = tail.search(/\n## \[/)
const blog = nextHeader === -1 ? tail : tail.slice(0, nextHeader)
const content = blog.trim()
if (!content) {
  fail('Add your changes under "## [Unreleased]" before running the release command.')
}

const after = nextHeader === -1 ? '' : tail.slice(nextHeader)
const newTail = `\n\n## [${next}] - ${date}\n\n${content}\n${after}`
let nextChangelog = `${changelog.slice(0, markerEnd)}${newTail}`
nextChangelog = nextChangelog.replace(
  /^\[Unreleased\]:.*$/m,
  `[Unreleased]: https://github.com/balnaimi/NetEcho/compare/${tag}...HEAD`
)
if (!new RegExp(`^\\[${next}\\]:`, 'm').test(nextChangelog)) {
  nextChangelog = `${nextChangelog.trimEnd()}\n[${next}]: https://github.com/balnaimi/NetEcho/releases/tag/${tag}\n`
}

const lock = JSON.parse(readFileSync(lockPath, 'utf8'))
lock.version = next
if (lock.packages?.['']) lock.packages[''].version = next

if (extractChangelogSection(nextChangelog, next) !== content) {
  fail('Could not assemble the new changelog section.')
}

console.log(`NetEcho ${current} -> ${next} (${kind}) on ${date}`)

if (dryRun) {
  console.log('\n--- release notes preview ---\n')
  console.log(content)
  console.log('\nDry run only. No files were changed.')
  process.exit(0)
}

pkg.version = next
writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)
writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`)
writeFileSync(changelogPath, nextChangelog)

run('git', ['add', 'package.json', 'package-lock.json', 'CHANGELOG.md'])
run('git', ['commit', '-m', `chore(release): ${tag}`])
run('git', ['tag', '-a', tag, '-m', `NetEcho ${tag}`])
console.log(`Committed and tagged ${tag}.`)

if (noPush) {
  console.log('Push skipped (--no-push).')
  process.exit(0)
}

const hasRemote = run('git', ['remote'], { capture: true }).split('\n').includes('origin')
if (!hasRemote) {
  console.log('Push skipped: no origin remote is configured.')
  process.exit(0)
}

const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { capture: true }).trim()
run('git', ['push', 'origin', branch])
run('git', ['push', 'origin', tag])
console.log(`Pushed ${branch} and ${tag}. The release workflow is now building the AppImage.`)
