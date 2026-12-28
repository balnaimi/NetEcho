// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from 'vitest'
import { loadScanForm, saveScanForm } from '../src/renderer/src/lib/scanFormStorage'

describe('saved scan form', () => {
  beforeEach(() => localStorage.clear())

  it('ignores missing or corrupt values', () => {
    expect(loadScanForm()).toBeNull()
    localStorage.setItem('nete-echo:scan-form', '{bad')
    expect(loadScanForm()).toBeNull()
    localStorage.setItem('nete-echo:scan-form', JSON.stringify({ from: '10.0.0.1' }))
    expect(loadScanForm()).toBeNull()
  })

  it('round-trips a custom range and interface choice', () => {
    saveScanForm({ selectedInterface: 'custom', from: '10.0.0.1', to: '10.0.0.20' })
    expect(loadScanForm()).toEqual({
      selectedInterface: 'custom',
      from: '10.0.0.1',
      to: '10.0.0.20'
    })
  })
})
