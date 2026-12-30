import { createHmac } from 'node:crypto'

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

// What an authenticator app shows for a setup key (RFC 6238: SHA-1, six
// digits, 30 seconds), so tests can log in the way a person does.
export function totpCode(key: string, now = Date.now()): string {
  const bits = [...key].map((c) => BASE32.indexOf(c).toString(2).padStart(5, '0')).join('')
  const secret = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)))
  const hash = createHmac('sha1', secret).update(counter).digest()
  const value = hash.readUInt32BE(hash[hash.length - 1] & 15) & 0x7fffffff
  return String(value % 1_000_000).padStart(6, '0')
}
