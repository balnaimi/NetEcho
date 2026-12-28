import { describe, expect, it } from 'vitest'
import { buildMagicPacket, parseMac, wakeOnLan, wakeTargets } from '../src/main/wol'

describe('Wake-on-LAN', () => {
  it('parses the usual MAC address formats', () => {
    expect(parseMac('aa:bb:cc:dd:ee:ff')).toEqual([0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff])
    expect(parseMac('AA-BB-CC-DD-EE-FF')).toEqual([0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff])
    expect(parseMac('aabb.ccdd.eeff')).toEqual([0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff])
    expect(parseMac('not-a-mac')).toBeNull()
  })

  it('builds the 102-byte magic packet with sixteen MAC repetitions', () => {
    const packet = buildMagicPacket('01:02:03:04:05:06')
    expect(packet).not.toBeNull()
    expect(packet?.length).toBe(102)
    expect(packet?.subarray(0, 6)).toEqual(Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff]))
    const mac = Buffer.from([1, 2, 3, 4, 5, 6])
    for (let index = 0; index < 16; index += 1) {
      expect(packet?.subarray(6 + index * 6, 12 + index * 6)).toEqual(mac)
    }
    expect(buildMagicPacket('not-a-mac')).toBeNull()
  })

  it('uses broadcast targets and rejects a missing MAC', async () => {
    expect(wakeTargets()).toContain('255.255.255.255')
    await expect(wakeOnLan('not-a-mac')).resolves.toEqual({ ok: false, code: 'NO_MAC' })
  })

  it('reports successful targets and send failures', async () => {
    const sent: string[] = []
    const partial = await wakeOnLan(
      '01:02:03:04:05:06',
      ['192.168.1.255', '255.255.255.255'],
      async (_packet, target) => {
        sent.push(target)
        return target === '192.168.1.255'
      }
    )
    expect(partial).toEqual({ ok: true, targets: ['192.168.1.255'] })
    expect(sent).toEqual(['192.168.1.255', '255.255.255.255'])

    await expect(wakeOnLan('01:02:03:04:05:06', [], async () => false)).resolves.toEqual({
      ok: false,
      code: 'SEND_FAILED'
    })
  })
})
