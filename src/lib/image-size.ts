// Pixel dimensions read from an image file's header, without decoding it.
// Used to refuse "pixel bombs" (a small file declaring a huge canvas that
// every athlete's browser would try to decode) and 1x1 tracking pixels.

export type SizedImageExt = 'png' | 'jpg' | 'gif' | 'webp' | 'ico'

export interface ImageSize {
  width: number
  height: number
}

const be16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1]
const le16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8)
const le24 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16)
const be32 = (b: Uint8Array, i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3]
const tag = (b: Uint8Array, i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3])

function pngSize(b: Uint8Array): ImageSize | null {
  // Signature (8), IHDR length (4), "IHDR" (4), width (4), height (4).
  if (b.length < 24 || tag(b, 12) !== 'IHDR') return null
  return { width: be32(b, 16), height: be32(b, 20) }
}

function gifSize(b: Uint8Array): ImageSize | null {
  return b.length < 10 ? null : { width: le16(b, 6), height: le16(b, 8) }
}

function webpSize(b: Uint8Array): ImageSize | null {
  if (b.length < 30) return null
  const chunk = tag(b, 12)
  if (chunk === 'VP8 ') {
    // Key frames carry the start code 9d 01 2a right before the size.
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null
    return { width: le16(b, 26) & 0x3fff, height: le16(b, 28) & 0x3fff }
  }
  if (chunk === 'VP8L') {
    const [b0, b1, b2, b3] = [b[21], b[22], b[23], b[24]]
    return {
      width: 1 + (((b1 & 0x3f) << 8) | b0),
      height: 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)),
    }
  }
  if (chunk === 'VP8X') return { width: 1 + le24(b, 24), height: 1 + le24(b, 27) }
  return null
}

// Start-of-frame markers carry the size; C4 (DHT), C8 (JPG) and CC (DAC) don't.
const isSof = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc

function jpegSize(b: Uint8Array): ImageSize | null {
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null
    const marker = b[i + 1]
    if (marker === 0xff) {
      i += 1 // fill byte
      continue
    }
    if (isSof(marker)) return { width: be16(b, i + 7), height: be16(b, i + 5) }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2 // markers with no length
      continue
    }
    i += 2 + be16(b, i + 2)
  }
  return null
}

const le32 = (b: Uint8Array, i: number) => (le16(b, i) + le16(b, i + 2) * 0x10000) >>> 0
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47]

// One ICO entry's real size. The directory's size bytes stop at 255 (0 means
// "256 or more"), so an embedded PNG could hide a huge canvas behind them:
// read its own IHDR, and a BMP's own header, instead.
function icoEntrySize(b: Uint8Array, entry: number): ImageSize | null {
  const offset = le32(b, entry + 12)
  if (offset + 24 > b.length) return null
  if (PNG_SIGNATURE.every((byte, i) => b[offset + i] === byte)) return pngSize(b.subarray(offset))
  // BITMAPINFOHEADER: width at +4, height at +8 (doubled: image + AND mask).
  const width = le32(b, offset + 4)
  const height = Math.floor(le32(b, offset + 8) / 2)
  return { width, height }
}

// The largest entry; null if any entry can't be read (refuse, don't guess).
function icoSize(b: Uint8Array): ImageSize | null {
  const count = le16(b, 4)
  let best: ImageSize | null = null
  for (let k = 0; k < count; k++) {
    const entry = 6 + 16 * k
    if (entry + 16 > b.length) return null
    const size = icoEntrySize(b, entry)
    if (!size) return null
    if (!best || size.width * size.height > best.width * best.height) best = size
  }
  return best
}

const READERS: Record<SizedImageExt, (bytes: Uint8Array) => ImageSize | null> = {
  png: pngSize,
  gif: gifSize,
  webp: webpSize,
  jpg: jpegSize,
  ico: icoSize,
}

// Null when the header is truncated or unreadable.
export function imageSize(bytes: Uint8Array, ext: SizedImageExt): ImageSize | null {
  return READERS[ext](bytes)
}
