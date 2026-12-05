import assert from "node:assert/strict"
import { test } from "node:test"
import { inflateSync } from "node:zlib"
import {
  alpha,
  checkBundle,
  crop,
  Face,
  Format,
  BundleTooLarge,
  HEADER,
  type Layer,
  MAX_BUNDLE,
  opaqueBox,
  packBundle,
  packHeader,
  readHeader,
  rgb565,
  rgb565a8,
  splitRows,
  USER_CODE_ALPHABET,
  userCode,
} from "../src/lib/badgeCard.ts"

const rgba = (w: number, h: number, at: (x: number, y: number) => [number, number, number, number]) => {
  const out = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.set(at(x, y), (y * w + x) * 4)
  return out
}

test("packs a layer header and reads it back", () => {
  const layer: Layer = { face: Face.front, format: Format.rgb565a8, depth: -5, w: 300, h: 120, x: -16, y: 240, raw: new Uint8Array(300 * 120 * 3) }
  const bytes = packHeader(layer, 4321)
  assert.equal(bytes.byteLength, HEADER)
  assert.deepEqual(readHeader(bytes), { face: 0, format: 3, depth: -5, w: 300, h: 120, x: -16, y: 240, rawLen: 300 * 120 * 3, zLen: 4321 })
})

test("packs white, black and primaries exactly in RGB565 little-endian", () => {
  const px = rgba(4, 1, (x) => [[255, 255, 255, 255], [0, 0, 0, 255], [255, 0, 0, 255], [0, 0, 255, 255]][x] as [number, number, number, number])
  const out = new DataView(rgb565(px, 4, 1).buffer)
  assert.deepEqual([0, 1, 2, 3].map((i) => out.getUint16(i * 2, true)), [0xffff, 0x0000, 0xf800, 0x001f])
})

test("dithers a flat mid-grey into a fixed pattern of two neighbouring levels", () => {
  const px = rgba(8, 8, () => [100, 100, 100, 255])
  const a = rgb565(px, 8, 8)
  assert.deepEqual(a, rgb565(px, 8, 8))
  const values = new Set(Array.from({ length: 64 }, (_, i) => new DataView(a.buffer).getUint16(i * 2, true) >> 11))
  assert.deepEqual([...values].sort(), [12, 13])
})

test("puts the alpha plane after the colour plane", () => {
  const px = rgba(2, 1, (x) => [255, 0, 0, x ? 128 : 0])
  const out = rgb565a8(px, 2, 1)
  assert.equal(out.byteLength, 6)
  assert.deepEqual([...out.subarray(4)], [0, 128])
  assert.deepEqual([...alpha(px, 2, 1)], [0, 128])
})

test("crops to the visible pixels and finds nothing in an empty image", () => {
  const px = rgba(10, 8, (x, y) => [9, 9, 9, x >= 3 && x <= 6 && y >= 2 && y <= 4 ? 255 : 0])
  const box = opaqueBox(px, 10, 8)
  assert.deepEqual(box, { x: 3, y: 2, w: 4, h: 3 })
  const part = crop(px, 10, box!)
  assert.equal(part.length, 4 * 3 * 4)
  assert.ok([...alpha(part, 4, 3)].every((a) => a === 255))
  assert.equal(opaqueBox(rgba(4, 4, () => [0, 0, 0, 0]), 4, 4), null)
})

test("splits a top label and a bottom band into two layers", () => {
  const px = rgba(20, 200, (x, y) => [0, 0, 0, (y >= 10 && y < 20 && x >= 5 && x < 15) || y >= 150 ? 255 : 0])
  assert.deepEqual(splitRows(px, 20, 200), [{ x: 5, y: 10, w: 10, h: 10 }, { x: 0, y: 150, w: 20, h: 50 }])
  assert.equal(splitRows(px, 20, 200, 200).length, 1)
})

test("draws pairing codes from the unambiguous alphabet only", () => {
  for (let i = 0; i < 200; i++) {
    const code = userCode()
    assert.match(code, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/)
  }
  assert.equal(USER_CODE_ALPHABET.length, 31)
  assert.doesNotMatch(USER_CODE_ALPHABET, /[01IOL]/)
  // Bytes from 248 up are drawn again rather than folded onto the first letters.
  let call = 0
  const code = userCode((n) => new Uint8Array(n).fill(call++ ? 1 : 250))
  assert.equal(code, "BBBBBBBB")
})

test("packs a bundle the server accepts and whose layers inflate to their sizes", async () => {
  const layers: Layer[] = [
    { face: Face.front, format: Format.rgb565, depth: 14, w: 4, h: 4, x: -16, y: -16, raw: new Uint8Array(32).fill(7) },
    { face: Face.back, format: Format.a8, depth: 0, w: 3, h: 2, x: 0, y: 0, raw: new Uint8Array([1, 2, 3, 4, 5, 6]) },
  ]
  const bundle = await packBundle({ v: 1, name: "测试", alias: "t", sub: "", rendered_at: 1 }, layers)
  assert.equal(new TextDecoder().decode(bundle.subarray(0, 4)), "NBCD")
  assert.ok(checkBundle(bundle))
  const view = new DataView(bundle.buffer)
  const metaLen = view.getUint32(8, true)
  assert.deepEqual(JSON.parse(new TextDecoder().decode(bundle.subarray(12, 12 + metaLen))).name, "测试")
  let at = 12 + metaLen + layers.length * HEADER
  layers.forEach((l, i) => {
    const h = readHeader(bundle, 12 + metaLen + i * HEADER)
    assert.deepEqual(new Uint8Array(inflateSync(bundle.subarray(at, at + h.zLen))), l.raw)
    at += h.zLen
  })
  assert.equal(at, bundle.byteLength)
  assert.equal(checkBundle(bundle.subarray(0, bundle.byteLength - 1)), false)
  const wrong = bundle.slice()
  wrong[0] = 0
  assert.equal(checkBundle(wrong), false)
  await assert.rejects(packBundle({ v: 1, name: "", alias: "", sub: "", rendered_at: 0 }, [{ ...layers[0]!, w: 5 }]))
})

test("refuses a bundle larger than the badge's flash partition", async () => {
  assert.equal(MAX_BUNDLE, 2 * 1024 * 1024 - 4096)
  // Random bytes do not compress, so this one layer is over the limit after deflate.
  const noise = new Uint8Array(1200 * 1000 * 2)
  for (let i = 0; i < noise.length; i += 65536) crypto.getRandomValues(noise.subarray(i, i + 65536))
  const huge: Layer = { face: Face.front, format: Format.rgb565, depth: 0, w: 1200, h: 1000, x: 0, y: 0, raw: noise }
  await assert.rejects(packBundle({ v: 1, name: "", alias: "", sub: "", rendered_at: 0 }, [huge]), BundleTooLarge)
})
