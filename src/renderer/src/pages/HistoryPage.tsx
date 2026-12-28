import {
  ArrowRight,
  CalendarDays,
  Clock3,
  History as HistoryIcon,
  LoaderCircle,
  SearchX,
  Trash2
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { HistoryEntry } from '../../../shared/types'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { HistoryDialog } from '../components/HistoryDialog'
import { Pagination } from '../components/Pagination'
import { SearchField } from '../components/SearchField'
import { StatusPill } from '../components/StatusPill'
import { useScan } from '../context/ScanContext'
import { formatDateTime, formatDuration, formatNumber } from '../lib/format'

const PAGE_SIZE = 8

export function HistoryPage({ onOpenScanner }: { onOpenScanner: () => void }): React.ReactNode {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  const { dataRevision, bumpDataRevision } = useScan()
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [viewing, setViewing] = useState<HistoryEntry | null>(null)
  const [clearOpen, setClearOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<HistoryEntry | null>(null)

  useEffect(() => {
    let active = true
    const run = async (): Promise<void> => {
      try {
        const data = await window.api.historyList()
        if (!active) return
        setEntries(data)
        setLoadError(false)
      } catch {
        if (active) setLoadError(true)
      } finally {
        if (active) setLoading(false)
      }
    }
    void run()
    return () => {
      active = false
    }
  }, [dataRevision, reloadToken])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return entries
    return entries.filter((entry) => {
      const status = entry.cancelled ? t('history.cancelled') : t('history.completed')
      const haystack = [
        entry.from,
        entry.to,
        String(entry.found),
        String(entry.scanned),
        formatDateTime(entry.at, language),
        status
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle)
    })
  }, [entries, language, query, t])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const removeEntry = async (): Promise<void> => {
    if (!deleteTarget) return
    const id = deleteTarget.id
    setDeleteTarget(null)
    try {
      const next = await window.api.historyDelete(id)
      setEntries(next)
      if (viewing?.id === id) setViewing(null)
      bumpDataRevision()
      toast.success(t('history.deleted'))
    } catch {
      toast.error(t('errors.GENERIC'))
    }
  }

  const clearHistory = async (): Promise<void> => {
    setClearOpen(false)
    try {
      await window.api.historyClear()
      setEntries([])
      setViewing(null)
      bumpDataRevision()
      toast.success(t('history.cleared'))
    } catch {
      toast.error(t('errors.GENERIC'))
    }
  }

  return (
    <>
      <section className="panel page-panel">
        <div className="page-panel__head">
          <div>
            <div className="results-panel__title-row">
              <h2 className="section-title">{t('history.sectionTitle')}</h2>
              <span className="count-badge">{formatNumber(entries.length, language)}</span>
            </div>
            <p className="section-subtitle">{t('history.sectionSubtitle')}</p>
          </div>
          <Button
            variant="ghost"
            onClick={() => setClearOpen(true)}
            disabled={entries.length === 0}
          >
            <Trash2 size={16} aria-hidden="true" />
            {t('history.clear')}
          </Button>
        </div>

        <div className="page-panel__toolbar">
          <SearchField
            value={query}
            onChange={(next) => {
              setQuery(next)
              setPage(1)
            }}
            placeholder={t('history.search')}
            label={t('history.search')}
            clearLabel={t('common.clearSearch')}
          />
        </div>

        {loadError ? (
          <div className="inline-alert inline-alert--danger" role="alert">
            <span>{t('history.loadFailed')}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setLoading(true)
                setReloadToken((value) => value + 1)
              }}
            >
              {t('common.retry')}
            </Button>
          </div>
        ) : loading ? (
          <div className="loading-block" role="status">
            <LoaderCircle size={20} className="spin" aria-hidden="true" />
            <span>{t('common.loading')}</span>
          </div>
        ) : entries.length === 0 ? (
          <EmptyState
            icon={<HistoryIcon size={24} aria-hidden="true" />}
            title={t('history.emptyTitle')}
            description={t('history.emptyBody')}
          >
            <Button variant="primary" onClick={onOpenScanner}>
              {t('devices.startScan')}
            </Button>
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX size={24} aria-hidden="true" />}
            title={t('history.noMatches')}
            description={t('history.noMatchesBody')}
          />
        ) : (
          <>
            <div className="history-list">
              {visible.map((entry) => (
                <article key={entry.id} className="history-card">
                  <div className="history-card__top">
                    <span className="history-card__when">
                      <CalendarDays size={14} aria-hidden="true" />
                      {formatDateTime(entry.at, language)}
                    </span>
                    <StatusPill tone={entry.cancelled ? 'warning' : 'online'}>
                      {entry.cancelled ? t('history.cancelled') : t('history.completed')}
                    </StatusPill>
                  </div>
                  <div className="history-card__range mono">
                    <span>{entry.from}</span>
                    <ArrowRight size={14} className="rtl-flip" aria-hidden="true" />
                    <span>{entry.to}</span>
                  </div>
                  <div className="history-card__metrics">
                    <div>
                      <span>{t('history.scanned')}</span>
                      <strong>{formatNumber(entry.scanned, language)}</strong>
                    </div>
                    <div>
                      <span>{t('history.found')}</span>
                      <strong>{formatNumber(entry.found, language)}</strong>
                    </div>
                    <div>
                      <span>{t('history.duration')}</span>
                      <strong>{formatDuration(entry.durationMs, t)}</strong>
                    </div>
                  </div>
                  <div className="history-card__foot">
                    <div className="history-card__devices">
                      {entry.results.slice(0, 3).map((result) => (
                        <span key={result.ip} className="ip-chip">
                          {result.ip}
                        </span>
                      ))}
                      {entry.found > 3 && (
                        <span className="ip-chip ip-chip--more">
                          {t('history.others', { count: entry.found - 3 })}
                        </span>
                      )}
                    </div>
                    <div className="history-card__actions">
                      <Button variant="secondary" size="sm" onClick={() => setViewing(entry)}>
                        <Clock3 size={14} aria-hidden="true" />
                        {t('history.view')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(entry)}
                        aria-label={t('history.delete')}
                        title={t('history.delete')}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="results-panel__foot">
              <span className="results-panel__showing">
                {t('results.showing', {
                  from: formatNumber((currentPage - 1) * PAGE_SIZE + 1, language),
                  to: formatNumber(Math.min(currentPage * PAGE_SIZE, filtered.length), language),
                  total: formatNumber(filtered.length, language)
                })}
              </span>
              <Pagination page={currentPage} pageCount={pageCount} onChange={setPage} />
            </div>
          </>
        )}
      </section>

      <HistoryDialog
        entry={viewing}
        open={viewing !== null}
        onOpenChange={(open) => {
          if (!open) setViewing(null)
        }}
      />
      <ConfirmDialog
        open={clearOpen}
        title={t('history.clearConfirmTitle')}
        description={t('history.clearConfirmBody')}
        confirmLabel={t('history.clear')}
        onCancel={() => setClearOpen(false)}
        onConfirm={() => void clearHistory()}
      />
      <ConfirmDialog
        open={deleteTarget !== null}
        title={t('history.deleteConfirmTitle')}
        description={t('history.deleteConfirmBody')}
        confirmLabel={t('history.delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void removeEntry()}
      />
    </>
  )
}
