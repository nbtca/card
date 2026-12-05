// The badge's card bundle. Pure packing only, so node can test it; drawing lives in badge.ts.
export const MAGIC = "NBCD"
export const VERSION = 1
// The badge keeps the bundle in a 2 MB flash partition whose first 4 KB is its own header.
export const MAX_BUNDLE = 2 * 1024 * 1024 - 4096
export const TOO_LARGE = "卡片超出了吧唧的存储空间。换一张简单些的背景或人像照片试试，细节少、颜色平的图更容易放下。"

export class BundleTooLarge extends Error {
  override name = "BundleTooLarge"
  size: number
  constructor(size: number) {
    super(TOO_LARGE)
    this.size = size
  }
}
export const HEADER = 20

export const Face = { front: 0, back: 1 } as const
export const Format = { rgb565: 1, a8: 2, rgb565a8: 3 } as const
type FormatId = (typeof Format)[keyof typeof Format]

export interface Layer {
  face: 0 | 1
  format: FormatId
  depth: number
  w: number
  h: number
  x: number
  y: number
  raw: Uint8Array
}

export interface Meta {
  v: 1
  name: string
  alias: string
  sub: string
  rendered_at: number
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export const USER_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

// 256 is not a multiple of 31, so bytes at or above 248 are drawn again to keep every letter equally likely.
export function userCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  let code = ""
  while (code.length < 8) {
    for (const b of random(16)) {
      if (b < 248 && code.length < 8) code += USER_CODE_ALPHABET[b % 31]
    }
  }
  return code
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

// Ordered dither before truncating to 5-6-5, so the sky's long gradients do not band on the badge.
export function rgb565(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number) {
  const out = new Uint8Array(w * h * 2)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const t = BAYER[(y & 3) * 4 + (x & 3)]! / 16
      const q = (v: number, step: number) => Math.min(255, v + t * step)
      const r = q(rgba[i * 4]!, 8) >> 3
      const g = q(rgba[i * 4 + 1]!, 4) >> 2
      const b = q(rgba[i * 4 + 2]!, 8) >> 3
      const v = (r << 11) | (g << 5) | b
      out[i * 2] = v & 255
      out[i * 2 + 1] = v >> 8
    }
  }
  return out
}

export const alpha = (rgba: Uint8ClampedArray | Uint8Array, w: number, h: number) => {
  const out = new Uint8Array(w * h)
  for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4 + 3]!
  return out
}

export function rgb565a8(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number) {
  const out = new Uint8Array(w * h * 3)
  out.set(rgb565(rgba, w, h))
  out.set(alpha(rgba, w, h), w * h * 2)
  return out
}

// Bounding box of pixels with alpha above the threshold; null when the image is empty.
export function opaqueBox(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, threshold = 0): Box | null {
  let [x0, y0, x1, y1] = [w, h, -1, -1]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3]! > threshold) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }
}

export function crop(rgba: Uint8ClampedArray | Uint8Array, w: number, box: Box) {
  const out = new Uint8ClampedArray(box.w * box.h * 4)
  for (let y = 0; y < box.h; y++) {
    const from = ((box.y + y) * w + box.x) * 4
    out.set(rgba.subarray(from, from + box.w * 4), y * box.w * 4)
  }
  return out
}

// Rows of alpha-free gap; a label at the top and a band at the bottom ship as two layers instead of one tall one.
export function splitRows(rgba: Uint8ClampedArray | Uint8Array, w: number, h: number, gap = 48): Box[] {
  const used = Array.from({ length: h }, (_, y) => {
    for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4 + 3]) return true
    return false
  })
  const runs: [number, number][] = []
  for (let y = 0; y < h; y++) {
    if (!used[y]) continue
    const last = runs.at(-1)
    if (last && y - last[1] <= gap) last[1] = y
    else runs.push([y, y])
  }
  return runs.map(([a, b]) => {
    const band = crop(rgba, w, { x: 0, y: a, w, h: b - a + 1 })
    const box = opaqueBox(band, w, b - a + 1)!
    return { x: box.x, y: a + box.y, w: box.w, h: box.h }
  })
}

export const bytesPerPixel = (format: FormatId) => (format === Format.rgb565 ? 2 : format === Format.a8 ? 1 : 3)

export function packHeader(layer: Layer, zLen: number) {
  const out = new Uint8Array(HEADER)
  const v = new DataView(out.buffer)
  v.setUint8(0, layer.face)
  v.setUint8(1, layer.format)
  v.setInt8(2, layer.depth)
  v.setUint8(3, 0)
  v.setUint16(4, layer.w, true)
  v.setUint16(6, layer.h, true)
  v.setInt16(8, layer.x, true)
  v.setInt16(10, layer.y, true)
  v.setUint32(12, layer.raw.byteLength, true)
  v.setUint32(16, zLen, true)
  return out
}

export interface Header extends Omit<Layer, "raw"> {
  rawLen: number
  zLen: number
}

export function readHeader(bytes: Uint8Array, offset = 0): Header {
  const v = new DataView(bytes.buffer, bytes.byteOffset + offset, HEADER)
  return {
    face: v.getUint8(0) as 0 | 1,
    format: v.getUint8(1) as FormatId,
    depth: v.getInt8(2),
    w: v.getUint16(4, true),
    h: v.getUint16(6, true),
    x: v.getInt16(8, true),
    y: v.getInt16(10, true),
    rawLen: v.getUint32(12, true),
    zLen: v.getUint32(16, true),
  }
}

async function deflate(raw: Uint8Array) {
  const stream = new Blob([raw as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream("deflate"))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export async function packBundle(meta: Meta, layers: Layer[]) {
  for (const l of layers) {
    if (l.raw.byteLength !== l.w * l.h * bytesPerPixel(l.format)) throw new Error("layer size does not match its format")
  }
  const json = new TextEncoder().encode(JSON.stringify(meta))
  const streams = await Promise.all(layers.map((l) => deflate(l.raw)))
  const head = new Uint8Array(12)
  const v = new DataView(head.buffer)
  head.set(new TextEncoder().encode(MAGIC))
  v.setUint16(4, VERSION, true)
  v.setUint16(6, layers.length, true)
  v.setUint32(8, json.byteLength, true)
  const parts = [head, json, ...layers.map((l, i) => packHeader(l, streams[i]!.byteLength)), ...streams]
  const size = parts.reduce((n, p) => n + p.byteLength, 0)
  if (size > MAX_BUNDLE) throw new BundleTooLarge(size)
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.byteLength
  }
  return out
}

// What the server checks before storing; it never inflates the layers.
export function checkBundle(bytes: Uint8Array) {
  if (bytes.byteLength < 12 || bytes.byteLength > MAX_BUNDLE) return false
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== MAGIC) return false
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (v.getUint16(4, true) !== VERSION) return false
  const count = v.getUint16(6, true)
  let at = 12 + v.getUint32(8, true)
  const streams = at + count * HEADER
  if (count < 1 || count > 16 || streams > bytes.byteLength) return false
  let end = streams
  for (let i = 0; i < count; i++) {
    const h = readHeader(bytes, at)
    if (h.face > 1 || h.format < 1 || h.format > 3 || h.rawLen !== h.w * h.h * bytesPerPixel(h.format)) return false
    end += h.zLen
    at += HEADER
  }
  return end === bytes.byteLength
}
