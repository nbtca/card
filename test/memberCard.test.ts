import assert from "node:assert/strict"
import { test } from "node:test"
import { H, PHOTO_H, PHOTO_TOP, placePhoto, W, type Layout } from "../src/cards/memberCard.ts"

// crop() from the original studio's index.html, kept as the reference the card must match.
function original(im: { width: number; height: number }, portrait: boolean, p: { z: number; x: number; y: number }) {
  const limit = (n: number, max: number) => Math.max(-max, Math.min(max, n))
  const scale = ((portrait ? 36 / im.height : Math.max(W / im.width, 40 / im.height)) * p.z) / 100
  const w = im.width * scale
  const h = im.height * scale
  const dx = limit(p.x, portrait ? (w + 40) / 2 - 5 : Math.max(0, (w - W) / 2))
  const dy = portrait ? Math.max(-35, Math.min(h - 5, p.y)) : limit(p.y, Math.max(0, (h - 40) / 2))
  return { width: portrait ? 40 : W, w, h, x: (W - w) / 2 + dx, y: portrait ? H - h + dy : PHOTO_TOP + (40 - h) / 2 + dy }
}

test("places a photo where the original studio does", () => {
  for (const [width, height] of [[1000, 1400], [1600, 900], [800, 800], [540, 400]] as const) {
    for (const layout of ["full", "portrait"] as Layout[]) {
      for (const z of [100, 187, 350]) {
        for (const [x, y] of [[0, 0], [7, -4], [-300, 300], [300, -300]] as const) {
          const want = original({ width, height }, layout === "portrait", { z, x, y })
          const got = placePhoto({ layout, ratio: width / height, zoom: z, x, y })
          const pairs = [
            [got.window.width, want.width],
            [got.image.width, want.w],
            [got.image.height, want.h],
            [got.image.left, want.x],
            [got.image.top, want.y],
          ] as const
          for (const [a, b] of pairs) assert.ok(Math.abs(a - b) < 1e-6, `${layout} ${width}×${height} ${z}%: ${a} is not ${b}`)
        }
      }
    }
  }
})

test("a full-width photo always covers its window", () => {
  for (const ratio of [0.2, 5 / 7, 1, W / PHOTO_H, 5]) {
    const { image } = placePhoto({ layout: "full", ratio, zoom: 10, x: 999, y: -999 })
    assert.ok(image.left <= 1e-6 && image.left + image.width >= W - 1e-6)
    assert.ok(image.top <= PHOTO_TOP + 1e-6 && image.top + image.height >= H - 1e-6)
  }
})
