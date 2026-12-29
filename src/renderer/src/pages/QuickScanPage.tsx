import {
  MonitorSmartphone,
  Play,
  Radar,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  TriangleAlert,
  Wifi
} from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { SCAN_LIMITS } from '../../../shared/constants'
import type { ScanResult } from '../../../shared/types'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { ScanPulseCard } from '../components/ScanPulseCard'
import { useApp } from '../context/AppContext'
import { useScan } from '../context/ScanContext'
import { compareIpAddresses, formatNumber } from '../lib/format'

function deviceName(result: ScanResult): string {
  return result.hostname || result.vendor || result.ip
}

function deviceMeta(result: ScanResult): string {
  const parts: string[] = []
  if (deviceName(result) !== result.ip) parts.push(result.ip)
  if (result.hostname && result.vendor) parts.push(result.vendor)
  return parts.join(' · ')
}

export function QuickScanPage({ onOpenAdvanced }: { onOpenAdvanced: () => void }): React.ReactNode {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  const { state } = useApp()
  const {
    defaultInterface,
    loadingInterfaces,
    interfaceError,
    scanning,
    cancelling,
    status,
    errorKey,
    results,
    progress,
    elapsedMs,
    lastRange,
    from,
    to,
    startQuickScan,
    cancelScan,
    refreshInterfaces
  } = useScan()

  const onlineResults = useMemo(
    () =>
      results
        .filter((result) => result.up)
        .sort((left, right) => compareIpAddresses(left.ip, right.ip)),
    [results]
  )
  const networkRange = scanning ? { from, to } : (defaultInterface?.range ?? null)
  const networkLabel = loadingInterfaces
    ? t('quickScan.readingNetwork')
    : scanning
      ? t('quickScan.scanningNetwork')
      : networkRange
        ? t('quickScan.currentNetwork')
        : t('quickScan.noNetwork')
  const showResults = onlineResults.length > 0 || lastRange !== null
  const showNoNetwork = !loadingInterfaces && !interfaceError && !defaultInterface?.range
  const errorText = errorKey
    ? t(errorKey, { max: formatNumber(SCAN_LIMITS.maxHosts, language) })
    : null

  return (
    <div className="quick-page">
      <section className="panel quick-hero">
        <div className="quick-hero__intro">
          <span className="eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            {t('quickScan.eyebrow')}
          </span>
          <h1 className="quick-hero__title">{t('quickScan.title')}</h1>
          <p className="quick-hero__subtitle">{t('quickScan.subtitle')}</p>

          <div className="quick-network" aria-live="polite">
            <span className="quick-network__label">
              <Wifi size={14} aria-hidden="true" />
              {networkLabel}
            </span>
            {networkRange && (
              <bdi className="quick-network__range mono" dir="ltr">
                {networkRange.from} – {networkRange.to}
              </bdi>
            )}
          </div>

          <div className="quick-hero__actions">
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
              <Button
                variant="primary"
                size="lg"
                onClick={() => void startQuickScan()}
                disabled={loadingInterfaces || interfaceError || !networkRange}
              >
                <Play size={16} fill="currentColor" aria-hidden="true" />
                {t('quickScan.start')}
              </Button>
            )}
            <Button variant="ghost" size="lg" onClick={onOpenAdvanced}>
              <SlidersHorizontal size={16} aria-hidden="true" />
              {t('quickScan.openAdvanced')}
            </Button>
          </div>

          <div className="quick-hero__alerts">
            {interfaceError && (
              <div className="inline-alert inline-alert--warning" role="alert">
                <span>
                  <TriangleAlert size={16} aria-hidden="true" />
                  {t('scan.interfaceError')}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void refreshInterfaces()}
                  loading={loadingInterfaces}
                >
                  {t('common.retry')}
                </Button>
              </div>
            )}
            {showNoNetwork && (
              <div className="inline-alert inline-alert--warning" role="alert">
                <span>
                  <TriangleAlert size={16} aria-hidden="true" />
                  {t('quickScan.noNetworkBody')}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void refreshInterfaces()}
                  loading={loadingInterfaces}
                >
                  {t('common.retry')}
                </Button>
              </div>
            )}
            {!interfaceError && !showNoNetwork && errorText && (
              <div className="inline-alert inline-alert--danger" role="alert">
                <span>
                  <TriangleAlert size={16} aria-hidden="true" />
                  {errorText}
                </span>
              </div>
            )}
          </div>
        </div>

        <ScanPulseCard
          className="quick-pulse"
          scanning={scanning}
          status={status}
          elapsedMs={elapsedMs}
          progress={progress}
        />
      </section>

      {showResults && (
        <section className="panel results-panel quick-results">
          <div className="results-panel__head">
            <div>
              <div className="results-panel__title-row">
                <h2 className="section-title">{t('quickScan.devicesTitle')}</h2>
                <span className="count-badge">{formatNumber(onlineResults.length, language)}</span>
              </div>
              {lastRange && (
                <p className="section-subtitle quick-results__range">
                  {t('quickScan.lastScan')}{' '}
                  <bdi className="mono" dir="ltr">
                    {lastRange.from} – {lastRange.to}
                  </bdi>
                </p>
              )}
            </div>
          </div>

          {onlineResults.length > 0 ? (
            <ul className="quick-device-grid">
              {onlineResults.map((result) => {
                const name = deviceName(result)
                const meta = deviceMeta(result)
                return (
                  <li key={result.ip} className="quick-device">
                    <span className="quick-device__icon" aria-hidden="true">
                      <MonitorSmartphone size={18} />
                    </span>
                    <span className="quick-device__copy">
                      <span className="quick-device__name" title={name}>
                        {name}
                      </span>
                      {meta && <span className="quick-device__meta">{meta}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<Radar size={24} aria-hidden="true" />}
              title={t('quickScan.noResultsTitle')}
              description={t('quickScan.noResultsBody')}
            />
          )}
        </section>
      )}

      <footer className="quick-footer">
        <span className="quick-footer__local">
          <ShieldCheck size={13} aria-hidden="true" />
          {t('sidebar.localOnly')}
        </span>
        <span className="quick-footer__version">
          {t('sidebar.version')} <bdi dir="ltr">v{state.version}</bdi>
        </span>
      </footer>
    </div>
  )
}
