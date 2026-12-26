import { clip, cover, type Ctx, drawQr, drawSeal, font, NAVY, PALE, photoBlob, SANS, wrap } from "./canvas"

type Field = [label: string, value: string]

export interface PosterSpec {
  image: HTMLImageElement | null
  corner: Field
  primary: Field
  rows: [Field, Field?][]
  link: string
  linkLabel: string
}

const W = 1080
const H = 1500
// The pass keeps Wallet's 343 by 503 points, drawn at this many pixels a point.
const PT = 2.5
const PASS = { x: (W - 343 * PT) / 2, y: 90, w: 343, h: 503 }

function field(ctx: Ctx, [label, value]: Field, x: number, y: number, width: number, align: "left" | "right" = "left") {
  ctx.textAlign = align
  ctx.fillStyle = PALE
  ctx.font = font(600, 11)
  ctx.fillText(label, x, y + 10)
  ctx.fillStyle = "#fff"
  ctx.font = font(400, 17)
  ctx.fillText(clip(ctx, value, width), x, y + 32)
}

export async function drawPoster(spec: PosterSpec) {
  const canvas = new OffscreenCanvas(W, H)
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#f5f5f7"
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = "alphabetic"

  const sheet = new OffscreenCanvas(PASS.w * PT, PASS.h * PT)
  const c = sheet.getContext("2d")!
  c.scale(PT, PT)
  c.fillStyle = NAVY
  c.beginPath()
  c.roundRect(0, 0, PASS.w, PASS.h, 14)
  c.fill()
  c.globalCompositeOperation = "destination-out"
  c.beginPath()
  c.ellipse(PASS.w / 2, 0, 24, 13, 0, 0, Math.PI * 2)
  c.fill()
  c.globalCompositeOperation = "source-over"

  await drawSeal(c, 16, 16, 36)
  c.fillStyle = "#fff"
  c.font = font(600, 17)
  c.fillText("NBTCA", 60, 40)
  field(c, spec.corner, 327, 16, 130, "right")

  const width = spec.image ? 205 : 311
  c.textAlign = "left"
  c.fillStyle = PALE
  c.font = font(600, 11)
  c.fillText(spec.primary[0], 16, 86)
  c.fillStyle = "#fff"
  c.font = font(400, 28)
  wrap(c, spec.primary[1], width, 2).forEach((line, i) => c.fillText(line, 16, 117 + i * 34))
  if (spec.image) cover(c, spec.image, 237, 76, 90, 90, 6)

  spec.rows.forEach(([left, right], i) => {
    const y = 186 + i * 50
    if (right) field(c, right, 327, y, 90, "right")
    field(c, left, 16, y, right ? 205 : 311)
  })

  const box = { x: (PASS.w - 164) / 2, y: PASS.h - 206, w: 164, h: 190 }
  c.fillStyle = "#fff"
  c.beginPath()
  c.roundRect(box.x, box.y, box.w, box.h, 8)
  c.fill()
  c.fillStyle = "#000"
  drawQr(c, spec.link, box.x + 12, box.y + 12, 140)
  c.textAlign = "center"
  c.font = font(400, 13)
  c.fillText(spec.linkLabel, PASS.w / 2, box.y + 175)

  ctx.shadowColor = "rgb(0 0 0 / 0.18)"
  ctx.shadowBlur = 50
  ctx.shadowOffsetY = 24
  ctx.drawImage(sheet, PASS.x, PASS.y)
  ctx.shadowColor = "transparent"

  ctx.fillStyle = "#6e6e73"
  ctx.font = `400 28px ${SANS}`
  ctx.textAlign = "center"
  ctx.fillText("浙大宁波理工学院计算机协会", W / 2, H - 62)
  return photoBlob(canvas, 0.92)
}
