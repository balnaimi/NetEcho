export type InterfaceChoice = 'auto' | 'custom' | string

export interface ScanFormValues {
  selectedInterface: InterfaceChoice
  from: string
  to: string
}

const STORAGE_KEY = 'nete-echo:scan-form'

export function loadScanForm(): ScanFormValues | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ScanFormValues>
    if (
      typeof parsed.selectedInterface !== 'string' ||
      typeof parsed.from !== 'string' ||
      typeof parsed.to !== 'string'
    ) {
      return null
    }
    return {
      selectedInterface: parsed.selectedInterface,
      from: parsed.from,
      to: parsed.to
    }
  } catch {
    return null
  }
}

export function saveScanForm(values: ScanFormValues): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(values))
  } catch {
    // Storage can be unavailable in locked-down environments.
  }
}
