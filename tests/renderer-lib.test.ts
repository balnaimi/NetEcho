import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'
import type { ScanResult } from '../src/shared/types'
import {
  formatClock,
  formatDate,
  formatDateTime,
  formatDuration,
  formatNumber,
  ipRank,
  matchesResult,
  resultMethods
} from '../src/renderer/src/lib/format'
import { resultsToCsv, resultsToJson, scanFileName } from '../src/renderer/src/lib/export'

const result: ScanResult = {
  ip: '192.168.1.10',
  up: true,
  ping: true,
  hostname: 'Workstation "A"',
  mac: 'AA:BB:CC:DD:EE:FF',
  openPorts: [
    { port: 22, service: 'SSH' },
    { port: 443, service: 'HTTPS' }
  ]
}

const translate = ((key: string, options?: Record<string, unknown>) =>
  `${key}:${JSON.stringify(options ?? {})}`) as unknown as TFunction

describe('display formatting', () => {
  it('formats dates and numbers for both interface languages', () => {
    expect(formatDate('2026-12-29T00:00:00.000Z', 'en')).toContain('2026')
    expect(formatDateTime('bad', 'en')).toBe('—')
    expect(formatDate(undefined, 'ar')).toBe('—')
    expect(formatNumber(65_536, 'en')).toBe('65,536')
  })

  it('formats elapsed time for the radar and stat cards', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(65_900)).toBe('1:05')
    expect(formatDuration(12_500, translate)).toContain('common.durationSeconds')
    expect(formatDuration(125_000, translate)).toContain('common.durationMinutesSeconds')
  })

  it('derives discovery methods and sorts addresses numerically', () => {
    expect(resultMethods(result)).toEqual(['ping', 'ports'])
    expect(resultMethods({ ...result, ping: false })).toEqual(['ports'])
    expect(resultMethods({ ...result, ping: false, openPorts: [] })).toEqual([])
    expect(ipRank('192.168.1.10')).toBeLessThan(ipRank('192.168.1.20'))
    expect(ipRank('10.0.0.2')).toBeLessThan(ipRank('192.168.0.1'))
  })

  it('searches addresses, names, hardware addresses and services', () => {
    expect(matchesResult(result, '')).toBe(true)
    expect(matchesResult(result, 'workstation')).toBe(true)
    expect(matchesResult(result, 'aa:bb')).toBe(true)
    expect(matchesResult(result, '443')).toBe(true)
    expect(matchesResult(result, 'https')).toBe(true)
    expect(matchesResult(result, 'printer')).toBe(false)
  })
})

describe('result exports', () => {
  it('writes escaped CSV with the expected columns', () => {
    const csv = resultsToCsv([result])
    const [header, row] = csv.split('\n')
    expect(header).toBe('ip,hostname,mac,ping,open_ports,services')
    expect(row).toContain('192.168.1.10')
    expect(row).toContain('"Workstation ""A"""')
    expect(row).toContain('"22 443"')
    expect(row).toContain('"SSH HTTPS"')
  })

  it('writes a JSON document with metadata', () => {
    const document = JSON.parse(resultsToJson([result], new Date('2026-12-29T00:00:00.000Z')))
    expect(document.product).toBe('NetEcho')
    expect(document.exportedAt).toBe('2026-12-29T00:00:00.000Z')
    expect(document.count).toBe(1)
    expect(document.devices[0].ip).toBe('192.168.1.10')
  })

  it('builds a timestamped file name', () => {
    expect(scanFileName('csv', new Date(2026, 11, 29, 7, 5, 9))).toBe(
      'NetEcho-scan-2026-12-29-07-05-09.csv'
    )
    expect(scanFileName('json')).toMatch(/^NetEcho-scan-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.json$/)
  })
})
