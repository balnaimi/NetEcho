import { describe, expect, it } from 'vitest'
import { COMMON_PORTS, FAST_PORT_NUMBERS, FAST_PORTS, portList } from '../src/main/ports'

describe('service port list', () => {
  it('contains unique, valid TCP ports with labels', () => {
    const numbers = COMMON_PORTS.map((entry) => entry.port)
    expect(new Set(numbers).size).toBe(numbers.length)
    for (const entry of COMMON_PORTS) {
      expect(entry.port).toBeGreaterThan(0)
      expect(entry.port).toBeLessThanOrEqual(65_535)
      expect(entry.service.trim().length).toBeGreaterThan(0)
    }
  })

  it('keeps the fast mode as a strict subset of the extended list', () => {
    const common = new Set(COMMON_PORTS.map((entry) => entry.port))
    for (const entry of FAST_PORTS) expect(common.has(entry.port)).toBe(true)
    expect(FAST_PORTS.length).toBeLessThan(COMMON_PORTS.length)
    expect(FAST_PORT_NUMBERS.slice().sort((left, right) => left - right)).toEqual(
      FAST_PORTS.map((entry) => entry.port).sort((left, right) => left - right)
    )
  })

  it('selects the list for a mode', () => {
    expect(portList('fast')).toBe(FAST_PORTS)
    expect(portList('full')).toBe(COMMON_PORTS)
  })
})
