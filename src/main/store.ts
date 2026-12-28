import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DEFAULT_SETTINGS } from '../shared/constants'
import { settingsSchema, settingsPatchSchema } from '../shared/schemas'
import type { Settings, SettingsPatch } from '../shared/types'

export interface StoreCodec<T> {
  parse(value: unknown): T
}

function atomicWrite(file: string, content: string): void {
  const directory = path.dirname(file)
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const temporary = `${file}.${process.pid}.${Date.now()}.tmp`
  try {
    writeFileSync(temporary, content, { encoding: 'utf8', mode: 0o600 })
    renameSync(temporary, file)
  } catch (error) {
    if (existsSync(temporary)) unlinkSync(temporary)
    throw error
  }
}

export class JsonStore<T> {
  constructor(
    private readonly file: string,
    private readonly codec: StoreCodec<T>
  ) {}

  read(): T | null {
    try {
      return this.codec.parse(JSON.parse(readFileSync(this.file, 'utf8')))
    } catch {
      return null
    }
  }

  write(value: T): void {
    atomicWrite(this.file, `${JSON.stringify(value, null, 2)}\n`)
  }

  clear(): void {
    try {
      unlinkSync(this.file)
    } catch {
      // There is nothing to clear when the file does not exist.
    }
  }
}

const settingsCodec: StoreCodec<Settings> = {
  parse(value: unknown): Settings {
    return settingsSchema.parse(value)
  }
}

export class SettingsStore {
  private readonly store: JsonStore<Settings>

  constructor(file: string) {
    this.store = new JsonStore(file, settingsCodec)
  }

  read(): Settings {
    const saved = this.store.read()
    if (saved) return saved
    return { ...DEFAULT_SETTINGS }
  }

  write(settings: Settings): Settings {
    const parsed = settingsSchema.parse(settings)
    this.store.write(parsed)
    return parsed
  }

  update(patch: SettingsPatch): Settings {
    const parsedPatch = settingsPatchSchema.parse(patch)
    return this.write({ ...this.read(), ...parsedPatch })
  }
}
