import {
  BookOpen,
  History as HistoryIcon,
  Info,
  MonitorSmartphone,
  Radar,
  Settings2,
  ShieldCheck
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useApp } from '../context/AppContext'
import type { Page } from '../lib/routes'
import { PRIMARY_PAGES, SUPPORT_PAGES } from '../lib/routes'
import { BrandMark } from './BrandMark'
import { UpdateNotice } from './UpdateNotice'

const ICONS = {
  scan: Radar,
  devices: MonitorSmartphone,
  history: HistoryIcon,
  settings: Settings2,
  guide: BookOpen,
  about: Info
} as const

function NavItem({
  page,
  currentPage,
  onNavigate,
  label,
  icon
}: {
  page: Page
  currentPage: Page
  onNavigate: (page: Page) => void
  label: string
  icon: keyof typeof ICONS
}): React.ReactNode {
  const Icon = ICONS[icon]
  const active = page === currentPage
  return (
    <button
      type="button"
      className={`nav-item${active ? ' nav-item--active' : ''}`}
      onClick={() => onNavigate(page)}
      aria-current={active ? 'page' : undefined}
    >
      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
      <span>{label}</span>
    </button>
  )
}

export function Sidebar({
  page,
  onNavigate
}: {
  page: Page
  onNavigate: (page: Page) => void
}): React.ReactNode {
  const { t } = useTranslation()
  const { state, update, dismissUpdate, openExternal } = useApp()

  return (
    <aside className="sidebar">
      <div className="brand">
        <BrandMark size={38} />
        <div className="brand__copy">
          <span className="brand__name">{t('app.title')}</span>
          <span className="brand__tagline">{t('app.tagline')}</span>
        </div>
      </div>

      <nav className="sidebar__nav" aria-label={t('nav.primary')}>
        <span className="nav-label">{t('nav.primary')}</span>
        {PRIMARY_PAGES.map((entry) => (
          <NavItem
            key={entry.id}
            page={entry.id}
            currentPage={page}
            onNavigate={onNavigate}
            label={t(entry.labelKey)}
            icon={entry.icon}
          />
        ))}
      </nav>

      <nav className="sidebar__nav sidebar__nav--support" aria-label={t('nav.support')}>
        <span className="nav-label">{t('nav.support')}</span>
        {SUPPORT_PAGES.map((entry) => (
          <NavItem
            key={entry.id}
            page={entry.id}
            currentPage={page}
            onNavigate={onNavigate}
            label={t(entry.labelKey)}
            icon={entry.icon}
          />
        ))}
      </nav>

      <div className="sidebar__footer">
        {update && (
          <UpdateNotice
            update={update}
            onDismiss={dismissUpdate}
            onDownload={() => void openExternal(update.url || update.sourceUrl)}
            onSource={() => void openExternal(update.sourceUrl)}
          />
        )}
        <div className="sidebar__meta">
          <span className="sidebar__local">
            <ShieldCheck size={14} aria-hidden="true" />
            {t('sidebar.localOnly')}
          </span>
          <span className="sidebar__version">
            {t('sidebar.version')} <bdi dir="ltr">v{state.version}</bdi>
          </span>
        </div>
      </div>
    </aside>
  )
}
