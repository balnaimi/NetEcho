import dgram from 'node:dgram'
import type { WakeOnLanResult } from '../shared/types'
import { cidrToRange, listInterfaces } from './scanner'

export const WOL_PORT = 9
const SEND_TIMEOUT_MS = 1500

export function parseMac(mac: string): number[] | null {
  const hex = mac.replace(/[:-]/g, '').replace(/\./g, '')
  if (!/^[0-9a-f]{12}$/i.test(hex)) return null
  const bytes: number[] = []
  for (let index = 0; index < hex.length; index += 2) {
    bytes.push(Number.parseInt(hex.slice(index, index + 2), 16))
  }
  return bytes
}

export function buildMagicPacket(mac: string): Buffer | null {
  const bytes = parseMac(mac)
  if (!bytes) return null
  const packet = Buffer.alloc(102, 0xff)
  for (let index = 0; index < 16; index += 1) {
    Buffer.from(bytes).copy(packet, 6 + index * 6)
  }
  return packet
}

export function wakeTargets(): string[] {
  const targets = new Set<string>(['255.255.255.255'])
  for (const entry of listInterfaces()) {
    if (entry.family !== 'ipv4' || !entry.cidr) continue
    const range = cidrToRange(entry.cidr)
    if (range?.family === 'ipv4' && range.broadcast) targets.add(range.broadcast)
  }
  return Array.from(targets)
}

function sendPacket(packet: Buffer, target: string): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false
    const socket = dgram.createSocket('udp4')
    const timer = setTimeout(() => finish(false), SEND_TIMEOUT_MS)
    function finish(sent: boolean): void {
      if (settled) return
      settled = true
      clearTimeout(timer)
      socket.removeAllListeners()
      try {
        socket.close()
      } catch {
        // The socket can already be closing after a bind or send error.
      }
      resolve(sent)
    }
    socket.once('error', () => finish(false))
    socket.bind(() => {
      try {
        socket.setBroadcast(true)
        socket.send(packet, WOL_PORT, target, (error) => finish(!error))
      } catch {
        finish(false)
      }
    })
  })
}

export async function wakeOnLan(
  mac: string,
  targets = wakeTargets(),
  send: (packet: Buffer, target: string) => Promise<boolean> = sendPacket
): Promise<Extract<WakeOnLanResult, { ok: true }> | { ok: false; code: 'NO_MAC' | 'SEND_FAILED' }> {
  const packet = buildMagicPacket(mac)
  if (!packet) return { ok: false, code: 'NO_MAC' }
  const attempted = targets.length > 0 ? targets : ['255.255.255.255']
  const outcomes = await Promise.all(attempted.map((target) => send(packet, target)))
  const delivered = attempted.filter((_, index) => outcomes[index])
  if (delivered.length === 0) return { ok: false, code: 'SEND_FAILED' }
  return { ok: true, targets: delivered }
}
