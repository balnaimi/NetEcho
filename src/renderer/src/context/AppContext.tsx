import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type {
  AppState,
  Language,
  Settings,
  SettingsPatch,
  ThemePreference,
  UpdateCheckResult,
  UpdateInfo
} from '../../../shared/types'
import i18n, { addLocaleBundle, applyDocumentLanguage } from '../i18n'

const DISMISSED_UPDATE_KEY = 'nete-echo:dismissed-update'

interface AppContextValue {
  state: AppState
  isDark: boolean
  update: UpdateInfo | null
  updateSettings: (patch: SettingsPatch) => Promise<Settings | null>
  changeLanguage: (language: Language) => Promise<boolean>
  cycleTheme: () => void
  openExternal: (url: string) => Promise<boolean>
  openDataFolder: () => Promise<void>
  checkForUpdates: () => Promise<UpdateCheckResult>
  dismissUpdate: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

function usePrefersDark(): boolean {
  const [prefersDark, setPrefersDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  )
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent): void => setPrefersDark(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  return prefersDark
}

const THEME_CYCLE: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system'
}

export function AppProvider({
  initialState,
  children
}: {
  initialState: AppState
  children: ReactNode
}): ReactNode {
  const { i18n: translation } = useTranslation()
  const [state, setState] = useState(initialState)
  const prefersDark = usePrefersDark()
  const [update, setUpdate] = useState<UpdateInfo | null>(null)
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DISMISSED_UPDATE_KEY)
    } catch {
      return null
    }
  })

  const isDark =
    state.settings.theme === 'dark' || (state.settings.theme === 'system' && prefersDark)

  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'
  }, [isDark])

  useEffect(() => {
    applyDocumentLanguage(state.settings.language)
  }, [state.settings.language, translation.resolvedLanguage])

  const updateSettings = useCallback(async (patch: SettingsPatch): Promise<Settings | null> => {
    try {
      const next = await window.api.updateSettings(patch)
      setState((previous) => ({ ...previous, settings: next }))
      return next
    } catch {
      toast.error(i18n.t('errors.SETTINGS_SAVE_FAILED'))
      return null
    }
  }, [])

  const changeLanguage = useCallback(
    async (language: Language): Promise<boolean> => {
      if (language === state.settings.language) return true
      try {
        const bundle = await window.api.loadLocale(language)
        let settings: Settings
        try {
          settings = await window.api.updateSettings({ language })
        } catch {
          toast.error(i18n.t('errors.SETTINGS_SAVE_FAILED'))
          return false
        }
        addLocaleBundle(language, bundle)
        await i18n.changeLanguage(language)
        applyDocumentLanguage(language)
        setState((previous) => ({ ...previous, settings }))
        toast.success(i18n.t('toast.languageChanged'))
        return true
      } catch {
        toast.error(i18n.t('errors.LOCALE_LOAD_FAILED'))
        return false
      }
    },
    [state.settings.language]
  )

  const cycleTheme = useCallback(() => {
    void updateSettings({ theme: THEME_CYCLE[state.settings.theme] })
  }, [state.settings.theme, updateSettings])

  const openExternal = useCallback(async (url: string): Promise<boolean> => {
    try {
      const opened = await window.api.openExternal(url)
      if (!opened) toast.error(i18n.t('errors.INVALID_EXTERNAL_URL'))
      return opened
    } catch {
      toast.error(i18n.t('errors.GENERIC'))
      return false
    }
  }, [])

  const openDataFolder = useCallback(async (): Promise<void> => {
    try {
      const opened = await window.api.openDataFolder()
      if (!opened) toast.error(i18n.t('errors.GENERIC'))
    } catch {
      toast.error(i18n.t('errors.GENERIC'))
    }
  }, [])

  const checkForUpdates = useCallback(async (): Promise<UpdateCheckResult> => {
    const result = await window.api.checkForUpdates()
    if (result.ok && result.info.hasUpdate) {
      setUpdate(result.info)
    } else if (result.ok) {
      setUpdate(null)
    }
    return result
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkForUpdates()
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [checkForUpdates])

  const dismissUpdate = useCallback((): void => {
    if (!update) return
    try {
      localStorage.setItem(DISMISSED_UPDATE_KEY, update.latestVersion)
    } catch {
      // Dismissing still works for the current session without storage.
    }
    setDismissedVersion(update.latestVersion)
  }, [update])

  const visibleUpdate = useMemo(
    () => (update && update.hasUpdate && update.latestVersion !== dismissedVersion ? update : null),
    [dismissedVersion, update]
  )

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      isDark,
      update: visibleUpdate,
      updateSettings,
      changeLanguage,
      cycleTheme,
      openExternal,
      openDataFolder,
      checkForUpdates,
      dismissUpdate
    }),
    [
      state,
      isDark,
      visibleUpdate,
      updateSettings,
      changeLanguage,
      cycleTheme,
      openExternal,
      openDataFolder,
      checkForUpdates,
      dismissUpdate
    ]
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}
