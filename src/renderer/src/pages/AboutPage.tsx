import {
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  Code2,
  Globe2,
  Mail,
  ShieldCheck
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button'
import { BrandMark } from '../components/BrandMark'
import { useApp } from '../context/AppContext'

export function AboutPage(): React.ReactNode {
  const { t } = useTranslation()
  const { state, openExternal } = useApp()
  const releasesUrl = `${state.repositoryUrl}/releases`

  return (
    <div className="about-grid">
      <section className="panel about-hero">
        <div className="about-hero__brand">
          <BrandMark size={72} />
          <div>
            <span className="eyebrow">{t('about.eyebrow')}</span>
            <h2 className="about-hero__title">{state.name}</h2>
            <p className="about-hero__tagline">{t('app.tagline')}</p>
          </div>
        </div>
        <p className="about-hero__description">{t('about.description')}</p>
        <div className="about-hero__actions">
          <Button variant="primary" onClick={() => void openExternal(state.websiteUrl)}>
            <Globe2 size={16} aria-hidden="true" />
            {t('about.website')}
          </Button>
          <Button variant="secondary" onClick={() => void openExternal(state.repositoryUrl)}>
            <Code2 size={16} aria-hidden="true" />
            {t('about.repo')}
          </Button>
          <Button variant="ghost" onClick={() => void openExternal(releasesUrl)}>
            <BookOpen size={16} aria-hidden="true" />
            {t('about.viewRelease')}
          </Button>
        </div>
        <div className="about-hero__meta">
          <span className="meta-chip mono">v{state.version}</span>
          <span className="meta-chip">{state.license}</span>
          <span className="meta-chip">
            <ShieldCheck size={13} aria-hidden="true" />
            {t('about.localFirst')}
          </span>
        </div>
      </section>

      <section className="panel about-card">
        <div className="about-card__head">
          <span className="settings-card__icon" aria-hidden="true">
            <ShieldCheck size={18} />
          </span>
          <h2 className="section-title">{t('about.principles')}</h2>
        </div>
        <p className="about-card__lead">{t('about.principlesBody')}</p>
        <ul className="principle-list">
          <li>{t('about.principleOne')}</li>
          <li>{t('about.principleTwo')}</li>
          <li>{t('about.principleThree')}</li>
        </ul>
      </section>

      <section className="panel about-card">
        <div className="about-card__head">
          <span className="settings-card__icon" aria-hidden="true">
            <Code2 size={18} />
          </span>
          <h2 className="section-title">{t('about.details')}</h2>
        </div>
        <dl className="about-details">
          <div>
            <dt>{t('about.creator')}</dt>
            <dd>balnaimi</dd>
          </div>
          <div>
            <dt>{t('about.contact')}</dt>
            <dd>
              <button
                type="button"
                className="text-link"
                onClick={() => void openExternal(`mailto:${state.contactEmail}`)}
              >
                {state.contactEmail}
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </dd>
          </div>
          <div>
            <dt>{t('about.license')}</dt>
            <dd>{state.license}</dd>
          </div>
          <div>
            <dt>{t('about.builtWith')}</dt>
            <dd>{t('about.madeWith')}</dd>
          </div>
        </dl>
        <div className="about-card__links">
          <button
            type="button"
            className="text-link"
            onClick={() => void openExternal(state.issuesUrl)}
          >
            {t('about.issues')}
            <ExternalLink size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="text-link"
            onClick={() => void openExternal(`mailto:${state.contactEmail}`)}
          >
            <Mail size={13} aria-hidden="true" />
            {state.contactEmail}
          </button>
        </div>
      </section>
    </div>
  )
}
