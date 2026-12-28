import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/shared/constants'
import { JsonStore, SettingsStore } from '../src/main/store'

function tempFile(name: string): string {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'netecho-'))
  return path.join(directory, name)
}

describe('settings store', () => {
  it('starts in English with safe scan defaults', () => {
    const store = new SettingsStore(tempFile('settings.json'))
    expect(store.read()).toEqual(DEFAULT_SETTINGS)
    expect(store.read().language).toBe('en')
  })

  it('persists partial updates atomically', () => {
    const file = tempFile('settings.json')
    const store = new SettingsStore(file)
    const next = store.update({ theme: 'dark', timeoutMs: 900 })
    expect(next.theme).toBe('dark')
    expect(next.timeoutMs).toBe(900)
    expect(JSON.parse(readFileSync(file, 'utf8')).theme).toBe('dark')
    expect(new SettingsStore(file).read()).toEqual(next)
  })

  it('rejects out-of-range values', () => {
    const store = new SettingsStore(tempFile('settings.json'))
    expect(() => store.update({ concurrency: 2 })).toThrow()
    expect(() => store.update({ timeoutMs: 10_000 })).toThrow()
  })

  it('falls back to defaults when the file is corrupt', () => {
    const file = tempFile('settings.json')
    writeFileSync(file, '{broken')
    expect(new SettingsStore(file).read()).toEqual(DEFAULT_SETTINGS)
  })
})

describe('JSON store', () => {
  const codec = {
    parse(value: unknown): { items: number[] } {
      const record = value as { items?: unknown }
      if (!record || !Array.isArray(record.items)) throw new Error('bad data')
      return { items: record.items as number[] }
    }
  }

  it('round-trips, overwrites and clears data', () => {
    const store = new JsonStore(tempFile('items.json'), codec)
    expect(store.read()).toBeNull()
    store.write({ items: [1] })
    expect(store.read()).toEqual({ items: [1] })
    store.write({ items: [1, 2, 3] })
    expect(store.read()).toEqual({ items: [1, 2, 3] })
    store.clear()
    expect(store.read()).toBeNull()
  })

  it('returns null for corrupt or invalid files', () => {
    const file = tempFile('items.json')
    writeFileSync(file, '{nope')
    expect(new JsonStore(file, codec).read()).toBeNull()
    writeFileSync(file, JSON.stringify({ items: 'not-an-array' }))
    expect(new JsonStore(file, codec).read()).toBeNull()
  })
})
