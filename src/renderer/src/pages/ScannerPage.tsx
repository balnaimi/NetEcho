import {
  Activity,
  ArrowUpRight,
  Clock3,
  Gauge,
  Layers3,
  Network,
  Play,
  Radar,
  RefreshCw,
  SearchX,
  Square,
  Timer,
  Wifi,
  Zap
} from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { SCAN_LIMITS } from '../../../shared/constants'
import type { ScanResult } from '../../../shared/types'
import { Button } from '../components/Button'
import { ChoiceGroup } from '../components/ChoiceGroup'
import { DeviceDetailsDialog } from '../components/DeviceDetailsDialog'
import { EmptyState } from '../components/EmptyState'
import { ExportMenu } from '../components/ExportMenu'
import { Pagination } from '../components/Pagination'
import { PortChips } from '../components/PortChips'
import { SearchField } from '../components/SearchField'
import { StatCard } from '../components/StatCard'
import { StatusPill } from '../components/StatusPill'
import { SwitchControl } from '../components/SwitchControl'
import { useApp } from '../context/AppContext'
import { useScan } from '../context/ScanContext'
import { cn } from '../lib/cn'
import { resultsToCsv, resultsToJson, scanFileName } from '../lib/export'
import { compareIpAddresses, formatClock, formatNumber, matchesResult } from '../lib/format'

const PAGE_SIZE = 40

function MethodTags({ result }: { result: ScanResult }): React.ReactNode {
  const { t } = useTranslation()
  const methods = [
    result.ping ? { key: 'ping', label: t('method.ping') } : null,
    result.openPorts.length > 0 ? { key: 'ports', label: t('method.ports') } : null
  ].filter((entry): entry is { key: string; label: string } => entry !== null)

  if (methods.length === 0) return <span className="muted-dash">—</span>
  return (
    <span className="method-list">
      {methods.map((method) => (
        <span key={method.key} className="method-badge">
          {method.label}
        </span>
      ))}
    </span>
  )
}

export function ScannerPage({ onOpenSettings }: { onOpenSettings: () => void }): React.ReactNode {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  const { state } = useApp()
  const {
    interfaces,
    defaultInterface,
    loadingInterfaces,
    interfaceError,
    selectedInterface,
    from,
    to,
    portMode,
    resolveHostnames,
    scanning,
    cancelling,
    status,
    errorKey,
    results,
    progress,
    elapsedMs,
    selectInterface,
    setFrom,
    setTo,
    setPortMode,
    setResolveHostnames,
    startScan,
    cancelScan,
    refreshInterfaces
  } = useScan()
  const fromId = useId()
  const toId = useId()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'online'>('all')
  const [page, setPage] = useState(1)
  const [details, setDetails] = useState<ScanResult | null>(null)

  const onlineResults = useMemo(() => results.filter((result) => result.up), [results])
  const filteredResults = useMemo(
    () =>
      results
        .filter((result) => filter === 'all' || result.up)
        .filter((result) => matchesResult(result, query)),
    [filter, query, results]
  )
  const sortedResults = useMemo(() => {
    if (scanning) return filteredResults
    return [...filteredResults].sort((left, right) => compareIpAddresses(left.ip, right.ip))
  }, [filteredResults, scanning])

  const pageCount = Math.max(1, Math.ceil(sortedResults.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visibleResults = sortedResults.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const scannedCount =
    scanning || status === 'complete' || status === 'cancelled' ? progress.done : results.length
  const percent =
    progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0
  const openPortCount = useMemo(
    () => onlineResults.reduce((total, result) => total + result.openPorts.length, 0),
    [onlineResults]
  )

  const statusLabel =
    status === 'scanning'
      ? t('scan.statusScanning')
      : status === 'complete'
        ? t('scan.statusComplete')
        : status === 'cancelled'
          ? t('scan.statusCancelled')
          : status === 'error'
            ? t('scan.statusError')
            : t('scan.statusIdle')

  const interfaceOptions = [
    { value: 'auto', label: t('scan.interfaceAuto') },
    ...interfaces.map((entry) => ({
      value: entry.address,
      label: `${entry.name} · ${entry.family === 'ipv4' ? 'IPv4' : 'IPv6'} · ${entry.address}${
        entry.cidr ? `/${entry.cidr.split('/')[1]}` : ''
      }${entry.range ? '' : ` · ${t('scan.rangeUnavailable')}`}`
    })),
    { value: 'custom', label: t('scan.interfaceCustom') }
  ]
  const selectedEntry =
    selectedInterface === 'auto'
      ? defaultInterface
      : selectedInterface === 'custom'
        ? null
        : (interfaces.find((entry) => entry.address === selectedInterface) ?? null)
  const ipv6WithoutRange = selectedEntry?.family === 'ipv6' && !selectedEntry.range

  const filterOptions = [
    {
      value: 'all' as const,
      label: `${t('results.filterAll')} · ${formatNumber(results.length, language)}`
    },
    {
      value: 'online' as const,
      label: `${t('results.filterOnline')} · ${formatNumber(onlineResults.length, language)}`
    }
  ]

  const onlineCsv = (): string => resultsToCsv(onlineResults)

  const changeFilter = (next: 'all' | 'online'): void => {
    setFilter(next)
    setPage(1)
  }

  const changeQuery = (next: string): void => {
    setQuery(next)
    setPage(1)
  }

  const beginScan = (): void => {
    setDetails(null)
    setPage(1)
    void startScan()
  }

  const saveExport = async (kind: 'csv' | 'json'): Promise<void> => {
    if (onlineResults.length === 0) {
      toast.info(t('results.exportEmpty'))
      return
    }
    const content = kind === 'json' ? resultsToJson(onlineResults) : `\uFEFF${onlineCsv()}`
    const saved = await window.api.saveText({
      defaultName: scanFileName(kind),
      content
    })
    if (!saved.ok) {
      toast.error(t('errors.SAVE_FAILED'))
      return
    }
    if (saved.saved) {
      toast.success(t('results.saved'), { description: saved.path })
    }
  }

  const copyCsv = async (): Promise<void> => {
    if (onlineResults.length === 0) {
      toast.info(t('results.exportEmpty'))
      return
    }
    const copied = await window.api.copyText(onlineCsv())
    if (copied) toast.success(t('results.copied'))
    else toast.error(t('results.copyFailed'))
  }

  const rangeLabel = defaultInterface?.range
    ? `${defaultInterface.range.from} – ${defaultInterface.range.to}`
    : t('scan.noRange')

  return (
    <>
      <section className="scan-hero panel">
        <div className="scan-hero__intro">
          <div className="eyebrow">
            <Radar size={14} aria-hidden="true" />
            {t('scan.eyebrow')}
          </div>
          <h2 className="scan-hero__title">{t('scan.title')}</h2>
          <p className="scan-hero__subtitle">{t('scan.subtitle')}</p>
          <div className="scan-hero__actions">
            {scanning ? (
              <Button
                variant="danger"
                size="lg"
                onClick={() => void cancelScan()}
                disabled={cancelling}
              >
                {cancelling ? (
                  t('scan.stopping')
                ) : (
                  <>
                    <Square size={15} fill="currentColor" aria-hidden="true" />
                    {t('scan.stop')}
                  </>
                )}
              </Button>
            ) : (
              <Button variant="primary" size="lg" onClick={beginScan} disabled={loadingInterfaces}>
                <Play size={16} fill="currentColor" aria-hidden="true" />
                {t('scan.start')}
              </Button>
            )}
            <Button variant="ghost" size="lg" onClick={onOpenSettings}>
              <Gauge size={16} aria-hidden="true" />
              {t('scan.scanDefaults')}
            </Button>
          </div>
          <p className="scan-hero__range">
            <Wifi size={14} aria-hidden="true" />
            <span>{t('scan.interfaceRange')}</span>
            <bdi dir="ltr">{rangeLabel}</bdi>
          </p>
        </div>

        <div className={cn('pulse-card', scanning && 'pulse-card--active')}>
          <div className="pulse-card__top">
            <span className="pulse-card__label">{t('scan.pulseTitle')}</span>
            <span className="pulse-card__elapsed">
              <Clock3 size={13} aria-hidden="true" />
              {formatClock(elapsedMs)}
            </span>
          </div>
          <div
            className={cn(
              'radar',
              scanning && 'radar--active',
              status === 'complete' && 'radar--complete'
            )}
            aria-hidden="true"
          >
            <span className="radar__ring radar__ring--1" />
            <span className="radar__ring radar__ring--2" />
            <span className="radar__ring radar__ring--3" />
            <span className="radar__ring radar__ring--4" />
            <span className="radar__sweep" />
            <span className="radar__core" />
            <span className="radar__center">
              <span className="radar__percent">{percent}%</span>
              <span className="radar__status">{statusLabel}</span>
            </span>
          </div>
          <div className="pulse-card__progress" aria-live="polite">
            <div className="progress-track">
              <div className="progress-track__fill" style={{ width: `${percent}%` }} />
            </div>
            <div className="pulse-card__progress-copy">
              <span>
                {t('scan.progress', {
                  done: formatNumber(progress.done, language),
                  total: formatNumber(progress.total, language)
                })}
              </span>
              <span className="pulse-card__hint">{statusLabel}</span>
            </div>
          </div>
        </div>

        <div className="scan-form">
          <div className="scan-form__row">
            <div className="field field--grow">
              <label htmlFor="scan-interface" className="field__label">
                {t('scan.interface')}
              </label>
              <div className="field__inline">
                <select
                  id="scan-interface"
                  className="input"
                  value={selectedInterface}
                  onChange={(event) => selectInterface(event.target.value)}
                  disabled={scanning || loadingInterfaces}
                >
                  {interfaceOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void refreshInterfaces()}
                  disabled={scanning || loadingInterfaces}
                  aria-label={t('scan.refreshInterfaces')}
                  title={t('scan.refreshInterfaces')}
                >
                  <RefreshCw
                    size={16}
                    className={loadingInterfaces ? 'spin' : undefined}
                    aria-hidden="true"
                  />
                </Button>
              </div>
              {interfaces.length === 0 && !loadingInterfaces && !interfaceError && (
                <p className="field__hint">{t('scan.noInterface')}</p>
              )}
              {ipv6WithoutRange && <p className="field__hint">{t('scan.ipv6NoAutoRange')}</p>}
            </div>

            <div className="field">
              <label htmlFor={fromId} className="field__label">
                {t('scan.from')}
              </label>
              <input
                id={fromId}
                className="input mono"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                disabled={scanning}
                placeholder="192.168.1.1"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <div className="field">
              <label htmlFor={toId} className="field__label">
                {t('scan.to')}
              </label>
              <input
                id={toId}
                className="input mono"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                disabled={scanning}
                placeholder="192.168.1.254"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </div>

          <p className="scan-form__note">
            <Network size={13} aria-hidden="true" />
            <span>{t('scan.ipv6Hint')}</span>
          </p>

          <div className="scan-form__row scan-form__row--bottom">
            <div className="field field--grow">
              <span className="field__label">{t('scan.portMode')}</span>
              <ChoiceGroup
                value={portMode}
                onChange={setPortMode}
                options={[
                  {
                    value: 'fast',
                    label: t('scan.modeFast'),
                    description: t('scan.modeFastHint'),
                    icon: <Zap size={16} aria-hidden="true" />
                  },
                  {
                    value: 'full',
                    label: t('scan.modeFull'),
                    description: t('scan.modeFullHint'),
                    icon: <Layers3 size={16} aria-hidden="true" />
                  }
                ]}
                ariaLabel={t('scan.portMode')}
                variant="card"
                disabled={scanning}
              />
            </div>
            <div className="field scan-form__switch">
              <SwitchControl
                checked={resolveHostnames}
                onCheckedChange={setResolveHostnames}
                label={t('scan.hostnames')}
                description={t('scan.hostnamesHint')}
                disabled={scanning}
              />
            </div>
          </div>

          <div className="scan-form__meta">
            <span className="scan-form__meta-item">
              <Timer size={13} aria-hidden="true" />
              {t('scan.metaTimeout', { value: state.settings.timeoutMs })}
            </span>
            <span className="scan-form__meta-item">
              <Network size={13} aria-hidden="true" />
              {t('scan.metaConcurrency', { value: state.settings.concurrency })}
            </span>
            <span className="scan-form__meta-item">
              {t('scan.rangeHint', { max: formatNumber(SCAN_LIMITS.maxHosts, language) })}
            </span>
          </div>
        </div>

        {interfaceError && (
          <div className="inline-alert inline-alert--warning" role="alert">
            <span>{t('scan.interfaceError')}</span>
            <Button variant="ghost" size="sm" onClick={() => void refreshInterfaces()}>
              {t('common.retry')}
            </Button>
          </div>
        )}
        {errorKey && (
          <div className="inline-alert inline-alert--danger" role="alert">
            <span>{t(errorKey, { max: formatNumber(SCAN_LIMITS.maxHosts, language) })}</span>
          </div>
        )}
      </section>

      <section className="stats-grid" aria-label={t('scan.statsLabel')}>
        <StatCard
          label={t('stats.active')}
          value={formatNumber(onlineResults.length, language)}
          hint={t('stats.activeHint')}
          icon={<Activity size={18} aria-hidden="true" />}
          tone="success"
        />
        <StatCard
          label={t('stats.scanned')}
          value={formatNumber(scannedCount, language)}
          hint={t('stats.scannedHint')}
          icon={<Radar size={18} aria-hidden="true" />}
        />
        <StatCard
          label={t('stats.ports')}
          value={formatNumber(openPortCount, language)}
          hint={t('stats.portsHint')}
          icon={<Wifi size={18} aria-hidden="true" />}
          tone="accent"
        />
        <StatCard
          label={t('stats.elapsed')}
          value={formatClock(elapsedMs)}
          hint={t('stats.elapsedHint')}
          icon={<Clock3 size={18} aria-hidden="true" />}
        />
      </section>

      <section className="panel results-panel">
        <div className="results-panel__head">
          <div>
            <div className="results-panel__title-row">
              <h2 className="section-title">{t('results.title')}</h2>
              <span className="count-badge">{formatNumber(onlineResults.length, language)}</span>
            </div>
            <p className="section-subtitle">{t('results.subtitle')}</p>
          </div>
          <ExportMenu
            disabled={onlineResults.length === 0}
            onSaveCsv={() => void saveExport('csv')}
            onSaveJson={() => void saveExport('json')}
            onCopyCsv={() => void copyCsv()}
          />
        </div>

        <div className="results-toolbar">
          <ChoiceGroup
            value={filter}
            onChange={changeFilter}
            options={filterOptions}
            ariaLabel={t('results.filterLabel')}
            className="choice-group--compact"
          />
          <SearchField
            value={query}
            onChange={changeQuery}
            placeholder={t('results.search')}
            label={t('results.search')}
            clearLabel={t('common.clearSearch')}
          />
        </div>

        {sortedResults.length === 0 ? (
          query || filter === 'online' ? (
            <EmptyState
              icon={<SearchX size={24} aria-hidden="true" />}
              title={t('results.noMatches')}
              description={t('results.noMatchesBody')}
            />
          ) : (
            <EmptyState
              icon={<Radar size={24} aria-hidden="true" />}
              title={t('results.emptyTitle')}
              description={t('results.emptyBody')}
            />
          )
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('results.table.device')}</th>
                    <th>{t('results.table.mac')}</th>
                    <th>{t('results.table.state')}</th>
                    <th>{t('results.table.ports')}</th>
                    <th>{t('results.table.methods')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleResults.map((result) => (
                    <tr
                      key={result.ip}
                      className={!result.up ? 'data-table__row--muted' : undefined}
                    >
                      <td>
                        <button
                          type="button"
                          className="row-link"
                          onClick={() => setDetails(result)}
                          title={t('results.view')}
                        >
                          {result.ip}
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </button>
                        <div className="row-secondary">
                          {[result.hostname, result.vendor].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </td>
                      <td className="mono">{result.mac || '—'}</td>
                      <td>
                        <StatusPill tone={result.up ? 'online' : 'offline'}>
                          {result.up ? t('status.online') : t('status.offline')}
                        </StatusPill>
                      </td>
                      <td>
                        <PortChips ports={result.openPorts} />
                      </td>
                      <td>
                        <MethodTags result={result} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="results-panel__foot">
              <span className="results-panel__showing">
                {t('results.showing', {
                  from: formatNumber((currentPage - 1) * PAGE_SIZE + 1, language),
                  to: formatNumber(
                    Math.min(currentPage * PAGE_SIZE, sortedResults.length),
                    language
                  ),
                  total: formatNumber(sortedResults.length, language)
                })}
              </span>
              <Pagination page={currentPage} pageCount={pageCount} onChange={setPage} />
            </div>
          </>
        )}
      </section>

      <DeviceDetailsDialog
        device={details}
        open={details !== null}
        onOpenChange={(open) => {
          if (!open) setDetails(null)
        }}
      />
    </>
  )
}
