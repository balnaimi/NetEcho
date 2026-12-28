import { SCAN_LIMITS } from './constants'
import type { IpFamily, IpRange } from './types'

export const IPV6_MAX = (1n << 128n) - 1n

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

export function ipv6ToBigInt(ip: string): bigint | null {
  let text = ip.trim()
  if (text.startsWith('[') && text.endsWith(']')) text = text.slice(1, -1)
  if (!text || text.includes('%') || !text.includes(':')) return null

  const lastColon = text.lastIndexOf(':')
  if (text.includes('.')) {
    const ipv4 = ipToInt(text.slice(lastColon + 1))
    if (ipv4 < 0) return null
    text = `${text.slice(0, lastColon + 1)}${((ipv4 >>> 16) & 0xffff).toString(16)}:${(
      ipv4 & 0xffff
    ).toString(16)}`
  }

  const halves = text.split('::')
  if (halves.length > 2) return null
  const left = halves[0] ? halves[0].split(':') : []
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  if (halves.length === 1 && left.length !== 8) return null
  const missing = 8 - left.length - right.length
  if (halves.length === 2 && missing < 1) return null
  const groups = [...left, ...Array<string>(Math.max(0, missing)).fill('0'), ...right]
  if (groups.length !== 8) return null

  let value = 0n
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) return null
    value = (value << 16n) | BigInt(Number.parseInt(group, 16))
  }
  return value
}

export function intToIpv6(value: bigint): string {
  if (value < 0n || value > IPV6_MAX) return ''
  const groups: string[] = []
  for (let index = 7; index >= 0; index -= 1) {
    groups.push(((value >> BigInt(index * 16)) & 0xffffn).toString(16).padStart(4, '0'))
  }
  let bestStart = -1
  let bestLength = 0
  let currentStart = -1
  let currentLength = 0
  for (let index = 0; index < groups.length; index += 1) {
    if (groups[index] === '0000') {
      if (currentStart === -1) currentStart = index
      currentLength += 1
      if (currentLength > bestLength) {
        bestStart = currentStart
        bestLength = currentLength
      }
    } else {
      currentStart = -1
      currentLength = 0
    }
  }
  const normalized = groups.map((group) => group.replace(/^0+(?=[0-9a-f])/i, ''))
  if (bestLength < 2) return normalized.join(':')
  const left = normalized.slice(0, bestStart).join(':')
  const right = normalized.slice(bestStart + bestLength).join(':')
  return `${left}::${right}`
}

export function isValidIPv6(ip: string): boolean {
  return ipv6ToBigInt(ip) !== null
}

export function isLinkLocalIPv6(ip: string): boolean {
  const value = ipv6ToBigInt(ip)
  return value !== null && value >> 118n === 0x3fan
}

export function addressFamily(ip: string): IpFamily | null {
  if (isValidIPv4(ip)) return 'ipv4'
  if (isValidIPv6(ip)) return 'ipv6'
  return null
}

export function compareIpAddresses(left: string, right: string): number {
  const leftFamily = addressFamily(left)
  const rightFamily = addressFamily(right)
  if (leftFamily && rightFamily && leftFamily !== rightFamily) {
    return leftFamily === 'ipv4' ? -1 : 1
  }
  if (leftFamily === 'ipv4' && rightFamily === 'ipv4') {
    return ipToInt(left) - ipToInt(right)
  }
  if (leftFamily === 'ipv6' && rightFamily === 'ipv6') {
    const a = ipv6ToBigInt(left)
    const b = ipv6ToBigInt(right)
    if (a !== null && b !== null) return a < b ? -1 : a > b ? 1 : 0
  }
  return left.localeCompare(right)
}

export function normalizeRange(from: string, to: string): IpRange {
  const fromFamily = addressFamily(from)
  const toFamily = addressFamily(to)
  if (!fromFamily || !toFamily) throw new Error('INVALID_RANGE')
  if (fromFamily !== toFamily) throw new Error('FAMILY_MISMATCH')

  if (fromFamily === 'ipv6') {
    const a = ipv6ToBigInt(from)
    const b = ipv6ToBigInt(to)
    if (a === null || b === null) throw new Error('INVALID_RANGE')
    const start = a < b ? a : b
    const end = a < b ? b : a
    const count = end - start + 1n
    if (count > BigInt(SCAN_LIMITS.maxHosts)) throw new Error('RANGE_TOO_LARGE')
    return {
      from: intToIpv6(start),
      to: intToIpv6(end),
      count: Number(count),
      family: 'ipv6'
    }
  }

  const start = Math.min(ipToInt(from), ipToInt(to))
  const end = Math.max(ipToInt(from), ipToInt(to))
  const count = end - start + 1
  if (count > SCAN_LIMITS.maxHosts) throw new Error('RANGE_TOO_LARGE')
  return { from: intToIp(start), to: intToIp(end), count, family: 'ipv4' }
}

export type RangeErrorCode = 'INVALID_RANGE' | 'FAMILY_MISMATCH' | 'RANGE_TOO_LARGE'

export function rangeErrorCode(error: unknown): RangeErrorCode {
  if (error instanceof Error) {
    if (error.message === 'RANGE_TOO_LARGE') return 'RANGE_TOO_LARGE'
    if (error.message === 'FAMILY_MISMATCH') return 'FAMILY_MISMATCH'
  }
  return 'INVALID_RANGE'
}
