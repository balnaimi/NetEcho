import { mkdtempSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ScanResult } from '../src/shared/types'
import {
  enrichWithVendor,
  loadOuiDatabase,
  lookupVendor,
  normalizeMac,
  ouiPrefix
} from '../src/main/oui'

function tempFile(name: string): string {
  return path.join(mkdtempSync(path.join(os.tmpdir(), 'netecho-oui-')), name)
}

describe('OUI vendor lookup', () => {
  it('normalizes MAC addresses and extracts the OUI prefix', () => {
    expect(normalizeMac('aa:bb:cc:dd:ee:ff')).toBe('AABBCCDDEEFF')
    expect(normalizeMac('AA-BB-CC-DD-EE-FF')).toBe('AABBCCDDEEFF')
    expect(normalizeMac('aabb.ccdd.eeff')).toBe('AABBCCDDEEFF')
    expect(normalizeMac(undefined)).toBe('')
    expect(ouiPrefix('aa:bb:cc:dd:ee:ff')).toBe('AABBCC')
    expect(ouiPrefix('nope')).toBeNull()
  })

  it('loads vendor names from a local database and caches the file', () => {
    const file = tempFile('oui.json')
    writeFileSync(
      file,
      JSON.stringify({
        aabbcc: 'Acme Devices\n1 Example Road\nExample City',
        '112233': 'Second Vendor',
        'not-a-key': 'Ignored',
        '445566': ''
      })
    )
    const database = loadOuiDatabase(file)
    expect(database.get('AABBCC')).toBe('Acme Devices')
    expect(database.get('112233')).toBe('Second Vendor')
    expect(database.size).toBe(2)
    expect(loadOuiDatabase(file)).toBe(database)
    expect(lookupVendor('aa:bb:cc:dd:ee:ff', database)).toBe('Acme Devices')
    expect(lookupVendor('11:22:33:44:55:66', database)).toBe('Second Vendor')
    expect(lookupVendor('44:55:66:77:88:99', database)).toBeUndefined()
    expect(lookupVendor('nope', database)).toBeUndefined()
  })

  it('returns an empty database for unreadable or malformed files', () => {
    const malformed = tempFile('bad.json')
    writeFileSync(malformed, '{not json')
    expect(loadOuiDatabase(malformed).size).toBe(0)
    expect(loadOuiDatabase(path.join(os.tmpdir(), 'missing-oui-file.json')).size).toBe(0)
  })

  it('annotates scan results that have a known MAC address', () => {
    const file = tempFile('oui.json')
    writeFileSync(file, JSON.stringify({ aabbcc: 'Acme Devices' }))
    const database = loadOuiDatabase(file)
    const results: ScanResult[] = [
      { ip: '192.168.1.10', up: true, ping: true, openPorts: [], mac: 'AA:BB:CC:DD:EE:FF' },
      { ip: '192.168.1.11', up: true, ping: true, openPorts: [], mac: '11:22:33:44:55:66' },
      { ip: '192.168.1.12', up: false, ping: false, openPorts: [], mac: 'AA:BB:CC:DD:EE:FF' }
    ]
    enrichWithVendor(results, database)
    expect(results[0]?.vendor).toBe('Acme Devices')
    expect(results[1]?.vendor).toBeUndefined()
    expect(results[2]?.vendor).toBeUndefined()
  })
})
