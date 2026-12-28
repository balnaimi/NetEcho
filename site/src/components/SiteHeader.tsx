import * as Dialog from '@radix-ui/react-dialog'
import { Download, Menu, Moon, Sun, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { APP_VERSION, DOWNLOAD_URL, REPOSITORY_URL } from '../config'
import type { SiteLanguage } from '../i18n'
import { GitHubIcon } from './GitHubIcon'

const NAV_ITEMS = [
  { id: 'features', labelKey: 'site.nav.features' },
  { id: 'preview', labelKey: 'site.nav.preview' },
  { id: 'how', labelKey: 'site.nav.how' },
  { id: 'download', labelKey: 'site.nav.download' },
  { id: 'faq', labelKey: 'site.nav.faq' }
] as const

interface SiteHeaderProps {
  language: SiteLanguage
  switching: boolean
  onLanguage: (language: SiteLanguage) => Promise<void>
  isDark: boolean
  onToggleTheme: () => void
}

export function SiteHeader({
  language,
  switching,
  onLanguage,
  isDark,
  onToggleTheme
}: SiteHeaderProps): React.ReactNode {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="site-header">
      <div className="site-container site-header__inner">
        <a href="#top" className="site-brand" aria-label={t('site.nav.home')}>
          <img src="./logo-mark.svg" alt="" width="34" height="34" />
          <span>NetEcho</span>
        </a>

        <nav className="site-nav" aria-label={t('site.nav.label')}>
          {NAV_ITEMS.map((item) => (
            <a key={item.id} href={`#${item.id}`}>
              {t(item.labelKey)}
            </a>
          ))}
        </nav>

        <div className="site-header__actions">
          <div className="site-language-switch" role="group" aria-label={t('site.language.switch')}>
            {(['en', 'ar'] as SiteLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                className={language === code ? 'is-active' : undefined}
                onClick={() => void onLanguage(code)}
                aria-pressed={language === code}
                title={t(`language.${code}`)}
                disabled={switching}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="site-icon-button"
            onClick={onToggleTheme}
            aria-label={t('site.theme.toggle')}
            title={t('site.theme.toggle')}
          >
            {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <a
            className="site-icon-button site-header__github"
            href={REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={t('site.nav.github')}
            title={t('site.nav.github')}
          >
            <GitHubIcon size={18} />
          </a>
          <a className="cta cta--primary cta--small site-header__download" href={DOWNLOAD_URL}>
            <Download size={15} aria-hidden="true" />
            {t('site.nav.download')}
          </a>
          <button
            type="button"
            className="site-icon-button site-header__menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label={t('site.nav.menu')}
            title={t('site.nav.menu')}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="mobile-overlay" />
          <Dialog.Content className="mobile-drawer">
            <div className="mobile-drawer__head">
              <span className="site-brand">
                <img src="./logo-mark.svg" alt="" width="30" height="30" />
                <span>NetEcho</span>
              </span>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="site-icon-button"
                  aria-label={t('site.nav.closeMenu')}
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>
            <div>
              <Dialog.Title className="mobile-drawer__title">
                {t('site.nav.mobileTitle')}
              </Dialog.Title>
              <Dialog.Description className="mobile-drawer__description">
                {t('site.nav.mobileDescription')}
              </Dialog.Description>
            </div>
            <nav className="mobile-nav" aria-label={t('site.nav.label')}>
              {NAV_ITEMS.map((item) => (
                <a key={item.id} href={`#${item.id}`} onClick={() => setMenuOpen(false)}>
                  {t(item.labelKey)}
                </a>
              ))}
            </nav>
            <div className="mobile-drawer__foot">
              <a className="cta cta--primary" href={DOWNLOAD_URL}>
                <Download size={16} aria-hidden="true" />
                {t('site.actions.download')}
              </a>
              <a
                className="cta cta--secondary"
                href={REPOSITORY_URL}
                target="_blank"
                rel="noreferrer"
              >
                <GitHubIcon size={16} />
                {t('site.actions.github')}
              </a>
              <span className="mobile-drawer__version">
                {t('site.footer.version', { version: APP_VERSION })}
              </span>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </header>
  )
}
