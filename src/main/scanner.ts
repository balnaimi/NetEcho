import { execFile } from 'node:child_process'
import dns from 'node:dns'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import { SCAN_LIMITS } from '../shared/constants'
import type { IpRange, NetworkInterface, PortInfo, PortMode, ScanResult } from '../shared/types'
import { portList } from './ports'

export const MAX_RANGE_SIZE = SCAN_LIMITS.maxHosts
export const DEFAULT_TIMEOUT_MS = 700
export const DEFAULT_CONCURRENCY = 48
const PORT_PROBE_CONCURRENCY = 6
const REVERSE_DNS_CONCURRENCY = 16

export interface SubnetRange extends IpRange {
  start: string
  end: string
  network: string
  broadcast: string
  cidr: string
}

export interface ScanOptions {
  portMode: PortMode
  timeoutMs?: number
  concurrency?: number
}

export interface ScanProgressInfo {
  done: number
  total: number
  current: string
  result: ScanResult
}

/* ------------------------------- IPv4 math ------------------------------ */

export function ipToInt(ip: string): number {
  const parts = ip.trim().split('.')
  if (parts.length !== 4) return -1
  let value = 0
  for (const part of parts) {
    if (!/^(0|[1-9]\d{0,2})$/.test(part)) return -1
    const number = Number(part)
    if (number > 255) return -1
    value = (value << 8) | number
  }
  return value >>> 0
}

export function intToIp(value: number): string {
  const normalized = value >>> 0
  return [
    (normalized >>> 24) & 255,
    (normalized >>> 16) & 255,
    (normalized >>> 8) & 255,
    normalized & 255
  ].join('.')
}

export function isValidIPv4(ip: string): boolean {
  const value = ipToInt(ip)
  return value >= 0 && intToIp(value) === ip.trim()
}

export function maskToCidr(mask: string): number {
  if (/^\d+$/.test(mask)) {
    const prefix = Number(mask)
    return prefix >= 0 && prefix <= 32 ? prefix : -1
  }
  const value = ipToInt(mask)
  if (value < 0) return -1
  let prefix = 0
  let remaining = value
  while (remaining & 0x8000_0000) {
    prefix += 1
    remaining = (remaining << 1) >>> 0
  }
  return remaining === 0 ? prefix : -1
}

export function cidrToRange(cidr: string): SubnetRange | null {
  const match = String(cidr).match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/)
  if (!match) return null
  const address = ipToInt(match[1] ?? '')
  const prefix = Number(match[2])
  if (address < 0 || prefix < 0 || prefix > 32) return null
  const mask = prefix === 0 ? 0 : (0xffff_ffff << (32 - prefix)) >>> 0
  const network = (address & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0

  let start: number
  let end: number
  if (prefix >= 31) {
    start = network
    end = broadcast
  } else {
    start = (network + 1) >>> 0
    end = (broadcast - 1) >>> 0
  }

  return {
    network: intToIp(network),
    broadcast: intToIp(broadcast),
    start: intToIp(start),
    end: intToIp(end),
    count: end - start + 1,
    from: intToIp(start),
    to: intToIp(end),
    cidr: `${intToIp(network)}/${prefix}`
  }
}

export function normalizeRange(from: string, to: string): IpRange {
  if (!isValidIPv4(from) || !isValidIPv4(to)) {
    throw new Error('INVALID_RANGE')
  }
  const start = Math.min(ipToInt(from), ipToInt(to))
  const end = Math.max(ipToInt(from), ipToInt(to))
  const count = end - start + 1
  if (count > MAX_RANGE_SIZE) {
    throw new Error('RANGE_TOO_LARGE')
  }
  return { from: intToIp(start), to: intToIp(end), count }
}

export function* rangeIterator(from: string, to: string): Generator<string> {
  const start = ipToInt(from)
  const end = ipToInt(to)
  if (start < 0 || end < 0 || start > end) return
  for (let value = start; value <= end; value += 1) {
    yield intToIp(value)
  }
}

/* ---------------------------- Host interfaces ---------------------------- */

export function listInterfaces(): NetworkInterface[] {
  const result: NetworkInterface[] = []
  for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family !== 'IPv4' || address.internal) continue
      const prefix = maskToCidr(address.netmask)
      const cidr = prefix >= 0 ? `${address.address}/${prefix}` : ''
      result.push({
        name,
        address: address.address,
        netmask: address.netmask,
        mac: address.mac || '',
        cidr,
        range: cidr ? cidrToRange(cidr) : null
      })
    }
  }
  return result
}

/**
 * The interface carrying the default IPv4 route on Linux. Other platforms
 * fall back to the first usable interface in detectDefaultInterface().
 */
export function defaultRouteInterfaceName(): string | null {
  try {
    const data = fs.readFileSync('/proc/net/route', 'utf8')
    for (const line of data.split('\n').slice(1)) {
      const columns = line.trim().split(/\s+/)
      if (columns.length >= 8 && columns[1] === '00000000' && columns[7] === '00000000') {
        return columns[0] ?? null
      }
    }
  } catch {
    // /proc/net/route is Linux-specific.
  }
  return null
}

export function detectDefaultInterface(): NetworkInterface | null {
  const interfaces = listInterfaces()
  const routeInterface = defaultRouteInterfaceName()
  if (routeInterface) {
    const match = interfaces.find((entry) => entry.name === routeInterface)
    if (match) return match
  }
  return interfaces.find((entry) => entry.range && entry.range.count > 0) ?? interfaces[0] ?? null
}

/* --------------------------------- Probes -------------------------------- */

function pingArgs(ip: string, timeoutMs: number): string[] {
  if (process.platform === 'win32') {
    return ['-n', '1', '-w', String(timeoutMs), ip]
  }
  if (process.platform === 'darwin') {
    return ['-c', '1', '-W', String(timeoutMs), '-n', ip]
  }
  return ['-c', '1', '-W', String(Math.max(1, Math.ceil(timeoutMs / 1000))), '-n', ip]
}

export function ping(
  ip: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal?: AbortSignal
): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false)
  return new Promise((resolve) => {
    let settled = false
    const finish = (reachable: boolean): void => {
      if (settled) return
      settled = true
      resolve(reachable)
    }
    try {
      const child = execFile(
        'ping',
        pingArgs(ip, timeoutMs),
        { timeout: timeoutMs + 500, signal, windowsHide: true },
        (error) => finish(!error)
      )
      child.on('error', () => finish(false))
    } catch {
      finish(false)
    }
  })
}

export function isPortOpen(
  ip: string,
  port: number,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal?: AbortSignal
): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false)
  return new Promise((resolve) => {
    let settled = false
    const socket = new net.Socket()
    const onAbort = (): void => finish(false)
    const finish = (open: boolean): void => {
      if (settled) return
      settled = true
      signal?.removeEventListener('abort', onAbort)
      socket.removeAllListeners()
      socket.destroy()
      resolve(open)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
    try {
      socket.connect({ host: ip, port })
    } catch {
      finish(false)
    }
  })
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal
): Promise<Array<R | undefined>> {
  const results = new Array<R | undefined>(items.length)
  let cursor = 0
  const limit = Math.max(1, Math.min(concurrency, items.length))
  const workers = Array.from({ length: limit }, async () => {
    while (cursor < items.length) {
      if (signal?.aborted) return
      const index = cursor
      cursor += 1
      const item = items[index]
      if (item === undefined) continue
      results[index] = await mapper(item, index)
    }
  })
  await Promise.all(workers)
  return results
}

export async function scanHost(
  ip: string,
  options: ScanOptions,
  signal?: AbortSignal
): Promise<ScanResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const ports = portList(options.portMode)
  const pingPromise = ping(ip, timeoutMs, signal)
  const portChecks = await mapWithConcurrency(
    ports,
    PORT_PROBE_CONCURRENCY,
    async (entry) => {
      if (signal?.aborted) return false
      return isPortOpen(ip, entry.port, timeoutMs, signal)
    },
    signal
  )
  const openPorts: PortInfo[] = ports.filter((_, index) => portChecks[index] === true)
  const pingReachable = await pingPromise
  return {
    ip,
    up: pingReachable || openPorts.length > 0,
    ping: pingReachable,
    openPorts
  }
}

/* ------------------------------- Scan core ------------------------------- */

export async function scanRange(
  range: IpRange,
  options: ScanOptions,
  onProgress?: (progress: ScanProgressInfo) => void,
  signal?: AbortSignal
): Promise<ScanResult[]> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const concurrency = Math.max(
    1,
    Math.min(options.concurrency ?? DEFAULT_CONCURRENCY, SCAN_LIMITS.maxConcurrency)
  )
  const addresses = Array.from(rangeIterator(range.from, range.to))
  const total = addresses.length
  const results = new Array<ScanResult | undefined>(total)
  let done = 0
  let cursor = 0

  const workers = Array.from({ length: Math.min(concurrency, total) }, async () => {
    while (cursor < total) {
      if (signal?.aborted) return
      const index = cursor
      cursor += 1
      const ip = addresses[index]
      if (!ip) continue
      const result = await scanHost(ip, { portMode: options.portMode, timeoutMs }, signal)
      results[index] = result
      done += 1
      onProgress?.({ done, total, current: ip, result })
    }
  })

  await Promise.all(workers)
  return results.filter((result): result is ScanResult => Boolean(result))
}

/* ------------------------------- Enrichment ------------------------------ */

export function readArpTable(): Map<string, string> {
  const table = new Map<string, string>()
  try {
    const data = fs.readFileSync('/proc/net/arp', 'utf8')
    for (const line of data.split('\n').slice(1)) {
      const columns = line.trim().split(/\s+/)
      if (columns.length < 4) continue
      const ip = columns[0]
      const mac = columns[3]
      if (ip && mac && mac !== '00:00:00:00:00:00') table.set(ip, mac)
    }
  } catch {
    // /proc/net/arp is Linux-specific.
  }
  return table
}

export function enrichWithMac(results: ScanResult[]): ScanResult[] {
  const table = readArpTable()
  for (const result of results) {
    if (!result.up) continue
    const mac = table.get(result.ip)
    if (mac) result.mac = mac
  }
  return results
}

function reverseHostname(
  ip: string,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<string | undefined> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve(undefined)
      return
    }
    let settled = false
    const finish = (name?: string): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      resolve(name)
    }
    const onAbort = (): void => finish(undefined)
    const timer = setTimeout(() => finish(undefined), timeoutMs)
    signal?.addEventListener('abort', onAbort, { once: true })
    dns.promises
      .reverse(ip)
      .then((names) => finish(names[0]))
      .catch(() => finish(undefined))
  })
}

export async function enrichWithHostnames(
  results: ScanResult[],
  timeoutMs = 600,
  signal?: AbortSignal
): Promise<ScanResult[]> {
  const reachable = results.filter((result) => result.up)
  await mapWithConcurrency(
    reachable,
    REVERSE_DNS_CONCURRENCY,
    async (result) => {
      const name = await reverseHostname(result.ip, timeoutMs, signal)
      if (name) result.hostname = name
      return result
    },
    signal
  )
  return results
}
