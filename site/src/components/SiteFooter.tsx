import { Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  APP_VERSION,
  CONTACT_EMAIL,
  ISSUES_URL,
  LICENSE_URL,
  RELEASES_URL,
  REPOSITORY_URL,
  SECURITY_URL
} from '../config'
import { GitHubIcon } from './GitHubIcon'

export function SiteFooter(): React.ReactNode {
  const { t } = useTranslation()
  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="site-footer__grid">
          <div className="site-footer__brand">
            <a href="#top" className="site-brand" aria-label={t('site.nav.home')}>
              <img src="./logo-mark.svg" alt="" width="34" height="34" />
              <span>NetEcho</span>
            </a>
            <p>{t('site.footer.blurb')}</p>
            <span className="footer-version">
              {t('site.footer.version', { version: APP_VERSION })}
            </span>
          </div>

          <div className="site-footer__column">
            <h2>{t('site.footer.product')}</h2>
            <a href="#features">{t('site.nav.features')}</a>
            <a href="#preview">{t('site.nav.preview')}</a>
            <a href="#download">{t('site.nav.download')}</a>
            <a href="#release">{t('site.nav.changelog')}</a>
          </div>

          <div className="site-footer__column">
            <h2>{t('site.footer.project')}</h2>
            <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
              <GitHubIcon size={14} />
              {t('site.actions.source')}
            </a>
            <a href={RELEASES_URL} target="_blank" rel="noreferrer">
              {t('site.actions.allReleases')}
            </a>
            <a href={ISSUES_URL} target="_blank" rel="noreferrer">
              {t('site.actions.issues')}
            </a>
            <a href={LICENSE_URL} target="_blank" rel="noreferrer">
              {t('site.actions.license')}
            </a>
          </div>

          <div className="site-footer__column">
            <h2>{t('site.footer.contact')}</h2>
            <a href={`mailto:${CONTACT_EMAIL}`}>
              <Mail size={14} aria-hidden="true" />
              {CONTACT_EMAIL}
            </a>
            <a href={SECURITY_URL} target="_blank" rel="noreferrer">
              {t('site.actions.security')}
            </a>
          </div>
        </div>
        <div className="site-footer__bottom">
          <span>{t('site.footer.copyright')}</span>
          <span>{t('site.footer.built')}</span>
        </div>
      </div>
    </footer>
  )
}
