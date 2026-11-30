import { describe, expect, it } from 'vitest'
import { imageSize } from '@/lib/image-size'

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)))

describe('imageSize', () => {
  it('reads PNG IHDR', () => {
    const png = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13], 'IHDR', [0, 0, 1, 0, 0, 0, 0, 0xc0])
    expect(imageSize(png, 'png')).toEqual({ width: 256, height: 192 })
  })

  it('reads GIF logical screen size', () => {
    expect(imageSize(bytes('GIF89a', [0x20, 0, 0x10, 0]), 'gif')).toEqual({ width: 32, height: 16 })
  })

  it('reads JPEG start-of-frame after skipping other segments and fill bytes', () => {
    const jpeg = bytes([0xff, 0xd8, 0xff, 0xe1, 0, 4, 9, 9, 0xff, 0xff, 0xc2, 0, 11, 8, 0, 50, 0, 100, 3, 0, 0])
    expect(imageSize(jpeg, 'jpg')).toEqual({ width: 100, height: 50 })
  })

  it('reads all three WebP flavours', () => {
    const riff = (chunk: string, payload: number[]) => bytes('RIFF', [0, 0, 0, 0], 'WEBP', chunk, payload)
    // chunk size (4), frame tag (3), start code 9d 01 2a, then 14-bit width/height.
    const lossy = riff('VP8 ', [0, 0, 0, 0, 0, 0, 0, 0x9d, 0x01, 0x2a, 64, 0, 32, 0])
    expect(imageSize(lossy, 'webp')).toEqual({ width: 64, height: 32 })
    // VP8L: 14-bit width-1 / height-1 packed after the 0x2f signature byte.
    const lossless = riff('VP8L', [0, 0, 0, 0, 0x2f, 63, 0xc0, 15, 0, 0, 0, 0, 0, 0])
    expect(imageSize(lossless, 'webp')).toEqual({ width: 64, height: 64 })
    const extended = riff('VP8X', [0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0x03, 0, 0x7f, 0, 0])
    expect(imageSize(extended, 'webp')).toEqual({ width: 1024, height: 128 })
  })

  const le32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff]
  const be32 = (n: number) => le32(n).reverse()
  // Directory entry: w, h, palette, reserved, planes, bpp, data size, data offset.
  const icoEntry = (w: number, h: number, offset: number) => [w, h, 0, 0, 1, 0, 32, 0, ...le32(24), ...le32(offset)]
  const bmp = (w: number, h: number) => [...le32(40), ...le32(w), ...le32(h * 2), ...new Array(12).fill(0)]
  const pngHead = (w: number, h: number) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, ...be32(w), ...be32(h)]

  it('takes the largest ICO entry, reading each image’s own header', () => {
    const ico = bytes([0, 0, 1, 0, 2, 0], icoEntry(16, 16, 38), icoEntry(0, 0, 62), bmp(16, 16), pngHead(256, 256))
    expect(imageSize(ico, 'ico')).toEqual({ width: 256, height: 256 })
  })

  it('sees through an ICO directory that understates an embedded PNG (pixel bomb)', () => {
    const ico = bytes([0, 0, 1, 0, 1, 0], icoEntry(0, 0, 22), pngHead(7000, 7000))
    expect(imageSize(ico, 'ico')).toEqual({ width: 7000, height: 7000 })
  })

  it('refuses an ICO entry pointing past the end of the file', () => {
    expect(imageSize(bytes([0, 0, 1, 0, 1, 0], icoEntry(32, 32, 9999)), 'ico')).toBeNull()
  })

  it('is null for a truncated header', () => {
    expect(imageSize(bytes([0x89, 0x50]), 'png')).toBeNull()
    expect(imageSize(bytes([0xff, 0xd8, 0xff, 0xe0]), 'jpg')).toBeNull()
    expect(imageSize(bytes('RIFF', [0, 0, 0, 0], 'WEBP'), 'webp')).toBeNull()
  })
})
