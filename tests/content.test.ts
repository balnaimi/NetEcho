import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

describe('public repository content', () => {
  it('passes the visible-file content guard', () => {
    const output = execFileSync(process.execPath, ['scripts/check-content.mjs'], {
      cwd: process.cwd(),
      encoding: 'utf8'
    })
    expect(output).toContain('Content guard passed')
  }, 30_000)
})
