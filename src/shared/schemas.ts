import { z } from 'zod'
import {
  SCAN_LIMITS,
  SUPPORTED_LANGUAGES,
  THEME_PREFERENCES,
  UI_MODES,
  PORT_MODES
} from './constants'

export const languageSchema = z.enum(SUPPORTED_LANGUAGES)
export const themePreferenceSchema = z.enum(THEME_PREFERENCES)
export const uiModeSchema = z.enum(UI_MODES)
export const portModeSchema = z.enum(PORT_MODES)

export const settingsSchema = z
  .object({
    language: languageSchema,
    theme: themePreferenceSchema,
    uiMode: uiModeSchema.default('simple'),
    portMode: portModeSchema,
    resolveHostnames: z.boolean(),
    timeoutMs: z.number().int().min(SCAN_LIMITS.minTimeoutMs).max(SCAN_LIMITS.maxTimeoutMs),
    concurrency: z.number().int().min(SCAN_LIMITS.minConcurrency).max(SCAN_LIMITS.maxConcurrency),
    scheduleEnabled: z.boolean().default(false),
    scheduleIntervalMinutes: z.number().int().min(5).max(1440).default(60),
    scheduleFrom: z.string().max(64).default(''),
    scheduleTo: z.string().max(64).default(''),
    notifyNewDevices: z.boolean().default(true)
  })
  .strict()

export const settingsPatchSchema = z
  .object({
    language: languageSchema.optional(),
    theme: themePreferenceSchema.optional(),
    uiMode: uiModeSchema.optional(),
    portMode: portModeSchema.optional(),
    resolveHostnames: z.boolean().optional(),
    timeoutMs: z
      .number()
      .int()
      .min(SCAN_LIMITS.minTimeoutMs)
      .max(SCAN_LIMITS.maxTimeoutMs)
      .optional(),
    concurrency: z
      .number()
      .int()
      .min(SCAN_LIMITS.minConcurrency)
      .max(SCAN_LIMITS.maxConcurrency)
      .optional(),
    scheduleEnabled: z.boolean().optional(),
    scheduleIntervalMinutes: z.number().int().min(5).max(1440).optional(),
    scheduleFrom: z.string().max(64).optional(),
    scheduleTo: z.string().max(64).optional(),
    notifyNewDevices: z.boolean().optional()
  })
  .partial()
  .strict()

export const portInfoSchema = z
  .object({
    port: z.number().int().min(1).max(65_535),
    service: z.string().min(1).max(80)
  })
  .strict()

export const addressSchema = z.string().max(64).min(2)

export const scanRequestSchema = z
  .object({
    from: addressSchema,
    to: addressSchema,
    portMode: portModeSchema,
    timeoutMs: z.number().int().min(SCAN_LIMITS.minTimeoutMs).max(SCAN_LIMITS.maxTimeoutMs),
    concurrency: z.number().int().min(SCAN_LIMITS.minConcurrency).max(SCAN_LIMITS.maxConcurrency),
    resolveHostnames: z.boolean()
  })
  .strict()

export const scanResultSchema = z
  .object({
    ip: addressSchema,
    up: z.boolean(),
    ping: z.boolean(),
    openPorts: z.array(portInfoSchema),
    mac: z.string().max(32).optional(),
    hostname: z.string().max(255).optional(),
    vendor: z.string().max(200).optional()
  })
  .strict()

export const deviceSchema = z
  .object({
    ip: addressSchema,
    mac: z.string().max(32),
    hostname: z.string().max(255),
    openPorts: z.array(portInfoSchema),
    firstSeen: z.string().datetime(),
    lastSeen: z.string().datetime(),
    vendor: z.string().max(200).default(''),
    label: z.string().max(120).default(''),
    notes: z.string().max(1000).default('')
  })
  .strict()

export const historyEntrySchema = z
  .object({
    id: z.string().min(1).max(100),
    at: z.string().datetime(),
    from: addressSchema,
    to: addressSchema,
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

export const deviceMetadataRequestSchema = z
  .object({
    ip: addressSchema,
    label: z.string().max(120),
    notes: z.string().max(1000)
  })
  .strict()
