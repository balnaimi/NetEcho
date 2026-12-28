import { APP_META } from '../shared/constants'
import type { UpdateCheckResult, UpdateInfo } from '../shared/types'
import { updateInfoFromRelease, type GitHubRelease } from './version'

export async function checkForUpdates(
  currentVersion: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000
): Promise<UpdateCheckResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchImpl(APP_META.updateApiUrl, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': `NetEcho/${currentVersion}`
      },
      signal: controller.signal
    })
    if (response.status === 404) {
      const info: UpdateInfo = {
        currentVersion,
        latestVersion: currentVersion,
        hasUpdate: false,
        name: '',
        url: '',
        sourceUrl: '',
        publishedAt: ''
      }
      return { ok: true, info }
    }
    if (!response.ok) return { ok: false, code: 'UPDATE_CHECK_FAILED' }
    const payload = (await response.json()) as GitHubRelease | null
    const info = updateInfoFromRelease(payload, currentVersion)
    if (!info) return { ok: false, code: 'UPDATE_CHECK_FAILED' }
    return { ok: true, info }
  } catch {
    return { ok: false, code: 'UPDATE_CHECK_FAILED' }
  } finally {
    clearTimeout(timer)
  }
}
