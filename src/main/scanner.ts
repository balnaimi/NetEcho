import { execFile } from 'node:child_process'
import dns from 'node:dns'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import { SCAN_LIMITS } from '../shared/constants'
import {
  IPV6_MAX,
  addressFamily,
  intToIp,
  intToIpv6,
  ipToInt,
  ipv6ToBigInt,
  isLinkLocalIPv6,
  isValidIPv6
} from '../shared/ip'
import type { IpRange, NetworkInterface, PortInfo, PortMode, ScanResult } from '../shared/types'
import { portList } from './ports'

export {
  addressFamily,
  intToIp,
  intToIpv6,
  ipToInt,
  ipv6ToBigInt,
  isLinkLocalIPv6,
  isValidIPv4,
  isValidIPv6,
  normalizeRange
} from '../shared/ip'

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
  const text = String(cidr).trim()
  const slash = text.lastIndexOf('/')
  if (slash === -1) return null
  const addressPart = text.slice(0, slash)
  const prefixPart = text.slice(slash + 1)
  if (!/^\d{1,3}$/.test(prefixPart)) return null

  if (addressPart.includes(':')) {
    const address = ipv6ToBigInt(addressPart)
    const prefix = Number(prefixPart)
    if (address === null || prefix < 0 || prefix > 128) return null
    const count = 1n << BigInt(128 - prefix)
    if (count > BigInt(MAX_RANGE_SIZE)) return null
    const mask = prefix === 0 ? 0n : (IPV6_MAX << BigInt(128 - prefix)) & IPV6_MAX
    const network = address & mask
    const last = network | (IPV6_MAX ^ mask)
    return {
      network: intToIpv6(network),
      broadcast: intToIpv6(last),
      start: intToIpv6(network),
      end: intToIpv6(last),
      count: Number(count),
      from: intToIpv6(network),
      to: intToIpv6(last),
      cidr: `${intToIpv6(network)}/${prefix}`,
      family: 'ipv6'
    }
  }

  const match = text.match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/)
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
    cidr: `${intToIp(network)}/${prefix}`,
    family: 'ipv4'
  }
}

export function* rangeIterator(from: string, to: string): Generator<string> {
  const family = addressFamily(from)
  if (!family || addressFamily(to) !== family) return
  if (family === 'ipv4') {
    const start = ipToInt(from)
    const end = ipToInt(to)
    if (start > end) return
    for (let value = start; value <= end; value += 1) yield intToIp(value)
    return
  }
  const starts = ipv6ToBigInt(from)
  const ends = ipv6ToBigInt(to)
  if (starts === null || ends === null || starts > ends) return
  for (let value = starts; value <= ends; value += 1n) {
    yield intToIpv6(value)
  }
}

/* ---------------------------- Host interfaces ---------------------------- */

export function listInterfaces(): NetworkInterface[] {
  const result: NetworkInterface[] = []
  for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.internal) continue
      const family = address.family === 'IPv4' ? 'ipv4' : address.family === 'IPv6' ? 'ipv6' : null
      if (!family) continue
      if (family === 'ipv6' && isLinkLocalIPv6(address.address)) continue
      const prefix = family === 'ipv4' ? maskToCidr(address.netmask) : -1
      const ipv6Cidr = family === 'ipv6' && address.cidr ? address.cidr : ''
      const cidr =
        family === 'ipv4' ? (prefix >= 0 ? `${address.address}/${prefix}` : '') : ipv6Cidr
      result.push({
        family,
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
  const ipv4Interfaces = interfaces.filter((entry) => entry.family === 'ipv4')
  const routeInterface = defaultRouteInterfaceName()
  if (routeInterface) {
    const match = ipv4Interfaces.find((entry) => entry.name === routeInterface)
    if (match) return match
  }
  return (
    ipv4Interfaces.find((entry) => entry.range && entry.range.count > 0) ??
    interfaces.find((entry) => entry.range && entry.range.count > 0) ??
    ipv4Interfaces[0] ??
    interfaces[0] ??
    null
  )
}

/* --------------------------------- Probes -------------------------------- */

function pingCommand(ip: string, timeoutMs: number): { command: string; args: string[] } | null {
  const family = addressFamily(ip)
  if (!family) return null
  if (family === 'ipv6') {
    if (process.platform === 'win32') {
      return { command: 'ping', args: ['-6', '-n', '1', '-w', String(timeoutMs), ip] }
    }
    if (process.platform === 'darwin') {
      return { command: 'ping6', args: ['-c', '1', '-W', String(timeoutMs), ip] }
    }
    return {
      command: 'ping',
      args: ['-6', '-c', '1', '-W', String(Math.max(1, Math.ceil(timeoutMs / 1000))), '-n', ip]
    }
  }
  if (process.platform === 'win32') {
    return { command: 'ping', args: ['-n', '1', '-w', String(timeoutMs), ip] }
  }
  if (process.platform === 'darwin') {
    return { command: 'ping', args: ['-c', '1', '-W', String(timeoutMs), '-n', ip] }
  }
  return {
    command: 'ping',
    args: ['-c', '1', '-W', String(Math.max(1, Math.ceil(timeoutMs / 1000))), '-n', ip]
  }
}

export function ping(
  ip: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal?: AbortSignal
): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false)
  const command = pingCommand(ip, timeoutMs)
  if (!command) return Promise.resolve(false)
  return new Promise((resolve) => {
    let settled = false
    const finish = (reachable: boolean): void => {
      if (settled) return
      settled = true
      resolve(reachable)
    }
    try {
      const child = execFile(
        command.command,
        command.args,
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

export function parseNeighborTable(output: string): Map<string, string> {
  const table = new Map<string, string>()
  for (const line of output.split('\n')) {
    const columns = line.trim().split(/\s+/)
    if (columns.length < 4) continue
    const ip = columns[0]
    if (!ip || !isValidIPv6(ip)) continue
    const lladdr = columns.indexOf('lladdr')
    if (lladdr === -1 || lladdr + 1 >= columns.length) continue
    const mac = columns[lladdr + 1]
    if (!mac || !/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(mac)) continue
    const normalized = ipv6ToBigInt(ip)
    if (normalized !== null) table.set(intToIpv6(normalized), mac)
  }
  return table
}

export function runCommand(command: string, args: string[], timeoutMs = 3000): Promise<string> {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: timeoutMs, windowsHide: true }, (error, stdout) =>
      resolve(error ? '' : stdout)
    ).on('error', () => resolve(''))
  })
}

export async function readIpv6NeighborTable(): Promise<Map<string, string>> {
  if (process.platform !== 'linux') return new Map()
  return parseNeighborTable(await runCommand('ip', ['-6', 'neigh', 'show']))
}

export async function enrichWithIpv6Neighbors(results: ScanResult[]): Promise<ScanResult[]> {
  if (!results.some((result) => result.up && addressFamily(result.ip) === 'ipv6')) return results
  const table = await readIpv6NeighborTable()
  for (const result of results) {
    if (!result.up || addressFamily(result.ip) !== 'ipv6') continue
    const mac = table.get(result.ip)
    if (mac) result.mac = mac
  }
  return results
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
