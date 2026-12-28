import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { extractChangelogSection } from '../scripts/changelog.mjs'

const changelog = readFileSync(path.join(process.cwd(), 'CHANGELOG.md'), 'utf8')

describe('changelog sections', () => {
  it('extracts a released version without link definitions', () => {
    const section = extractChangelogSection(changelog, '1.0.0')
    expect(section).toContain('### Added')
    expect(section).toContain('NetEcho 1.0.0')
    expect(section).not.toContain('[Unreleased]:')
    expect(section).not.toContain('[1.0.0]:')
  })

  it('returns null for unknown versions', () => {
    expect(extractChangelogSection(changelog, '9.9.9')).toBeNull()
  })
})
