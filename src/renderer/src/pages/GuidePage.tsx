import {
  BadgeCheck,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  LifeBuoy,
  Lightbulb,
  Network,
  Play,
  PlayCircle,
  Power,
  Radar,
  ShieldCheck,
  Sparkles,
  Tags
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/Button'

interface GuideSection {
  title: string
  paragraphs: string[]
  items: string[]
  note?: string
}

const SECTION_ICONS = [
  PlayCircle,
  Sparkles,
  Radar,
  Network,
  Tags,
  Power,
  CalendarClock,
  ShieldCheck,
  BadgeCheck,
  LifeBuoy
]

function readGuideSections(raw: unknown): GuideSection[] {
  if (!Array.isArray(raw)) return []
  const sections: GuideSection[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const value = entry as Record<string, unknown>
    if (typeof value.title !== 'string' || value.title.trim() === '') continue
    const paragraphs = Array.isArray(value.paragraphs)
      ? value.paragraphs.filter(
          (item): item is string => typeof item === 'string' && item.trim() !== ''
        )
      : []
    const items = Array.isArray(value.items)
      ? value.items.filter((item): item is string => typeof item === 'string' && item.trim() !== '')
      : []
    const note = typeof value.note === 'string' && value.note.trim() !== '' ? value.note : undefined
    sections.push({ title: value.title, paragraphs, items, note })
  }
  return sections
}

function jumpToSection(index: number): void {
  document.getElementById(`guide-section-${index}`)?.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  })
}

export function GuidePage({
  onOpenScanner,
  onOpenSettings
}: {
  onOpenScanner: () => void
  onOpenSettings: () => void
}): React.ReactNode {
  const { t } = useTranslation()
  const sections = readGuideSections(t('guide.sections', { returnObjects: true }))

  return (
    <div className="guide-page">
      <section className="panel guide-hero">
        <div className="guide-hero__copy">
          <span className="eyebrow">
            <BookOpen size={14} aria-hidden="true" />
            {t('guide.eyebrow')}
          </span>
          <h2 className="guide-hero__title">{t('guide.title')}</h2>
          <p className="guide-hero__subtitle">{t('guide.subtitle')}</p>
          <div className="guide-hero__actions">
            <Button variant="primary" onClick={onOpenScanner}>
              <Play size={15} aria-hidden="true" />
              {t('guide.openScanner')}
            </Button>
            <Button variant="secondary" onClick={onOpenSettings}>
              <CalendarClock size={15} aria-hidden="true" />
              {t('guide.openSchedule')}
            </Button>
          </div>
        </div>
        <div className="guide-hero__art" aria-hidden="true">
          <BookOpen size={44} />
        </div>
      </section>

      <div className="guide-layout">
        <aside className="panel guide-toc" aria-label={t('guide.toc')}>
          <span className="guide-toc__label">{t('guide.toc')}</span>
          <nav className="guide-toc__nav">
            {sections.map((section, index) => (
              <button
                key={`${section.title}-${index}`}
                type="button"
                className="guide-toc__item"
                onClick={() => jumpToSection(index)}
              >
                <span className="guide-toc__number mono" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{section.title}</span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="guide-sections">
          {sections.map((section, index) => {
            const Icon = SECTION_ICONS[index] ?? BookOpen
            return (
              <section
                key={`${section.title}-${index}`}
                id={`guide-section-${index}`}
                className="panel guide-section"
                tabIndex={-1}
              >
                <div className="guide-section__head">
                  <span className="guide-section__icon" aria-hidden="true">
                    <Icon size={19} />
                  </span>
                  <div>
                    <span className="guide-section__index mono">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h2 className="section-title">{section.title}</h2>
                  </div>
                </div>
                {section.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex} className="guide-section__text">
                    {paragraph}
                  </p>
                ))}
                {section.items.length > 0 && (
                  <ul className="guide-list">
                    {section.items.map((item, itemIndex) => (
                      <li key={itemIndex}>
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.note && (
                  <div className="guide-note">
                    <Lightbulb size={15} aria-hidden="true" />
                    <span>{section.note}</span>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
