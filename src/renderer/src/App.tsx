import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Toaster } from 'sonner'
import type { AppState, LocaleBundle } from '../../shared/types'
import { BootScreen } from './components/BootScreen'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { AppProvider, useApp } from './context/AppContext'
import { ScanProvider } from './context/ScanContext'
import i18n, { i18nReady, addLocaleBundle, applyDocumentLanguage } from './i18n'
import type { Page } from './lib/routes'
import { AboutPage } from './pages/AboutPage'
import { DevicesPage } from './pages/DevicesPage'
import { GuidePage } from './pages/GuidePage'
import { HistoryPage } from './pages/HistoryPage'
import { ScannerPage } from './pages/ScannerPage'
import { SettingsPage } from './pages/SettingsPage'

function Shell(): React.ReactNode {
  const [page, setPage] = useState<Page>('scan')
  const { isDark, state } = useApp()
  const { t } = useTranslation()
  const contentRef = useRef<HTMLElement>(null)

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 })
  }, [page])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t('common.skipToContent')}
      </a>
      <Sidebar page={page} onNavigate={setPage} />
      <div className="app-main">
        <Topbar page={page} onOpenGuide={() => setPage('guide')} />
        <main className="app-content" id="main-content" ref={contentRef}>
          {page === 'scan' && <ScannerPage onOpenSettings={() => setPage('settings')} />}
          {page === 'devices' && <DevicesPage onOpenScanner={() => setPage('scan')} />}
          {page === 'history' && <HistoryPage onOpenScanner={() => setPage('scan')} />}
          {page === 'settings' && <SettingsPage />}
          {page === 'guide' && (
            <GuidePage
              onOpenScanner={() => setPage('scan')}
              onOpenSettings={() => setPage('settings')}
            />
          )}
          {page === 'about' && <AboutPage />}
        </main>
      </div>
      <Toaster
        theme={isDark ? 'dark' : 'light'}
        position="bottom-center"
        richColors
        closeButton
        toastOptions={{ duration: 3200 }}
      />
      <span className="sr-only" data-app-version={state.version} />
    </div>
  )
}

export default function App(): React.ReactNode {
  const [state, setState] = useState<AppState | null>(null)
  const [fatal, setFatal] = useState(false)
  const readySent = useRef(false)

  useEffect(() => {
    let active = true
    const boot = async (): Promise<void> => {
      try {
        await i18nReady
        const loaded = await window.api.getState()
        let language = loaded.settings.language
        let bundle: LocaleBundle
        try {
          bundle = await window.api.loadLocale(language)
        } catch (error) {
          if (language === 'en') throw error
          language = 'en'
          bundle = await window.api.loadLocale('en')
        }
        addLocaleBundle(language, bundle)
        await i18n.changeLanguage(language)
        applyDocumentLanguage(language)
        let next = loaded
        if (language !== loaded.settings.language) {
          try {
            const settings = await window.api.updateSettings({ language })
            next = { ...loaded, settings }
          } catch {
            next = { ...loaded, settings: { ...loaded.settings, language } }
          }
        }
        if (!active) return
        setState(next)
      } catch {
        if (active) setFatal(true)
      }
    }
    void boot()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!state || readySent.current) return
    readySent.current = true
    window.api.rendererReady()
  }, [state])

  if (fatal) return <BootScreen fatal />
  if (!state) return <BootScreen />

  return (
    <AppProvider initialState={state}>
      <ScanProvider>
        <Shell />
      </ScanProvider>
    </AppProvider>
  )
}
