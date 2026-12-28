import {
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
import { useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { DEFAULT_SETTINGS, SCAN_LIMITS } from '../../../shared/constants'
import type { Language, PortMode, ThemePreference } from '../../../shared/types'
import { Button } from '../components/Button'
import { ChoiceGroup } from '../components/ChoiceGroup'
import { SwitchControl } from '../components/SwitchControl'
import { useApp } from '../context/AppContext'
import { formatNumber } from '../lib/format'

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
  const [timeoutMs, setTimeoutMs] = useState(state.settings.timeoutMs)
  const [concurrency, setConcurrency] = useState(state.settings.concurrency)
  const [portMode, setPortMode] = useState<PortMode>(state.settings.portMode)
  const [resolveHostnames, setResolveHostnames] = useState(state.settings.resolveHostnames)
  const [changingLanguage, setChangingLanguage] = useState<Language | null>(null)
  const [checking, setChecking] = useState(false)
  const [updateState, setUpdateState] = useState<UpdateState>(update ? 'available' : 'idle')
  const timeoutId = useId()
  const concurrencyId = useId()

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
