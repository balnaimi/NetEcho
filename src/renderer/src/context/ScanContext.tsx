import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { toast } from 'sonner'
import type {
  IpRange,
  NetworkInterface,
  PortMode,
  ScanErrorCode,
  ScanResult
} from '../../../shared/types'
import i18n from '../i18n'
import { loadScanForm, saveScanForm, type InterfaceChoice } from '../lib/scanFormStorage'
import { useApp } from './AppContext'

export type ScanStatus = 'idle' | 'scanning' | 'complete' | 'cancelled' | 'error'
export type UiScanError = ScanErrorCode | 'RANGE_REQUIRED'

interface ScanProgressState {
  done: number
  total: number
}

interface ScanContextValue {
  interfaces: NetworkInterface[]
  defaultInterface: NetworkInterface | null
  loadingInterfaces: boolean
  interfaceError: boolean
  selectedInterface: InterfaceChoice
  from: string
  to: string
  portMode: PortMode
  resolveHostnames: boolean
  scanning: boolean
  cancelling: boolean
  status: ScanStatus
  errorKey: string | null
  results: ScanResult[]
  progress: ScanProgressState
  lastRange: IpRange | null
  elapsedMs: number
  dataRevision: number
  selectInterface: (choice: InterfaceChoice) => void
  setFrom: (value: string) => void
  setTo: (value: string) => void
  setPortMode: (mode: PortMode) => void
  setResolveHostnames: (value: boolean) => void
  startScan: () => Promise<void>
  startQuickScan: () => Promise<void>
  cancelScan: () => Promise<void>
  refreshInterfaces: () => Promise<void>
  bumpDataRevision: () => void
}

const ScanContext = createContext<ScanContextValue | null>(null)

export function scanErrorKey(code: UiScanError): string {
  return code === 'RANGE_REQUIRED' ? 'scan.rangeRequired' : `errors.${code}`
}

function rangeFromInterface(info: NetworkInterface | null | undefined): {
  from: string
  to: string
} {
  if (info?.range) return { from: info.range.from, to: info.range.to }
  return { from: '', to: '' }
}

export function ScanProvider({ children }: { children: ReactNode }): ReactNode {
  const { state, updateSettings } = useApp()
  const [interfaces, setInterfaces] = useState<NetworkInterface[]>([])
  const [defaultInterface, setDefaultInterface] = useState<NetworkInterface | null>(null)
  const [loadingInterfaces, setLoadingInterfaces] = useState(true)
  const [interfaceError, setInterfaceError] = useState(false)
  const [selectedInterface, setSelectedInterface] = useState<InterfaceChoice>('auto')
  const [from, setFromValue] = useState('')
  const [to, setToValue] = useState('')
  const [results, setResults] = useState<ScanResult[]>([])
  const [lastRange, setLastRange] = useState<IpRange | null>(null)
  const [scanning, setScanning] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [status, setStatus] = useState<ScanStatus>('idle')
  const [errorCode, setErrorCode] = useState<UiScanError | null>(null)
  const [progress, setProgress] = useState<ScanProgressState>({ done: 0, total: 0 })
  const [elapsedMs, setElapsedMs] = useState(0)
  const [dataRevision, setDataRevision] = useState(0)
  const [formReady, setFormReady] = useState(false)

  const scanningRef = useRef(false)
  const scanIdRef = useRef<number | null>(null)
  const startedAtRef = useRef(0)

  const bumpDataRevision = useCallback((): void => {
    setDataRevision((value) => value + 1)
  }, [])

  useEffect(() => {
    let active = true
    const initialize = async (): Promise<void> => {
      try {
        const info = await window.api.listInterfaces()
        if (!active) return
        setInterfaces(info.interfaces)
        setDefaultInterface(info.defaultInterface)
        setInterfaceError(false)

        const saved = loadScanForm()
        if (saved) {
          if (saved.selectedInterface === 'custom') {
            setSelectedInterface('custom')
            setFromValue(saved.from)
            setToValue(saved.to)
          } else if (saved.selectedInterface === 'auto') {
            setSelectedInterface('auto')
            const range = rangeFromInterface(info.defaultInterface)
            setFromValue(range.from)
            setToValue(range.to)
          } else {
            const match = info.interfaces.find((entry) => entry.address === saved.selectedInterface)
            if (match) {
              setSelectedInterface(match.address)
              const range = rangeFromInterface(match)
              setFromValue(range.from)
              setToValue(range.to)
            } else {
              setSelectedInterface('auto')
              const range = rangeFromInterface(info.defaultInterface)
              setFromValue(range.from)
              setToValue(range.to)
            }
          }
        } else {
          const range = rangeFromInterface(info.defaultInterface)
          setSelectedInterface('auto')
          setFromValue(range.from)
          setToValue(range.to)
        }
      } catch {
        if (active) setInterfaceError(true)
      } finally {
        if (active) {
          setLoadingInterfaces(false)
          setFormReady(true)
        }
      }
    }
    void initialize()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!formReady) return
    saveScanForm({ selectedInterface, from, to })
  }, [formReady, from, selectedInterface, to])

  const selectInterface = useCallback(
    (choice: InterfaceChoice): void => {
      if (scanningRef.current) return
      setErrorCode(null)
      setStatus((previous) => (previous === 'error' ? 'idle' : previous))
      setSelectedInterface(choice)
      if (choice === 'custom') return
      const target =
        choice === 'auto' ? defaultInterface : interfaces.find((entry) => entry.address === choice)
      const range = rangeFromInterface(target)
      setFromValue(range.from)
      setToValue(range.to)
    },
    [defaultInterface, interfaces]
  )

  const setFrom = useCallback((value: string): void => {
    setErrorCode(null)
    setStatus((previous) => (previous === 'error' ? 'idle' : previous))
    setFromValue(value)
    setSelectedInterface('custom')
  }, [])

  const setTo = useCallback((value: string): void => {
    setErrorCode(null)
    setStatus((previous) => (previous === 'error' ? 'idle' : previous))
    setToValue(value)
    setSelectedInterface('custom')
  }, [])

  const setPortMode = useCallback(
    (mode: PortMode): void => {
      if (scanningRef.current) return
      void updateSettings({ portMode: mode })
    },
    [updateSettings]
  )

  const setResolveHostnames = useCallback(
    (value: boolean): void => {
      if (scanningRef.current) return
      void updateSettings({ resolveHostnames: value })
    },
    [updateSettings]
  )

  const refreshInterfaces = useCallback(async (): Promise<void> => {
    setLoadingInterfaces(true)
    try {
      const info = await window.api.listInterfaces()
      setInterfaces(info.interfaces)
      setDefaultInterface(info.defaultInterface)
      setInterfaceError(false)
      if (selectedInterface === 'auto') {
        const range = rangeFromInterface(info.defaultInterface)
        setFromValue(range.from)
        setToValue(range.to)
      } else if (
        selectedInterface !== 'custom' &&
        !info.interfaces.some((entry) => entry.address === selectedInterface)
      ) {
        setSelectedInterface('auto')
        const range = rangeFromInterface(info.defaultInterface)
        setFromValue(range.from)
        setToValue(range.to)
      }
    } catch {
      setInterfaceError(true)
      toast.error(i18n.t('errors.GENERIC'))
    } finally {
      setLoadingInterfaces(false)
    }
  }, [selectedInterface])

  useEffect(() => {
    return window.api.onScanProgress((payload) => {
      if (!scanningRef.current) return
      if (scanIdRef.current !== null && payload.scanId !== scanIdRef.current) return
      scanIdRef.current = payload.scanId
      setProgress({ done: payload.done, total: payload.total })
      setResults((previous) => [...previous, ...payload.results])
    })
  }, [])

  useEffect(() => {
    return window.api.onLibraryChanged(() => {
      bumpDataRevision()
    })
  }, [bumpDataRevision])

  useEffect(() => {
    if (!scanning) return
    const tick = (): void => setElapsedMs(Date.now() - startedAtRef.current)
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [scanning])

  const runScan = useCallback(
    async (target: { from: string; to: string }): Promise<void> => {
      if (scanningRef.current) return
      const request = {
        from: target.from.trim(),
        to: target.to.trim(),
        portMode: state.settings.portMode,
        timeoutMs: state.settings.timeoutMs,
        concurrency: state.settings.concurrency,
        resolveHostnames: state.settings.resolveHostnames
      }

      scanningRef.current = true
      scanIdRef.current = null
      startedAtRef.current = Date.now()
      setScanning(true)
      setCancelling(false)
      setStatus('scanning')
      setErrorCode(null)
      setResults([])
      setLastRange(null)
      setProgress({ done: 0, total: 0 })
      setElapsedMs(0)

      try {
        const response = await window.api.startScan(request)
        scanningRef.current = false
        scanIdRef.current = null
        if (response.ok) {
          const summary = response.summary
          setResults(summary.results)
          setLastRange(summary.range)
          setProgress({ done: summary.results.length, total: summary.range.count })
          setElapsedMs(summary.durationMs)
          setStatus(summary.cancelled ? 'cancelled' : 'complete')
          setErrorCode(null)
          bumpDataRevision()
          if (summary.cancelled) toast.info(i18n.t('toast.scanCancelled'))
          else toast.success(i18n.t('toast.scanComplete'))
        } else {
          setStatus('error')
          setErrorCode(response.code)
          toast.error(i18n.t(`errors.${response.code}`))
        }
      } catch {
        scanningRef.current = false
        scanIdRef.current = null
        setStatus('error')
        setErrorCode('SCAN_FAILED')
        toast.error(i18n.t('errors.SCAN_FAILED'))
      } finally {
        setScanning(false)
        setCancelling(false)
      }
    },
    [
      bumpDataRevision,
      state.settings.concurrency,
      state.settings.portMode,
      state.settings.resolveHostnames,
      state.settings.timeoutMs
    ]
  )

  const startScan = useCallback(async (): Promise<void> => {
    if (scanningRef.current) return
    if (!from.trim() || !to.trim()) {
      setErrorCode('RANGE_REQUIRED')
      setStatus('error')
      return
    }
    await runScan({ from, to })
  }, [from, runScan, to])

  const startQuickScan = useCallback(async (): Promise<void> => {
    if (scanningRef.current) return
    const range = defaultInterface?.range
    if (!range) {
      setErrorCode('RANGE_REQUIRED')
      setStatus('error')
      return
    }
    setSelectedInterface('auto')
    setFromValue(range.from)
    setToValue(range.to)
    await runScan({ from: range.from, to: range.to })
  }, [defaultInterface, runScan])

  const cancelScan = useCallback(async (): Promise<void> => {
    if (!scanningRef.current) return
    setCancelling(true)
    try {
      await window.api.cancelScan(scanIdRef.current ?? undefined)
    } catch {
      setCancelling(false)
      toast.error(i18n.t('errors.GENERIC'))
    }
  }, [])

  const errorKey = useMemo(() => (errorCode ? scanErrorKey(errorCode) : null), [errorCode])

  const value = useMemo<ScanContextValue>(
    () => ({
      interfaces,
      defaultInterface,
      loadingInterfaces,
      interfaceError,
      selectedInterface,
      from,
      to,
      portMode: state.settings.portMode,
      resolveHostnames: state.settings.resolveHostnames,
      scanning,
      cancelling,
      status,
      errorKey,
      results,
      progress,
      lastRange,
      elapsedMs,
      dataRevision,
      selectInterface,
      setFrom,
      setTo,
      setPortMode,
      setResolveHostnames,
      startScan,
      startQuickScan,
      cancelScan,
      refreshInterfaces,
      bumpDataRevision
    }),
    [
      interfaces,
      defaultInterface,
      loadingInterfaces,
      interfaceError,
      selectedInterface,
      from,
      to,
      state.settings.portMode,
      state.settings.resolveHostnames,
      scanning,
      cancelling,
      status,
      errorKey,
      results,
      progress,
      lastRange,
      elapsedMs,
      dataRevision,
      selectInterface,
      setFrom,
      setTo,
      setPortMode,
      setResolveHostnames,
      startScan,
      startQuickScan,
      cancelScan,
      refreshInterfaces,
      bumpDataRevision
    ]
  )

  return <ScanContext.Provider value={value}>{children}</ScanContext.Provider>
}

export function useScan(): ScanContextValue {
  const context = useContext(ScanContext)
  if (!context) throw new Error('useScan must be used inside ScanProvider')
  return context
}
