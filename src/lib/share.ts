import { clip, cover, drawSeal, font, NAVY, PALE, photoBlob, wrap } from "./canvas"

export interface ShareSpec {
  image: HTMLImageElement | null
  title: string
  day: string
  time: string
  venue: string
}

const W = 1200
const H = 630

// The collapsed pass, at the 1.91:1 that chat apps crop link previews to.
export async function drawShare(spec: ShareSpec) {
  const canvas = new OffscreenCanvas(W, H)
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = "alphabetic"

  await drawSeal(ctx, 72, 64, 96)
  ctx.fillStyle = "#fff"
  ctx.font = font(600, 44)
  ctx.fillText("NBTCA", 192, 128)
  ctx.textAlign = "right"
  ctx.font = font(400, 44)
  ctx.fillText(`${spec.day} ${spec.time}`, W - 72, 128)

  if (spec.image) cover(ctx, spec.image, W - 72 - 250, H - 72 - 250, 250, 250, 20)
  const width = W - 144 - (spec.image ? 300 : 0)
  ctx.textAlign = "left"
  ctx.fillStyle = PALE
  ctx.font = font(400, 40)
  ctx.fillText(clip(ctx, spec.venue, width), 72, H - 84)
  ctx.fillStyle = "#fff"
  ctx.font = font(500, 84)
  wrap(ctx, spec.title, width, 2).reverse().forEach((line, i) => ctx.fillText(line, 72, H - 164 - i * 100))
  return photoBlob(canvas, 0.88)
}
