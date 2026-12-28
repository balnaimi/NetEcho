import { Activity, Clock3, LoaderCircle, MonitorSmartphone, SearchX, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { Device, DeviceMetadataRequest } from '../../../shared/types'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DeviceDetailsDialog } from '../components/DeviceDetailsDialog'
import { EmptyState } from '../components/EmptyState'
import { Pagination } from '../components/Pagination'
import { PortChips } from '../components/PortChips'
import { SearchField } from '../components/SearchField'
import { StatCard } from '../components/StatCard'
import { useScan } from '../context/ScanContext'
import { formatDateTime, formatNumber } from '../lib/format'

const PAGE_SIZE = 30
const DAY_MS = 24 * 60 * 60 * 1000

function deviceMatches(device: Device, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    device.ip,
    device.hostname,
    device.mac,
    device.vendor,
    device.label,
    device.notes,
    ...device.openPorts.flatMap((entry) => [String(entry.port), entry.service])
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

export function DevicesPage({ onOpenScanner }: { onOpenScanner: () => void }): React.ReactNode {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  const { dataRevision, bumpDataRevision } = useScan()
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadToken, setReloadToken] = useState(0)
  const [now, setNow] = useState(0)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [details, setDetails] = useState<Device | null>(null)
  const [clearOpen, setClearOpen] = useState(false)
  const [waking, setWaking] = useState(false)

  useEffect(() => {
    let active = true
    const run = async (): Promise<void> => {
      try {
        const data = await window.api.devicesList()
        if (!active) return
        setDevices(data)
        setDetails((current) =>
          current ? (data.find((device) => device.ip === current.ip) ?? null) : null
        )
        setLoadError(false)
        setNow(new Date().getTime())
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

  const ordered = useMemo(
    () => [...devices].sort((left, right) => right.lastSeen.localeCompare(left.lastSeen)),
    [devices]
  )
  const filtered = useMemo(
    () => ordered.filter((device) => deviceMatches(device, query)),
    [ordered, query]
  )
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const recent = devices.filter(
    (device) => now - new Date(device.lastSeen).getTime() < DAY_MS
  ).length
  const withServices = devices.filter((device) => device.openPorts.length > 0).length

  const clearDevices = async (): Promise<void> => {
    setClearOpen(false)
    try {
      await window.api.devicesClear()
      setDevices([])
      setDetails(null)
      setWaking(false)
      bumpDataRevision()
      toast.success(t('devices.cleared'))
    } catch {
      toast.error(t('errors.GENERIC'))
    }
  }

  const saveMetadata = async (request: DeviceMetadataRequest): Promise<void> => {
    try {
      const result = await window.api.updateDeviceMetadata(request)
      if (!result.ok) {
        toast.error(
          result.code === 'NOT_FOUND' ? t('errors.NOT_FOUND') : t('errors.INVALID_REQUEST')
        )
        return
      }
      setDevices(result.devices)
      setDetails(result.devices.find((device) => device.ip === request.ip) ?? null)
      bumpDataRevision()
      toast.success(t('deviceDetails.metadataSaved'))
    } catch {
      toast.error(t('errors.GENERIC'))
    }
  }

  const wakeDevice = async (): Promise<void> => {
    if (!details || waking) return
    setWaking(true)
    try {
      const result = await window.api.wakeDevice(details.ip)
      if (result.ok) {
        toast.success(t('deviceDetails.wakeSent'))
      } else if (result.code === 'NO_MAC') {
        toast.error(t('errors.NO_MAC'))
      } else if (result.code === 'NOT_FOUND') {
        toast.error(t('errors.NOT_FOUND'))
      } else if (result.code === 'INVALID_REQUEST') {
        toast.error(t('errors.INVALID_REQUEST'))
      } else {
        toast.error(t('errors.SEND_FAILED'))
      }
    } catch {
      toast.error(t('errors.SEND_FAILED'))
    } finally {
      setWaking(false)
    }
  }

  return (
    <>
      <section className="stats-grid stats-grid--three" aria-label={t('devices.sectionTitle')}>
        <StatCard
          label={t('devices.count')}
          value={formatNumber(devices.length, language)}
          hint={t('devices.countHint')}
          icon={<MonitorSmartphone size={18} aria-hidden="true" />}
          tone="accent"
        />
        <StatCard
          label={t('devices.seenToday')}
          value={formatNumber(recent, language)}
          hint={t('devices.seenTodayHint')}
          icon={<Clock3 size={18} aria-hidden="true" />}
          tone="success"
        />
        <StatCard
          label={t('devices.withServices')}
          value={formatNumber(withServices, language)}
          hint={t('devices.withServicesHint')}
          icon={<Activity size={18} aria-hidden="true" />}
        />
      </section>

      <section className="panel page-panel">
        <div className="page-panel__head">
          <div>
            <div className="results-panel__title-row">
              <h2 className="section-title">{t('devices.sectionTitle')}</h2>
              <span className="count-badge">{formatNumber(devices.length, language)}</span>
            </div>
            <p className="section-subtitle">{t('devices.sectionSubtitle')}</p>
          </div>
          <Button
            variant="ghost"
            onClick={() => setClearOpen(true)}
            disabled={devices.length === 0}
          >
            <Trash2 size={16} aria-hidden="true" />
            {t('devices.clear')}
          </Button>
        </div>

        <div className="page-panel__toolbar">
          <SearchField
            value={query}
            onChange={(next) => {
              setQuery(next)
              setPage(1)
            }}
            placeholder={t('devices.search')}
            label={t('devices.search')}
            clearLabel={t('common.clearSearch')}
          />
        </div>

        {loadError ? (
          <div className="inline-alert inline-alert--danger" role="alert">
            <span>{t('devices.loadFailed')}</span>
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
        ) : devices.length === 0 ? (
          <EmptyState
            icon={<MonitorSmartphone size={24} aria-hidden="true" />}
            title={t('devices.emptyTitle')}
            description={t('devices.emptyBody')}
          >
            <Button variant="primary" onClick={onOpenScanner}>
              {t('devices.startScan')}
            </Button>
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchX size={24} aria-hidden="true" />}
            title={t('devices.noMatches')}
            description={t('devices.noMatchesBody')}
          />
        ) : (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('results.table.device')}</th>
                    <th>{t('results.table.mac')}</th>
                    <th>{t('results.table.ports')}</th>
                    <th>{t('devices.lastSeen')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((device) => (
                    <tr key={device.ip}>
                      <td>
                        <button
                          type="button"
                          className="row-link"
                          onClick={() => setDetails(device)}
                          title={t('devices.openDetails')}
                        >
                          {device.label || device.ip}
                        </button>
                        <div className="row-secondary">
                          {[device.label ? device.ip : null, device.hostname, device.vendor]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </div>
                      </td>
                      <td className="mono">{device.mac || '—'}</td>
                      <td>
                        <PortChips ports={device.openPorts} />
                      </td>
                      <td>{formatDateTime(device.lastSeen, language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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

      <DeviceDetailsDialog
        device={details}
        open={details !== null}
        onOpenChange={(open) => {
          if (!open) setDetails(null)
        }}
        onSaveMetadata={saveMetadata}
        onWake={() => void wakeDevice()}
        waking={waking}
      />
      <ConfirmDialog
        open={clearOpen}
        title={t('devices.clearConfirmTitle')}
        description={t('devices.clearConfirmBody')}
        confirmLabel={t('devices.clear')}
        onCancel={() => setClearOpen(false)}
        onConfirm={() => void clearDevices()}
      />
    </>
  )
}
