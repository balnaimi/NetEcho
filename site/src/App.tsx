import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileArchive,
  GraduationCap,
  History,
  Languages,
  MonitorSmartphone,
  Network,
  Power,
  Radar,
  ShieldCheck,
  Sparkles,
  Tag,
  Terminal
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { I18nextProvider, useTranslation } from 'react-i18next'
import { Toaster, toast } from 'sonner'
import {
  APP_VERSION,
  CHECKSUMS_URL,
  DOWNLOAD_URL,
  RELEASE_URL,
  RELEASES_URL,
  REPOSITORY_URL,
  SBOM_URL
} from './config'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'
import { SignalScene } from './components/SignalScene'
import {
  applySiteDocumentLanguage,
  changeSiteLanguage,
  initializeSiteI18n,
  readLanguagePreference,
  saveLanguagePreference,
  siteI18n,
  type SiteLanguage
} from './i18n'
import {
  applyTheme,
  readThemePreference,
  resolveTheme,
  saveThemePreference,
  systemPrefersDark,
  type SiteThemePreference
} from './theme'

interface TrustItem {
  value: string
  label: string
}

interface FeatureItem {
  tag: string
  title: string
  body: string
}

interface StepItem {
  number: string
  title: string
  body: string
}

interface FaqItem {
  question: string
  answer: string
}

type Phase = 'loading' | 'ready' | 'error'

const FEATURE_ICONS = [
  Radar,
  Sparkles,
  MonitorSmartphone,
  History,
  Languages,
  ShieldCheck,
  CalendarClock,
  Tag,
  Network,
  Power,
  BadgeCheck,
  BookOpen
]

function LoadingScreen({
  error,
  onRetry
}: {
  error: boolean
  onRetry: () => void
}): React.ReactNode {
  return (
    <div className="site-loading" role={error ? 'alert' : 'status'}>
      <img src="./logo-mark.svg" alt="" width="58" height="58" />
      {error ? (
        <>
          <h1>NetEcho could not load.</h1>
          <p>The page could not read its locale file. Please refresh and try again.</p>
          <button type="button" className="cta cta--secondary cta--small" onClick={onRetry}>
            Try again
          </button>
        </>
      ) : (
        <span className="site-loading__spinner" aria-hidden="true" />
      )}
    </div>
  )
}

function SitePage({
  language,
  switching,
  onLanguage,
  isDark,
  onToggleTheme
}: {
  language: SiteLanguage
  switching: boolean
  onLanguage: (language: SiteLanguage) => Promise<void>
  isDark: boolean
  onToggleTheme: () => void
}): React.ReactNode {
  const { t } = useTranslation()
  const heroPoints = t('site.hero.points', { returnObjects: true }) as string[]
  const trust = t('site.trust', { returnObjects: true }) as TrustItem[]
  const features = t('site.features.items', { returnObjects: true }) as FeatureItem[]
  const previewBullets = t('site.preview.bullets', { returnObjects: true }) as string[]
  const steps = t('site.how.steps', { returnObjects: true }) as StepItem[]
  const requirements = t('site.download.requirements', { returnObjects: true }) as string[]
  const highlights = t('site.release.highlights', { returnObjects: true }) as string[]
  const faqs = t('site.faq.items', { returnObjects: true }) as FaqItem[]
  const command = t('site.download.command', { version: APP_VERSION })
  const verifyCommand = t('site.download.verifyCommand', { version: APP_VERSION })

  return (
    <>
      <a className="skip-link" href="#main">
        {t('site.nav.skip')}
      </a>
      <SiteHeader
        language={language}
        switching={switching}
        onLanguage={onLanguage}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
      />

      <main id="main">
        <section className="hero" id="top">
          <div className="hero__aura hero__aura--one" aria-hidden="true" />
          <div className="hero__aura hero__aura--two" aria-hidden="true" />
          <div className="site-container hero__grid">
            <div className="hero__copy">
              <span className="site-eyebrow">
                <span className="site-eyebrow__dot" />
                {t('site.hero.eyebrow')}
              </span>
              <h1 className="hero__title">
                <span>{t('site.hero.titleLine1')}</span>
                <span className="gradient-text">{t('site.hero.titleLine2')}</span>
              </h1>
              <p className="hero__subtitle">{t('site.hero.subtitle')}</p>
              <p className="hero__personal">
                <GraduationCap size={14} aria-hidden="true" />
                {t('site.hero.personal')}
              </p>
              <div className="hero__actions">
                <a className="cta cta--primary cta--large" href={DOWNLOAD_URL}>
                  <Download size={18} aria-hidden="true" />
                  {t('site.hero.primary', { version: APP_VERSION })}
                </a>
                <a
                  className="cta cta--secondary cta--large"
                  href={REPOSITORY_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('site.hero.secondary')}
                  <ArrowUpRight size={17} aria-hidden="true" />
                </a>
              </div>
              <ul className="hero__points">
                {heroPoints.map((point) => (
                  <li key={point}>
                    <Check size={14} aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
            <SignalScene />
          </div>
        </section>

        <section className="trust-band" aria-label={t('site.trustLabel')}>
          <div className="site-container">
            <dl className="trust-grid">
              {trust.map((item) => (
                <div key={item.label} className="trust-item">
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="section features-section" id="features">
          <div className="site-container">
            <div className="section-heading section-heading--center">
              <span className="site-eyebrow">
                <span className="site-eyebrow__dot" />
                {t('site.features.eyebrow')}
              </span>
              <h2>{t('site.features.title')}</h2>
              <p>{t('site.features.subtitle')}</p>
            </div>
            <div className="feature-grid">
              {features.map((feature, index) => {
                const Icon = FEATURE_ICONS[index] ?? Radar
                return (
                  <article key={feature.tag} className="feature-card">
                    <div className="feature-card__top">
                      <span className="feature-card__icon" aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <span className="feature-card__index">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <span className="feature-card__tag">{feature.tag}</span>
                    <h3>{feature.title}</h3>
                    <p>{feature.body}</p>
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section className="section preview-section" id="preview">
          <div className="site-container preview-grid">
            <div className="preview-copy">
              <span className="site-eyebrow">
                <span className="site-eyebrow__dot" />
                {t('site.preview.eyebrow')}
              </span>
              <h2>{t('site.preview.title')}</h2>
              <p>{t('site.preview.body')}</p>
              <ul className="check-list">
                {previewBullets.map((bullet) => (
                  <li key={bullet}>
                    <CheckCircle2 size={17} aria-hidden="true" />
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
            <figure className="app-figure">
              <div className="app-frame">
                <div className="app-frame__bar">
                  <span className="scene-window-dots">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="app-frame__name">NetEcho</span>
                  <span className="app-frame__version">v{APP_VERSION}</span>
                </div>
                <img
                  src="./screenshots/app-home.webp"
                  alt={t('site.preview.imageAlt')}
                  width="1320"
                  height="860"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <figcaption>{t('site.preview.caption')}</figcaption>
            </figure>
          </div>
        </section>

        <section className="section how-section" id="how">
          <div className="site-container how-grid">
            <div className="section-heading">
              <span className="site-eyebrow">
                <span className="site-eyebrow__dot" />
                {t('site.how.eyebrow')}
              </span>
              <h2>{t('site.how.title')}</h2>
              <p>{t('site.how.subtitle')}</p>
            </div>
            <div className="steps">
              {steps.map((step) => (
                <article key={step.number} className="step">
                  <span className="step__number">{step.number}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section download-section" id="download">
          <div className="site-container">
            <div className="download-panel">
              <div className="download-copy">
                <span className="site-eyebrow site-eyebrow--on-dark">
                  <span className="site-eyebrow__dot" />
                  {t('site.download.eyebrow')}
                </span>
                <h2>{t('site.download.title')}</h2>
                <p>{t('site.download.body')}</p>
                <ul className="download-requirements">
                  {requirements.map((requirement) => (
                    <li key={requirement}>
                      <Check size={14} aria-hidden="true" />
                      {requirement}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="download-card">
                <div className="download-card__head">
                  <span className="download-card__eyebrow">{t('site.release.versionLabel')}</span>
                  <span className="download-card__version">v{APP_VERSION}</span>
                </div>
                <div className="download-card__name">NetEcho</div>
                <div className="download-card__facts">
                  <span>
                    <MonitorSmartphone size={14} aria-hidden="true" />
                    {t('site.download.platform')}
                  </span>
                  <span>
                    <FileArchive size={14} aria-hidden="true" />
                    {t('site.download.format')}
                  </span>
                </div>
                <div className="download-card__file mono">
                  {t('site.download.file', { version: APP_VERSION })}
                </div>
                <a className="cta cta--primary cta--block" href={DOWNLOAD_URL}>
                  <Download size={17} aria-hidden="true" />
                  {t('site.download.button', { version: APP_VERSION })}
                </a>
                <div className="download-card__links">
                  <a href={CHECKSUMS_URL} target="_blank" rel="noreferrer">
                    {t('site.download.checksumLabel')}
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                  <a href={SBOM_URL} target="_blank" rel="noreferrer">
                    {t('site.download.sbomLabel')}
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                  <a href={RELEASES_URL} target="_blank" rel="noreferrer">
                    {t('site.download.allReleases')}
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                </div>
                <div className="download-command">
                  <span className="download-command__label">
                    <Terminal size={14} aria-hidden="true" />
                    {t('site.download.commandLabel')}
                  </span>
                  <pre dir="ltr">
                    <code className="mono">{command}</code>
                  </pre>
                </div>
                <div className="download-command">
                  <span className="download-command__label">
                    <ShieldCheck size={14} aria-hidden="true" />
                    {t('site.download.verifyLabel')}
                  </span>
                  <pre dir="ltr">
                    <code className="mono">{verifyCommand}</code>
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section release-section" id="release">
          <div className="site-container release-grid">
            <div className="section-heading">
              <span className="site-eyebrow">
                <span className="site-eyebrow__dot" />
                {t('site.release.eyebrow')}
              </span>
              <h2>{t('site.release.title', { version: APP_VERSION })}</h2>
              <p>{t('site.release.body')}</p>
            </div>
            <article className="release-card">
              <div className="release-card__head">
                <span className="release-pill">
                  <Sparkles size={14} aria-hidden="true" />
                  {t('site.release.tag', { version: APP_VERSION })}
                </span>
                <span className="release-card__label">{t('site.release.versionLabel')}</span>
              </div>
              <ul className="release-list">
                {highlights.map((highlight) => (
                  <li key={highlight}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {highlight}
                  </li>
                ))}
              </ul>
              <a
                className="cta cta--ghost release-link"
                href={RELEASE_URL}
                target="_blank"
                rel="noreferrer"
              >
                <BookOpen size={16} aria-hidden="true" />
                {t('site.release.link')}
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </article>
          </div>
        </section>

        <section className="section faq-section" id="faq">
          <div className="site-container faq-grid">
            <div className="section-heading">
              <span className="site-eyebrow">
                <span className="site-eyebrow__dot" />
                {t('site.faq.eyebrow')}
              </span>
              <h2>{t('site.faq.title')}</h2>
            </div>
            <div className="faq-list">
              {faqs.map((faq) => (
                <details key={faq.question} className="faq-item">
                  <summary>
                    <span>{faq.question}</span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <div className="faq-answer">{faq.answer}</div>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <Toaster
        theme={isDark ? 'dark' : 'light'}
        position="bottom-center"
        richColors
        closeButton
        toastOptions={{ duration: 3200 }}
      />
    </>
  )
}

export default function App(): React.ReactNode {
  const [phase, setPhase] = useState<Phase>('loading')
  const [language, setLanguage] = useState<SiteLanguage>('en')
  const [switching, setSwitching] = useState(false)
  const [themePreference, setThemePreference] = useState<SiteThemePreference>(() =>
    readThemePreference()
  )
  const [prefersDark, setPrefersDark] = useState(() => systemPrefersDark())
  const bootStarted = useRef(false)
  const isDark = resolveTheme(themePreference, prefersDark) === 'dark'

  useEffect(() => {
    if (bootStarted.current) return
    bootStarted.current = true
    let active = true
    const boot = async (): Promise<void> => {
      try {
        const preferred = readLanguagePreference()
        const result = await initializeSiteI18n(preferred)
        if (!active) return
        applySiteDocumentLanguage(result.language)
        setLanguage(result.language)
        setPhase('ready')
      } catch {
        if (active) setPhase('error')
      }
    }
    void boot()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent): void => setPrefersDark(event.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    applyTheme(isDark ? 'dark' : 'light')
  }, [isDark])

  const toggleTheme = (): void => {
    const next: SiteThemePreference = isDark ? 'light' : 'dark'
    setThemePreference(next)
    saveThemePreference(next)
  }

  const switchLanguage = async (next: SiteLanguage): Promise<void> => {
    if (next === language || switching) return
    setSwitching(true)
    try {
      await changeSiteLanguage(next)
      applySiteDocumentLanguage(next)
      saveLanguagePreference(next)
      setLanguage(next)
    } catch {
      toast.error(siteI18n.t('site.loading.errorBody'))
    } finally {
      setSwitching(false)
    }
  }

  if (phase === 'error') {
    return <LoadingScreen error onRetry={() => window.location.reload()} />
  }
  if (phase === 'loading') {
    return <LoadingScreen error={false} onRetry={() => window.location.reload()} />
  }

  return (
    <I18nextProvider i18n={siteI18n}>
      <SitePage
        language={language}
        switching={switching}
        onLanguage={switchLanguage}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    </I18nextProvider>
  )
}
