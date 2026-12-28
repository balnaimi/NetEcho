#!/usr/bin/env node
/**
 * Prints the CHANGELOG section for a release tag. Also verifies that the tag
 * matches package.json and that the section exists.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { extractChangelogSection } from './changelog.mjs'

const root = process.cwd()
const requested = process.argv[2]
if (!requested) {
  console.error('Usage: node scripts/release-notes.mjs <vX.Y.Z>')
  process.exit(1)
}

const version = requested.replace(/^v/i, '')
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Invalid semantic version: ${requested}`)
  process.exit(1)
}

const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
if (pkg.version !== version) {
  console.error(`Tag ${requested} does not match package.json version ${pkg.version}`)
  process.exit(1)
}

const changelog = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')
const section = extractChangelogSection(changelog, version)
if (!section) {
  console.error(`CHANGELOG.md has no section for ${version}`)
  process.exit(1)
}

process.stdout.write(`${section}\n`)
