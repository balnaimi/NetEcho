import { describe, expect, it, vi } from 'vitest'
import { compareVersions, parseVersion, updateInfoFromRelease } from '../src/main/version'
import { checkForUpdates } from '../src/main/updates'

describe('semantic versions', () => {
  it('parses three-part versions with an optional v prefix', () => {
    expect(parseVersion('v1.2.3')).toEqual([1, 2, 3])
    expect(parseVersion('2.10.0-beta.1')).toEqual([2, 10, 0])
    expect(parseVersion('1.2')).toBeNull()
    expect(parseVersion('next')).toBeNull()
  })

  it('orders numeric components', () => {
    expect(compareVersions('1.2.0', '1.1.9')).toBe(1)
    expect(compareVersions('1.2.0', '1.2.1')).toBe(-1)
    expect(compareVersions('v1.2.0', '1.2.0')).toBe(0)
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1)
    expect(compareVersions('invalid', '1.0.0')).toBe(0)
  })
})

describe('update metadata', () => {
  const release = {
    tag_name: 'v1.2.0',
    name: 'NetEcho 1.2.0',
    html_url: 'https://github.com/balnaimi/NetEcho/releases/tag/v1.2.0',
    published_at: '2026-12-01T12:00:00Z',
    draft: false,
    prerelease: false,
    assets: [
      {
        name: 'NetEcho-1.2.0.AppImage',
        browser_download_url:
          'https://github.com/balnaimi/NetEcho/releases/download/v1.2.0/NetEcho-1.2.0.AppImage'
      }
    ]
  }

  it('selects an AppImage asset and compares against the current build', () => {
    const info = updateInfoFromRelease(release, '1.1.0')
    expect(info).toMatchObject({
      currentVersion: '1.1.0',
      latestVersion: '1.2.0',
      hasUpdate: true,
      url: release.assets[0]?.browser_download_url
    })
    expect(updateInfoFromRelease(release, '1.2.0')?.hasUpdate).toBe(false)
  })

  it('ignores drafts, prereleases and malformed releases', () => {
    expect(updateInfoFromRelease({ ...release, draft: true }, '1.0.0')).toBeNull()
    expect(updateInfoFromRelease({ ...release, prerelease: true }, '1.0.0')).toBeNull()
    expect(updateInfoFromRelease({ ...release, tag_name: 'nightly' }, '1.0.0')).toBeNull()
  })

  it('refuses asset URLs outside the repository', () => {
    const info = updateInfoFromRelease(
      {
        ...release,
        assets: [
          {
            name: 'NetEcho.AppImage',
            browser_download_url: 'https://evil.example/NetEcho.AppImage'
          }
        ]
      },
      '1.0.0'
    )
    expect(info?.url).toContain('github.com/balnaimi/NetEcho/')
  })

  it('checks the GitHub API without exposing network errors', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(release), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
    ) as unknown as typeof fetch
    const result = await checkForUpdates('1.0.0', fetchMock, 100)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.info.latestVersion).toBe('1.2.0')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const missing = vi.fn(
      async () => new Response('{}', { status: 404 })
    ) as unknown as typeof fetch
    const noRelease = await checkForUpdates('1.0.0', missing)
    expect(noRelease).toEqual({
      ok: true,
      info: {
        currentVersion: '1.0.0',
        latestVersion: '1.0.0',
        hasUpdate: false,
        name: '',
        url: '',
        sourceUrl: '',
        publishedAt: ''
      }
    })

    const failing = vi.fn(
      async () => new Response('no', { status: 500 })
    ) as unknown as typeof fetch
    expect(await checkForUpdates('1.0.0', failing)).toEqual({
      ok: false,
      code: 'UPDATE_CHECK_FAILED'
    })
  })

  it('returns a failed result instead of throwing', async () => {
    const offline = vi.fn(async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    await expect(checkForUpdates('1.0.0', offline)).resolves.toEqual({
      ok: false,
      code: 'UPDATE_CHECK_FAILED'
    })
  })
})
