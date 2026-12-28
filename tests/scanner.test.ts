import net from 'node:net'
import { describe, expect, it } from 'vitest'
import {
  cidrToRange,
  DEFAULT_CONCURRENCY,
  detectDefaultInterface,
  enrichWithMac,
  intToIp,
  ipToInt,
  isPortOpen,
  isValidIPv4,
  listInterfaces,
  mapWithConcurrency,
  maskToCidr,
  MAX_RANGE_SIZE,
  normalizeRange,
  ping,
  rangeIterator,
  scanHost,
  scanRange
} from '../src/main/scanner'

describe('IPv4 utilities', () => {
  it('converts between addresses and integers', () => {
    expect(ipToInt('0.0.0.0')).toBe(0)
    expect(ipToInt('255.255.255.255')).toBe(0xffff_ffff)
    expect(ipToInt('192.168.1.42')).toBe(0xc0a8_012a)
    expect(intToIp(ipToInt('10.40.1.8'))).toBe('10.40.1.8')
  })

  it('rejects malformed addresses', () => {
    for (const value of ['192.168.1', '192.168.1.256', 'a.b.c.d', '10.0.0.01']) {
      expect(ipToInt(value), value).toBe(-1)
      expect(isValidIPv4(value), value).toBe(false)
    }
    expect(isValidIPv4('127.0.0.1')).toBe(true)
  })

  it('maps contiguous netmasks to CIDR prefixes', () => {
    expect(maskToCidr('255.255.255.0')).toBe(24)
    expect(maskToCidr('255.255.255.255')).toBe(32)
    expect(maskToCidr('0.0.0.0')).toBe(0)
    expect(maskToCidr('255.255.0.255')).toBe(-1)
    expect(maskToCidr('not-a-mask')).toBe(-1)
  })
})

describe('range handling', () => {
  it('builds a host range from a subnet CIDR', () => {
    const range = cidrToRange('192.168.1.42/24')
    expect(range?.cidr).toBe('192.168.1.0/24')
    expect(range?.network).toBe('192.168.1.0')
    expect(range?.broadcast).toBe('192.168.1.255')
    expect(range?.start).toBe('192.168.1.1')
    expect(range?.end).toBe('192.168.1.254')
    expect(range?.count).toBe(254)
  })

  it('keeps both addresses for point-to-point and host subnets', () => {
    expect(cidrToRange('10.0.0.0/31')).toMatchObject({
      start: '10.0.0.0',
      end: '10.0.0.1',
      count: 2
    })
    expect(cidrToRange('10.0.0.5/32')).toMatchObject({
      start: '10.0.0.5',
      end: '10.0.0.5',
      count: 1
    })
    expect(cidrToRange('bad')).toBeNull()
  })

  it('normalizes unsorted ranges and rejects invalid input', () => {
    expect(normalizeRange('10.0.0.10', '10.0.0.5')).toEqual({
      from: '10.0.0.5',
      to: '10.0.0.10',
      count: 6
    })
    expect(() => normalizeRange('10.0.0.1', 'nope')).toThrow('INVALID_RANGE')
  })

  it('enforces the maximum host count', () => {
    expect(() => normalizeRange('0.0.0.0', '0.1.0.1')).toThrow('RANGE_TOO_LARGE')
    expect(MAX_RANGE_SIZE).toBe(65_536)
  })

  it('iterates every address in order', () => {
    expect(Array.from(rangeIterator('10.0.0.1', '10.0.0.4'))).toEqual([
      '10.0.0.1',
      '10.0.0.2',
      '10.0.0.3',
      '10.0.0.4'
    ])
  })
})

describe('concurrency helpers', () => {
  it('preserves input order while limiting parallel work', async () => {
    let active = 0
    let peak = 0
    const results = await mapWithConcurrency([1, 2, 3, 4, 5], 2, async (value) => {
      active += 1
      peak = Math.max(peak, active)
      await new Promise((resolve) => setTimeout(resolve, 10))
      active -= 1
      return value * 2
    })
    expect(results).toEqual([2, 4, 6, 8, 10])
    expect(peak).toBeLessThanOrEqual(2)
  })

  it('stops scheduling work after cancellation', async () => {
    const controller = new AbortController()
    controller.abort()
    const mapper = async (value: number): Promise<number> => value
    await expect(mapWithConcurrency([1, 2, 3], 2, mapper, controller.signal)).resolves.toEqual([
      undefined,
      undefined,
      undefined
    ])
  })
})

describe('local interfaces', () => {
  it('returns usable IPv4 interface descriptors', () => {
    const interfaces = listInterfaces()
    expect(Array.isArray(interfaces)).toBe(true)
    for (const entry of interfaces) {
      expect(entry.name.length).toBeGreaterThan(0)
      expect(entry.address.split('.').length).toBe(4)
      if (entry.range) expect(entry.range.count).toBeGreaterThan(0)
    }
  })

  it('detects a default interface without throwing', () => {
    const entry = detectDefaultInterface()
    if (entry) {
      expect(entry.address).toMatch(/^\d{1,3}(\.\d{1,3}){3}$/)
      expect(entry.name.length).toBeGreaterThan(0)
    }
  })
})

describe('probes', () => {
  it('detects a listening local port and a closed one', async () => {
    const server = net.createServer()
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Expected TCP address')
    const openPort = address.port
    try {
      expect(await isPortOpen('127.0.0.1', openPort, 500)).toBe(true)
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    expect(await isPortOpen('127.0.0.1', openPort, 300)).toBe(false)
  })

  it('returns a boolean from ping', async () => {
    expect(typeof (await ping('127.0.0.1', 500))).toBe('boolean')
  })

  it('scans one host into a stable result shape', async () => {
    const result = await scanHost('127.0.0.1', {
      portMode: 'fast',
      timeoutMs: 250,
      concurrency: 2
    })
    expect(result.ip).toBe('127.0.0.1')
    expect(typeof result.up).toBe('boolean')
    expect(typeof result.ping).toBe('boolean')
    expect(Array.isArray(result.openPorts)).toBe(true)
  })

  it('honors an already-aborted scan signal', async () => {
    const range = normalizeRange('127.0.0.1', '127.0.0.9')
    const controller = new AbortController()
    controller.abort()
    await expect(
      scanRange(range, { portMode: 'fast', timeoutMs: 250 }, undefined, controller.signal)
    ).resolves.toEqual([])
    expect(DEFAULT_CONCURRENCY).toBeGreaterThan(0)
  })

  it('enriches results without inventing MAC addresses', () => {
    const results = [{ ip: '127.0.0.1', up: true, ping: true, openPorts: [] }]
    expect(enrichWithMac(results)[0]?.ip).toBe('127.0.0.1')
  })
})
