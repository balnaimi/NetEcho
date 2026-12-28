import { APP_META } from '../shared/constants'

export function isAllowedExternalUrl(raw: string): boolean {
  if (typeof raw !== 'string' || raw.length > 2048) return false
  try {
    const url = new URL(raw)
    if (url.protocol === 'mailto:') {
      return url.href === `mailto:${APP_META.contactEmail}`
    }
    if (url.protocol !== 'https:') return false
    if (url.hostname === 'github.com') {
      return (
        url.pathname === `/${APP_META.repository}` ||
        url.pathname.startsWith(`/${APP_META.repository}/`)
      )
    }
    if (url.hostname === 'balnaimi.github.io') {
      return url.pathname === '/NetEcho' || url.pathname.startsWith('/NetEcho/')
    }
    return false
  } catch {
    return false
  }
}

export function contentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'none'"
  ].join('; ')
}
