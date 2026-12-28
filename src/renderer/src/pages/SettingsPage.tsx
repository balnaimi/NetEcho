import {
  CalendarClock,
  CheckCircle2,
  Download,
  FolderOpen,
  Globe2,
  HardDrive,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  TriangleAlert,
  UploadCloud
} from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { DEFAULT_SETTINGS, SCAN_LIMITS, SCHEDULE_INTERVALS } from '../../../shared/constants'
import { normalizeRange, rangeErrorCode } from '../../../shared/ip'
import type { Language, PortMode, ScheduleStatus, ThemePreference } from '../../../shared/types'
import { Button } from '../components/Button'
import { ChoiceGroup } from '../components/ChoiceGroup'
import { StatusPill } from '../components/StatusPill'
import { SwitchControl } from '../components/SwitchControl'
import { useApp } from '../context/AppContext'
import { useScan } from '../context/ScanContext'
import { formatDateTime, formatInterval, formatNumber } from '../lib/format'

type UpdateState = 'idle' | 'checking' | 'available' | 'latest' | 'failed'

export function SettingsPage(): React.ReactNode {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'ar' ? 'ar' : 'en'
  const {
    state,
    update,
    updateSettings,
    changeLanguage,
    openExternal,
    openDataFolder,
    checkForUpdates
  } = useApp()
  const { defaultInterface, dataRevision } = useScan()
  const [timeoutMs, setTimeoutMs] = useState(state.settings.timeoutMs)
  const [concurrency, setConcurrency] = useState(state.settings.concurrency)
  const [portMode, setPortMode] = useState<PortMode>(state.settings.portMode)
  const [resolveHostnames, setResolveHostnames] = useState(state.settings.resolveHostnames)
  const [changingLanguage, setChangingLanguage] = useState<Language | null>(null)
  const [checking, setChecking] = useState(false)
  const [updateState, setUpdateState] = useState<UpdateState>(update ? 'available' : 'idle')
  const [scheduleEnabled, setScheduleEnabled] = useState(state.settings.scheduleEnabled)
  const [scheduleInterval, setScheduleInterval] = useState(state.settings.scheduleIntervalMinutes)
  const [scheduleFrom, setScheduleFrom] = useState(
    () => state.settings.scheduleFrom || defaultInterface?.range?.from || ''
  )
  const [scheduleTo, setScheduleTo] = useState(
    () => state.settings.scheduleTo || defaultInterface?.range?.to || ''
  )
  const [notifyNewDevices, setNotifyNewDevices] = useState(state.settings.notifyNewDevices)
  const [scheduleStatus, setScheduleStatus] = useState<ScheduleStatus | null>(null)
  const [scheduleSaving, setScheduleSaving] = useState(false)
  const [scheduleMessageKey, setScheduleMessageKey] = useState<string | null>(null)
  const timeoutId = useId()
  const concurrencyId = useId()
  const scheduleIntervalId = useId()
  const scheduleFromId = useId()
  const scheduleToId = useId()

  const dirty = useMemo(
    () =>
      timeoutMs !== state.settings.timeoutMs ||
      concurrency !== state.settings.concurrency ||
      portMode !== state.settings.portMode ||
      resolveHostnames !== state.settings.resolveHostnames,
    [
      concurrency,
      portMode,
      resolveHostnames,
      state.settings.concurrency,
      state.settings.portMode,
      state.settings.resolveHostnames,
      state.settings.timeoutMs,
      timeoutMs
    ]
  )

  const scheduleDirty = useMemo(
    () =>
      scheduleEnabled !== state.settings.scheduleEnabled ||
      scheduleInterval !== state.settings.scheduleIntervalMinutes ||
      scheduleFrom !== state.settings.scheduleFrom ||
      scheduleTo !== state.settings.scheduleTo ||
      notifyNewDevices !== state.settings.notifyNewDevices,
    [
      notifyNewDevices,
      scheduleEnabled,
      scheduleFrom,
      scheduleInterval,
      scheduleTo,
      state.settings.notifyNewDevices,
      state.settings.scheduleEnabled,
      state.settings.scheduleFrom,
      state.settings.scheduleIntervalMinutes,
      state.settings.scheduleTo
    ]
  )

  useEffect(() => {
    let active = true
    const load = async (): Promise<void> => {
      try {
        const status = await window.api.scheduleStatus()
        if (active) setScheduleStatus(status)
      } catch {
        // Keep the last known status if the main process cannot answer.
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [
    dataRevision,
    state.settings.notifyNewDevices,
    state.settings.scheduleEnabled,
    state.settings.scheduleFrom,
    state.settings.scheduleIntervalMinutes,
    state.settings.scheduleTo
  ])

  useEffect(() => {
    const timer = window.setInterval(() => {
      void window.api
        .scheduleStatus()
        .then((status) => setScheduleStatus(status))
        .catch(() => {})
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const saveScanDefaults = async (): Promise<void> => {
    const saved = await updateSettings({ timeoutMs, concurrency, portMode, resolveHostnames })
    if (saved) toast.success(t('settings.saved'))
  }

  const restoreDefaults = async (): Promise<void> => {
    const saved = await updateSettings({
      timeoutMs: DEFAULT_SETTINGS.timeoutMs,
      concurrency: DEFAULT_SETTINGS.concurrency,
      portMode: DEFAULT_SETTINGS.portMode,
      resolveHostnames: DEFAULT_SETTINGS.resolveHostnames
    })
    if (!saved) return
    setTimeoutMs(DEFAULT_SETTINGS.timeoutMs)
    setConcurrency(DEFAULT_SETTINGS.concurrency)
    setPortMode(DEFAULT_SETTINGS.portMode)
    setResolveHostnames(DEFAULT_SETTINGS.resolveHostnames)
    toast.success(t('settings.restored'))
  }

  const fillScheduleRange = (): void => {
    if (!defaultInterface?.range) return
    setScheduleFrom(defaultInterface.range.from)
    setScheduleTo(defaultInterface.range.to)
    setScheduleMessageKey(null)
  }

  const saveSchedule = async (): Promise<void> => {
    const from = scheduleFrom.trim()
    const to = scheduleTo.trim()
    if (scheduleEnabled) {
      if (!from || !to) {
        setScheduleMessageKey('settings.scheduleRangeRequired')
        return
      }
      try {
        normalizeRange(from, to)
      } catch (error) {
        setScheduleMessageKey(`errors.${rangeErrorCode(error)}`)
        return
      }
    }
    setScheduleMessageKey(null)
    setScheduleSaving(true)
    try {
      const saved = await updateSettings({
        scheduleEnabled,
        scheduleIntervalMinutes: scheduleInterval,
        scheduleFrom: from,
        scheduleTo: to,
        notifyNewDevices
      })
      if (!saved) return
      setScheduleFrom(saved.scheduleFrom)
      setScheduleTo(saved.scheduleTo)
      toast.success(t('settings.scheduleSaved'))
    } finally {
      setScheduleSaving(false)
    }
  }

  const onLanguage = async (next: Language): Promise<void> => {
    if (next === state.settings.language || changingLanguage) return
    setChangingLanguage(next)
    await changeLanguage(next)
    setChangingLanguage(null)
  }

  const runUpdateCheck = async (): Promise<void> => {
    setChecking(true)
    setUpdateState('checking')
    try {
      const result = await checkForUpdates()
      if (!result.ok) setUpdateState('failed')
      else setUpdateState(result.info.hasUpdate ? 'available' : 'latest')
    } catch {
      setUpdateState('failed')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="settings-grid">
      <section className="panel settings-card">
        <div className="settings-card__head">
          <span className="settings-card__icon" aria-hidden="true">
            <Palette size={18} />
          </span>
          <div>
            <h2 className="section-title">{t('settings.appearance')}</h2>
            <p className="section-subtitle">{t('settings.appearanceHint')}</p>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-row__copy">
            <span className="setting-row__label">{t('settings.theme')}</span>
            <span className="setting-row__hint">{t('settings.themeHint')}</span>
          </div>
          <ChoiceGroup<ThemePreference>
            value={state.settings.theme}
            onChange={(theme) => void updateSettings({ theme })}
            options={[
              {
                value: 'system',
                label: t('theme.system'),
                icon: <Monitor size={15} aria-hidden="true" />
              },
              {
                value: 'light',
                label: t('theme.light'),
                icon: <Sun size={15} aria-hidden="true" />
              },
              { value: 'dark', label: t('theme.dark'), icon: <Moon size={15} aria-hidden="true" /> }
            ]}
            ariaLabel={t('settings.theme')}
          />
        </div>

        <div className="setting-row">
          <div className="setting-row__copy">
            <span className="setting-row__label">{t('settings.language')}</span>
            <span className="setting-row__hint">{t('settings.languageHint')}</span>
          </div>
          <ChoiceGroup<Language>
            value={state.settings.language}
            onChange={(next) => void onLanguage(next)}
            options={[
              {
                value: 'en',
                label: t('language.en'),
                icon: <Globe2 size={15} aria-hidden="true" />
              },
              {
                value: 'ar',
                label: t('language.ar'),
                icon: <Globe2 size={15} aria-hidden="true" />
              }
            ]}
            ariaLabel={t('settings.language')}
            disabled={changingLanguage !== null}
          />
        </div>
      </section>

      <section className="panel settings-card">
        <div className="settings-card__head">
          <span className="settings-card__icon" aria-hidden="true">
            <SlidersHorizontal size={18} />
          </span>
          <div>
            <h2 className="section-title">{t('settings.scanDefaults')}</h2>
            <p className="section-subtitle">{t('settings.scanDefaultsHint')}</p>
          </div>
        </div>

        <div className="setting-field">
          <div className="setting-field__head">
            <label htmlFor={timeoutId} className="setting-row__label">
              {t('settings.timeout')}
            </label>
            <span className="setting-value mono">
              {formatNumber(timeoutMs, language)} {t('settings.milliseconds')}
            </span>
          </div>
          <input
            id={timeoutId}
            type="range"
            className="range"
            min={SCAN_LIMITS.minTimeoutMs}
            max={SCAN_LIMITS.maxTimeoutMs}
            step={100}
            value={timeoutMs}
            onChange={(event) => setTimeoutMs(Number(event.target.value))}
          />
          <p className="setting-row__hint">{t('settings.timeoutHint')}</p>
        </div>

        <div className="setting-field">
          <div className="setting-field__head">
            <label htmlFor={concurrencyId} className="setting-row__label">
              {t('settings.concurrency')}
            </label>
            <span className="setting-value mono">{formatNumber(concurrency, language)}</span>
          </div>
          <input
            id={concurrencyId}
            type="range"
            className="range"
            min={SCAN_LIMITS.minConcurrency}
            max={SCAN_LIMITS.maxConcurrency}
            step={8}
            value={concurrency}
            onChange={(event) => setConcurrency(Number(event.target.value))}
          />
          <p className="setting-row__hint">{t('settings.concurrencyHint')}</p>
        </div>

        <div className="setting-field">
          <span className="setting-row__label">{t('settings.portMode')}</span>
          <ChoiceGroup<PortMode>
            value={portMode}
            onChange={setPortMode}
            options={[
              { value: 'fast', label: t('scan.modeFast'), description: t('scan.modeFastHint') },
              { value: 'full', label: t('scan.modeFull'), description: t('scan.modeFullHint') }
            ]}
            ariaLabel={t('settings.portMode')}
            variant="card"
            className="choice-group--small"
          />
        </div>

        <SwitchControl
          checked={resolveHostnames}
          onCheckedChange={setResolveHostnames}
          label={t('scan.hostnames')}
          description={t('scan.hostnamesHint')}
          className="setting-switch"
        />

        <div className="settings-card__actions">
          <Button variant="ghost" onClick={() => void restoreDefaults()}>
            <RotateCcw size={15} aria-hidden="true" />
            {t('settings.restoreDefaults')}
          </Button>
          <Button variant="primary" onClick={() => void saveScanDefaults()} disabled={!dirty}>
            {t('settings.saveScan')}
          </Button>
        </div>
      </section>

      <section className="panel settings-card settings-card--wide">
        <div className="settings-card__head">
          <span className="settings-card__icon" aria-hidden="true">
            <CalendarClock size={18} />
          </span>
          <div>
            <h2 className="section-title">{t('settings.schedule')}</h2>
            <p className="section-subtitle">{t('settings.scheduleHint')}</p>
          </div>
        </div>

        <SwitchControl
          checked={scheduleEnabled}
          onCheckedChange={(checked) => {
            setScheduleEnabled(checked)
            setScheduleMessageKey(null)
          }}
          label={t('settings.scheduleEnable')}
          description={t('settings.scheduleEnableHint')}
          className="setting-switch"
          disabled={scheduleSaving}
        />

        <div className="schedule-fields">
          <div className="field">
            <label htmlFor={scheduleIntervalId} className="field__label">
              {t('settings.scheduleInterval')}
            </label>
            <select
              id={scheduleIntervalId}
              className="input"
              value={scheduleInterval}
              onChange={(event) => {
                setScheduleInterval(Number(event.target.value))
                setScheduleMessageKey(null)
              }}
              disabled={scheduleSaving}
            >
              {SCHEDULE_INTERVALS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {formatInterval(minutes, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={scheduleFromId} className="field__label">
              {t('settings.scheduleFrom')}
            </label>
            <input
              id={scheduleFromId}
              className="input mono"
              value={scheduleFrom}
              onChange={(event) => {
                setScheduleFrom(event.target.value)
                setScheduleMessageKey(null)
              }}
              disabled={scheduleSaving}
              placeholder="192.168.1.1"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="field">
            <label htmlFor={scheduleToId} className="field__label">
              {t('settings.scheduleTo')}
            </label>
            <input
              id={scheduleToId}
              className="input mono"
              value={scheduleTo}
              onChange={(event) => {
                setScheduleTo(event.target.value)
                setScheduleMessageKey(null)
              }}
              disabled={scheduleSaving}
              placeholder="192.168.1.254"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>

        <div className="schedule-range-hint">
          <p className="field__hint">{t('scan.ipv6Hint')}</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={fillScheduleRange}
            disabled={!defaultInterface?.range || scheduleSaving}
          >
            {t('settings.scheduleUseCurrent')}
          </Button>
        </div>

        <SwitchControl
          checked={notifyNewDevices}
          onCheckedChange={(checked) => {
            setNotifyNewDevices(checked)
            setScheduleMessageKey(null)
          }}
          label={t('settings.scheduleNotify')}
          description={t('settings.scheduleNotifyHint')}
          disabled={scheduleSaving}
        />

        <div className="schedule-status">
          <div className="schedule-status__head">
            <span className="setting-row__label">{t('settings.scheduleStatus')}</span>
            {scheduleStatus && (
              <StatusPill
                tone={
                  scheduleStatus.running
                    ? 'accent'
                    : !scheduleStatus.enabled
                      ? 'offline'
                      : scheduleStatus.lastError
                        ? 'warning'
                        : 'online'
                }
              >
                {scheduleStatus.running
                  ? t('settings.scheduleRunning')
                  : !scheduleStatus.enabled
                    ? t('settings.scheduleDisabled')
                    : scheduleStatus.lastError
                      ? t('settings.schedulePaused')
                      : t('settings.scheduleActive')}
              </StatusPill>
            )}
          </div>
          {!scheduleStatus ? (
            <p className="field__hint">{t('common.loading')}</p>
          ) : !scheduleStatus.enabled ? (
            <p className="field__hint">{t('settings.scheduleDisabledHint')}</p>
          ) : (
            <>
              <dl className="schedule-status__grid">
                <div>
                  <dt>{t('settings.scheduleNextRun')}</dt>
                  <dd>
                    {scheduleStatus.running
                      ? t('settings.scheduleRunning')
                      : scheduleStatus.nextRunAt
                        ? formatDateTime(scheduleStatus.nextRunAt, language)
                        : t('settings.scheduleNotPlanned')}
                  </dd>
                </div>
                <div>
                  <dt>{t('settings.scheduleLastRun')}</dt>
                  <dd>
                    {scheduleStatus.lastRunAt
                      ? formatDateTime(scheduleStatus.lastRunAt, language)
                      : t('settings.scheduleNever')}
                  </dd>
                </div>
              </dl>
              {scheduleStatus.lastError && (
                <div className="inline-alert inline-alert--danger" role="alert">
                  <TriangleAlert size={16} aria-hidden="true" />
                  <span>
                    {t(`errors.${scheduleStatus.lastError}`, {
                      max: formatNumber(SCAN_LIMITS.maxHosts, language)
                    })}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {scheduleMessageKey && (
          <div className="inline-alert inline-alert--danger" role="alert">
            <TriangleAlert size={16} aria-hidden="true" />
            <span>
              {t(scheduleMessageKey, {
                max: formatNumber(SCAN_LIMITS.maxHosts, language)
              })}
            </span>
          </div>
        )}

        <div className="settings-card__actions">
          <Button
            variant="primary"
            onClick={() => void saveSchedule()}
            disabled={!scheduleDirty}
            loading={scheduleSaving}
          >
            {t('settings.scheduleSave')}
          </Button>
        </div>
      </section>

      <section className="panel settings-card">
        <div className="settings-card__head">
          <span className="settings-card__icon" aria-hidden="true">
            <HardDrive size={18} />
          </span>
          <div>
            <h2 className="section-title">{t('settings.data')}</h2>
            <p className="section-subtitle">{t('settings.dataHint')}</p>
          </div>
        </div>
        <div className="privacy-box">
          <CheckCircle2 size={18} aria-hidden="true" />
          <p>{t('settings.privacyNote')}</p>
        </div>
        <div className="settings-card__actions settings-card__actions--left">
          <Button variant="secondary" onClick={() => void openDataFolder()}>
            <FolderOpen size={15} aria-hidden="true" />
            {t('settings.openData')}
          </Button>
        </div>
      </section>

      <section className="panel settings-card">
        <div className="settings-card__head">
          <span className="settings-card__icon" aria-hidden="true">
            <UploadCloud size={18} />
          </span>
          <div>
            <h2 className="section-title">{t('settings.updates')}</h2>
            <p className="section-subtitle">{t('settings.updatesHint')}</p>
          </div>
        </div>
        <div className="version-row">
          <div>
            <span className="setting-row__hint">{t('settings.version')}</span>
            <span className="version-row__value mono">v{state.version}</span>
          </div>
          <Button variant="secondary" onClick={() => void runUpdateCheck()} loading={checking}>
            {!checking && <RefreshCw size={15} aria-hidden="true" />}
            {checking ? t('settings.checking') : t('settings.checkUpdates')}
          </Button>
        </div>
        {updateState === 'latest' && (
          <div className="inline-alert inline-alert--success" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{t('settings.upToDate')}</span>
          </div>
        )}
        {updateState === 'failed' && (
          <div className="inline-alert inline-alert--danger" role="alert">
            <TriangleAlert size={16} aria-hidden="true" />
            <span>{t('settings.updateFailed')}</span>
          </div>
        )}
        {updateState === 'available' && update && (
          <div className="update-result">
            <div>
              <span className="setting-row__hint">{t('settings.updateReady')}</span>
              <strong>{t('settings.updateAvailable', { version: update.latestVersion })}</strong>
            </div>
            <div className="update-result__actions">
              <Button variant="primary" size="sm" onClick={() => void openExternal(update.url)}>
                <Download size={14} aria-hidden="true" />
                {t('settings.download')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void openExternal(update.sourceUrl)}>
                {t('settings.releaseNotes')}
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
