export type SiteThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const SITE_THEME_KEY = 'nete-echo:site-theme'

export function readThemePreference(): SiteThemePreference {
  try {
    const saved = localStorage.getItem(SITE_THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Storage can be unavailable in private or locked-down contexts.
  }
  return 'system'
}

export function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function resolveTheme(preference: SiteThemePreference, prefersDark: boolean): ResolvedTheme {
  if (preference === 'system') return prefersDark ? 'dark' : 'light'
  return preference
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#07121f' : '#f5f9fe')
}

export function saveThemePreference(preference: SiteThemePreference): void {
  try {
    if (preference === 'system') localStorage.removeItem(SITE_THEME_KEY)
    else localStorage.setItem(SITE_THEME_KEY, preference)
  } catch {
    // The theme still applies for the current session.
  }
}
