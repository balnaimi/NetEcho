import { describe, expect, it } from 'vitest'
import { contentSecurityPolicy, isAllowedExternalUrl } from '../src/main/security'

describe('external URL policy', () => {
  it('allows NetEcho repositories and release downloads', () => {
    expect(isAllowedExternalUrl('https://github.com/balnaimi/NetEcho')).toBe(true)
    expect(
      isAllowedExternalUrl(
        'https://github.com/balnaimi/NetEcho/releases/download/v1.0.0/NetEcho-1.0.0.AppImage'
      )
    ).toBe(true)
    expect(isAllowedExternalUrl('https://balnaimi.github.io/NetEcho/')).toBe(true)
    expect(isAllowedExternalUrl('mailto:bghub@balnaimi.com')).toBe(true)
  })

  it('blocks other origins, paths and protocols', () => {
    expect(isAllowedExternalUrl('https://github.com/other/project')).toBe(false)
    expect(isAllowedExternalUrl('https://github.com/balnaimi')).toBe(false)
    expect(isAllowedExternalUrl('http://github.com/balnaimi/NetEcho')).toBe(false)
    expect(isAllowedExternalUrl('javascript:alert(1)')).toBe(false)
    expect(
      isAllowedExternalUrl('https://example.com/?next=https://github.com/balnaimi/NetEcho')
    ).toBe(false)
    expect(isAllowedExternalUrl('mailto:someone@example.com')).toBe(false)
  })

  it('ships a restrictive content security policy', () => {
    const policy = contentSecurityPolicy()
    expect(policy).toContain("default-src 'self'")
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("base-uri 'none'")
    expect(policy).toContain("connect-src 'self'")
    expect(policy).not.toContain('unsafe-eval')
  })
})
