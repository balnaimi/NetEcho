import type { ScanResult } from '../../../shared/types'

function csvCell(value: string): string {
  return `"${value.replaceAll('"', '""')}"`
}

export function resultsToCsv(results: readonly ScanResult[]): string {
  const header = ['ip', 'hostname', 'mac', 'vendor', 'ping', 'open_ports', 'services'].join(',')
  const rows = results.map((result) => {
    const ports = result.openPorts.map((entry) => entry.port).join(' ')
    const services = result.openPorts.map((entry) => entry.service).join(' ')
    return [
      result.ip,
      csvCell(result.hostname ?? ''),
      result.mac ?? '',
      csvCell(result.vendor ?? ''),
      result.ping ? '1' : '0',
      csvCell(ports),
      csvCell(services)
    ].join(',')
  })
  return [header, ...rows].join('\n')
}

export function resultsToJson(results: readonly ScanResult[], exportedAt = new Date()): string {
  return `${JSON.stringify(
    {
      product: 'NetEcho',
      exportedAt: exportedAt.toISOString(),
      count: results.length,
      devices: results
    },
    null,
    2
  )}\n`
}

export function scanFileName(extension: 'csv' | 'json', date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds())
  ].join('-')
  return `NetEcho-scan-${stamp}.${extension}`
}
