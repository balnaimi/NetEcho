import { APP_META } from '../shared/constants'
import type { UpdateInfo } from '../shared/types'

export type VersionTuple = [number, number, number]

export function parseVersion(value: string): VersionTuple | null {
  const match = String(value)
    .trim()
    .match(/^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/)
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

/**
 * Compare two semantic versions. Returns 1 when a is newer, -1 when older
 * and 0 when they are equal or cannot be parsed.
 */
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a)
  const right = parseVersion(b)
  if (!left || !right) return 0
  for (let index = 0; index < 3; index += 1) {
    const x = left[index] ?? 0
    const y = right[index] ?? 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

export interface GitHubRelease {
  tag_name?: unknown
  name?: unknown
  html_url?: unknown
  published_at?: unknown
  draft?: unknown
  prerelease?: unknown
  assets?: unknown
}

interface GitHubAsset {
  name?: unknown
  browser_download_url?: unknown
}

function githubAssetUrl(release: GitHubRelease, fallback: string): string {
  const assets = Array.isArray(release.assets) ? (release.assets as GitHubAsset[]) : []
  const appImage = assets.find(
    (asset) =>
      typeof asset.name === 'string' &&
      asset.name.toLowerCase().endsWith('.appimage') &&
      typeof asset.browser_download_url === 'string'
  )
  if (appImage && typeof appImage.browser_download_url === 'string') {
    return appImage.browser_download_url
  }
  return fallback
}

function safeUrl(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  try {
    const url = new URL(value)
    if (
      url.protocol === 'https:' &&
      url.hostname === 'github.com' &&
      url.pathname.startsWith(`/${APP_META.repository}/`)
    ) {
      return url.toString()
    }
  } catch {
    // Use the fallback for malformed URLs.
  }
  return fallback
}

export function updateInfoFromRelease(
  release: GitHubRelease | null,
  currentVersion: string
): UpdateInfo | null {
  if (!release || release.draft === true || release.prerelease === true) return null
  if (typeof release.tag_name !== 'string') return null
  const latest = parseVersion(release.tag_name)
  if (!latest) return null
  const latestVersion = latest.join('.')
  const sourceUrl = safeUrl(release.html_url, APP_META.releasesUrl)
  const assetUrl = safeUrl(githubAssetUrl(release, sourceUrl), sourceUrl)
  return {
    currentVersion,
    latestVersion,
    hasUpdate: compareVersions(latestVersion, currentVersion) > 0,
    name:
      typeof release.name === 'string' && release.name.trim()
        ? release.name
        : `NetEcho ${latestVersion}`,
    url: assetUrl,
    sourceUrl,
    publishedAt: typeof release.published_at === 'string' ? release.published_at : ''
  }
}
