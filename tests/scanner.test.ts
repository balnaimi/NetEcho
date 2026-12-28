import net from 'node:net'
import os, { type NetworkInterfaceInfo } from 'node:os'
import { describe, expect, it, vi } from 'vitest'
import {
  addressFamily,
  cidrToRange,
  DEFAULT_CONCURRENCY,
  detectDefaultInterface,
  enrichWithHostnames,
  enrichWithIpv6Neighbors,
  enrichWithMac,
  intToIp,
  intToIpv6,
  ipToInt,
  ipv6ToBigInt,
  isPortOpen,
  isLinkLocalIPv6,
  isValidIPv4,
  isValidIPv6,
  listInterfaces,
  mapWithConcurrency,
  maskToCidr,
  MAX_RANGE_SIZE,
  normalizeRange,
  parseNeighborTable,
  ping,
  rangeIterator,
  readIpv6NeighborTable,
  runCommand,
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
    expect(range?.family).toBe('ipv4')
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
      count: 6,
      family: 'ipv4'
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

describe('IPv6 utilities', () => {
  it('parses, validates and compresses IPv6 addresses', () => {
    expect(ipv6ToBigInt('::')).toBe(0n)
    expect(ipv6ToBigInt('::1')).toBe(1n)
    expect(ipv6ToBigInt('[2001:db8::1]')).toBe(0x2001_0db8_0000_0000_0000_0000_0000_0001n)
    expect(ipv6ToBigInt('::ffff:192.168.1.1')).not.toBeNull()
    expect(intToIpv6(0n)).toBe('::')
    expect(intToIpv6(1n)).toBe('::1')
    expect(intToIpv6(0x2001_0db8_0000_0000_0000_0000_0000_0001n)).toBe('2001:db8::1')
    expect(intToIpv6(0xffff_ffff_ffff_ffff_ffff_ffff_ffff_ffffn)).toBe(
      'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'
    )
    expect(intToIpv6(-1n)).toBe('')
    expect(addressFamily('::1')).toBe('ipv6')
    expect(addressFamily('127.0.0.1')).toBe('ipv4')
    expect(isLinkLocalIPv6('fe80::1')).toBe(true)
    expect(isLinkLocalIPv6('fe90::1')).toBe(true)
    expect(isLinkLocalIPv6('febf::1')).toBe(true)
    expect(isLinkLocalIPv6('fec0::1')).toBe(false)
    expect(isLinkLocalIPv6('2001:db8::1')).toBe(false)
    expect(isLinkLocalIPv6('nope')).toBe(false)
    for (const value of ['2001:db8:::1', '::1%eth0', '1:2:3:4:5:6:7:8:9', '192.168.1.1', '']) {
      expect(isValidIPv6(value), value).toBe(false)
    }
    expect(isValidIPv6('2001:db8::1')).toBe(true)
  })

  it('normalizes IPv6 ranges and enforces the scan limit', () => {
    expect(normalizeRange('2001:db8::10', '2001:db8::5')).toEqual({
      from: '2001:db8::5',
      to: '2001:db8::10',
      count: 12,
      family: 'ipv6'
    })
    expect(() => normalizeRange('192.168.1.1', '2001:db8::1')).toThrow('FAMILY_MISMATCH')
    expect(() => normalizeRange('2001:db8::', '2001:db8::ffff:ffff:ffff:ffff')).toThrow(
      'RANGE_TOO_LARGE'
    )
    expect(Array.from(rangeIterator('2001:db8::', '2001:db8::2'))).toEqual([
      '2001:db8::',
      '2001:db8::1',
      '2001:db8::2'
    ])
  })

  it('derives IPv6 subnet ranges within the scan limit', () => {
    expect(cidrToRange('2001:db8::/64')).toBeNull()
    expect(cidrToRange('2001:db8::/126')).toMatchObject({
      start: '2001:db8::',
      end: '2001:db8::3',
      count: 4,
      family: 'ipv6',
      cidr: '2001:db8::/126'
    })
    expect(cidrToRange('2001:db8::1/128')).toMatchObject({
      network: '2001:db8::1',
      broadcast: '2001:db8::1',
      count: 1,
      family: 'ipv6'
    })
  })

  it('reads MAC addresses from an IPv6 neighbor table', () => {
    const table = parseNeighborTable(
      [
        '2001:db8::1 dev eth0 lladdr AA:BB:CC:DD:EE:FF REACHABLE',
        'fe80::2 dev eth0 lladdr 10:20:30:40:50:60 STALE',
        '2001:db8::3 dev eth0 FAILED'
      ].join('\n')
    )
    expect(table.get('2001:db8::1')).toBe('AA:BB:CC:DD:EE:FF')
    expect(table.get('fe80::2')).toBe('10:20:30:40:50:60')
    expect(table.has('2001:db8::3')).toBe(false)
  })

  it('runs helper commands and enriches IPv6 neighbors', async () => {
    const success = await runCommand(process.execPath, ['-e', 'process.stdout.write("neighbor")'])
    expect(success).toBe('neighbor')
    expect(await runCommand(process.execPath, ['-e', 'process.exit(1)'])).toBe('')
    expect(await readIpv6NeighborTable()).toBeInstanceOf(Map)
    const results = [{ ip: '::1', up: true, ping: true, openPorts: [] }]
    await expect(enrichWithIpv6Neighbors(results)).resolves.toBe(results)
  })
})

describe('local interfaces', () => {
  it('returns usable interface descriptors', () => {
    const interfaces = listInterfaces()
    expect(Array.isArray(interfaces)).toBe(true)
    for (const entry of interfaces) {
      expect(entry.name.length).toBeGreaterThan(0)
      if (entry.family === 'ipv4') {
        expect(entry.address.split('.').length).toBe(4)
      } else {
        expect(isValidIPv6(entry.address)).toBe(true)
        expect(entry.address.toLowerCase().startsWith('fe80:')).toBe(false)
      }
      if (entry.range) expect(entry.range.count).toBeGreaterThan(0)
    }
  })

  it('detects a default interface without throwing', () => {
    const entry = detectDefaultInterface()
    if (entry) {
      if (entry.family === 'ipv4') {
        expect(entry.address).toMatch(/^\d{1,3}(\.\d{1,3}){3}$/)
      } else {
        expect(isValidIPv6(entry.address)).toBe(true)
      }
      expect(entry.name.length).toBeGreaterThan(0)
    }
  })

  it('skips internal and link-local addresses and exposes IPv6 range limits', () => {
    const address = (
      entry: Partial<NetworkInterfaceInfo> & Pick<NetworkInterfaceInfo, 'address' | 'family'>
    ): NetworkInterfaceInfo => ({
      netmask: '255.255.255.0',
      mac: 'aa:bb:cc:dd:ee:ff',
      internal: false,
      cidr: null,
      scopeid: 0,
      ...entry
    })
    const spy = vi.spyOn(os, 'networkInterfaces').mockReturnValue({
      eth0: [
        address({
          address: '192.168.1.5',
          family: 'IPv4',
          cidr: '192.168.1.5/24'
        }),
        address({
          address: '2001:db8::5',
          family: 'IPv6',
          cidr: '2001:db8::5/64'
        }),
        address({
          address: 'fe80::5',
          family: 'IPv6',
          cidr: 'fe80::5/64'
        }),
        address({
          address: 'fe90::5',
          family: 'IPv6',
          cidr: 'fe90::5/64'
        }),
        address({
          address: 'febf::5',
          family: 'IPv6',
          cidr: 'febf::5/64'
        }),
        address({
          address: '127.0.0.1',
          family: 'IPv4',
          internal: true,
          cidr: '127.0.0.1/8'
        })
      ]
    })
    try {
      const entries = listInterfaces()
      expect(entries).toHaveLength(2)
      expect(entries[0]).toMatchObject({
        family: 'ipv4',
        address: '192.168.1.5',
        cidr: '192.168.1.5/24',
        range: { family: 'ipv4', count: 254 }
      })
      expect(entries[1]).toMatchObject({
        family: 'ipv6',
        address: '2001:db8::5',
        cidr: '2001:db8::5/64',
        range: null
      })
    } finally {
      spy.mockRestore()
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

  it('returns a boolean from an IPv6 ping', async () => {
    expect(typeof (await ping('::1', 500))).toBe('boolean')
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

  it('scans a small range and reports each host', async () => {
    const range = normalizeRange('127.0.0.1', '127.0.0.2')
    const progress: string[] = []
    const results = await scanRange(
      range,
      { portMode: 'fast', timeoutMs: 150, concurrency: 2 },
      (info) => {
        progress.push(info.current)
      }
    )
    expect(results.map((result) => result.ip)).toEqual(['127.0.0.1', '127.0.0.2'])
    expect(progress).toHaveLength(2)
  })

  it('enriches results without inventing MAC addresses', () => {
    const results = [{ ip: '127.0.0.1', up: true, ping: true, openPorts: [] }]
    expect(enrichWithMac(results)[0]?.ip).toBe('127.0.0.1')
  })

  it('resolves optional reverse hostnames', async () => {
    const results = [{ ip: '127.0.0.1', up: true, ping: true, openPorts: [] }]
    await expect(enrichWithHostnames(results, 100)).resolves.toBe(results)
    expect(results[0]?.ip).toBe('127.0.0.1')
  })
})
