import { z } from 'zod'
import { SCAN_LIMITS, SUPPORTED_LANGUAGES, THEME_PREFERENCES, PORT_MODES } from './constants'

export const languageSchema = z.enum(SUPPORTED_LANGUAGES)
export const themePreferenceSchema = z.enum(THEME_PREFERENCES)
export const portModeSchema = z.enum(PORT_MODES)

export const settingsSchema = z
  .object({
    language: languageSchema,
    theme: themePreferenceSchema,
    portMode: portModeSchema,
    resolveHostnames: z.boolean(),
    timeoutMs: z.number().int().min(SCAN_LIMITS.minTimeoutMs).max(SCAN_LIMITS.maxTimeoutMs),
    concurrency: z.number().int().min(SCAN_LIMITS.minConcurrency).max(SCAN_LIMITS.maxConcurrency)
  })
  .strict()

export const settingsPatchSchema = settingsSchema.partial().strict()

export const portInfoSchema = z
  .object({
    port: z.number().int().min(1).max(65_535),
    service: z.string().min(1).max(80)
  })
  .strict()

export const ipv4Schema = z.string().max(15).min(7)

export const scanRequestSchema = z
  .object({
    from: ipv4Schema,
    to: ipv4Schema,
    portMode: portModeSchema,
    timeoutMs: z.number().int().min(SCAN_LIMITS.minTimeoutMs).max(SCAN_LIMITS.maxTimeoutMs),
    concurrency: z.number().int().min(SCAN_LIMITS.minConcurrency).max(SCAN_LIMITS.maxConcurrency),
    resolveHostnames: z.boolean()
  })
  .strict()

export const scanResultSchema = z
  .object({
    ip: ipv4Schema,
    up: z.boolean(),
    ping: z.boolean(),
    openPorts: z.array(portInfoSchema),
    mac: z.string().max(32).optional(),
    hostname: z.string().max(255).optional()
  })
  .strict()

export const deviceSchema = z
  .object({
    ip: ipv4Schema,
    mac: z.string().max(32),
    hostname: z.string().max(255),
    openPorts: z.array(portInfoSchema),
    firstSeen: z.string().datetime(),
    lastSeen: z.string().datetime()
  })
  .strict()

export const historyEntrySchema = z
  .object({
    id: z.string().min(1).max(100),
    at: z.string().datetime(),
    from: ipv4Schema,
    to: ipv4Schema,
    scanned: z.number().int().nonnegative(),
    found: z.number().int().nonnegative(),
    results: z.array(scanResultSchema),
    cancelled: z.boolean(),
    durationMs: z.number().int().nonnegative()
  })
  .strict()

export const devicesFileSchema = z.object({ devices: z.array(deviceSchema) }).strict()

export const historyFileSchema = z.object({ entries: z.array(historyEntrySchema) }).strict()

export const localeBundleSchema = z.record(z.string(), z.unknown())

export const saveTextRequestSchema = z
  .object({
    defaultName: z
      .string()
      .min(1)
      .max(180)
      .regex(/^[A-Za-z0-9._-]+$/),
    content: z.string().max(20_000_000)
  })
  .strict()

export const externalUrlSchema = z.string().max(2048)

export const historyIdSchema = z.string().min(1).max(100)
