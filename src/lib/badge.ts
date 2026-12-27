import { crop, Face, Format, type Layer, opaqueBox, packBundle, rgb565, rgb565a8 } from "./badgeCard"
import { H, NAVY, PHOTO_TOP, placePhoto, W, type Framing } from "../cards/memberCard"
import { siteQr } from "./qr"

export interface BadgeSpec {
  photo: HTMLImageElement | null
  name: string
  framing: Framing
}

// The round screen shows the card at full height, so the card's middle line is the screen's.
const S = 360
const R = S / 2
const MM = S / H
const PT = (25.4 / 72) * MM
// The photo layer shifts with the badge's tilt; it is drawn past the screen by this much so no edge shows.
const BLEED = 8
const LATIN = "Helvetica, Arial"
const HAN = `"Source Han Sans SC", "Source Han Sans CN", "思源黑体", "PingFang SC", "Microsoft YaHei", sans-serif`

type Ctx = OffscreenCanvasRenderingContext2D

const canvas = (size = S) => {
  const c = new OffscreenCanvas(size, size)
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const
}

const paper = (ctx: Ctx) => {
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, S, S)
}

async function seal(ctx: Ctx) {
  const image = new Image()
  image.src = "/logo.svg"
  await image.decode()
  const [tinted, t] = canvas()
  const size = 64 * PT
  t.drawImage(image, R - size / 2, (S * 7) / 32 - size / 2, size, size)
  t.globalCompositeOperation = "source-in"
  t.fillStyle = NAVY
  t.fillRect(0, 0, S, S)
  ctx.drawImage(tinted, 0, 0)
}

function name(ctx: Ctx, text: string) {
  const size = 18.5 * PT
  const font = (px: number) => `500 ${px}px ${LATIN}, ${HAN}`
  ctx.fillStyle = "#000"
  ctx.textAlign = "center"
  ctx.font = font(size)
  // The screen is wider than the card at this height, so a long name keeps more of its size than on the card.
  ctx.font = font(size * Math.min(1, 300 / ctx.measureText(text).width))
  ctx.fillText(text, R, 37.45 * MM + ctx.measureText("Hx").actualBoundingBoxAscent / 2)
}

// A full-width photo spans the screen instead of the narrower card, keeping its framing from the top edge down.
function photo(ctx: Ctx, { photo, framing }: BadgeSpec, bleed = 0) {
  if (!photo) return
  const { window, image } = placePhoto(framing)
  const top = PHOTO_TOP * MM + bleed
  const k = framing.layout === "full" ? (S + bleed * 2) / W : MM
  const x = (mm: number) => R + bleed + (mm - W / 2) * k
  ctx.save()
  ctx.beginPath()
  ctx.rect(x(window.left), top, window.width * k, S)
  ctx.clip()
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(photo, x(image.left), top + (image.top - PHOTO_TOP) * k, image.width * k, image.height * k)
  ctx.restore()
}

async function print(ctx: Ctx, spec: BadgeSpec) {
  paper(ctx)
  await seal(ctx)
  name(ctx, spec.name)
}

export async function drawBadge(spec: BadgeSpec) {
  const [c, ctx] = canvas()
  await print(ctx, spec)
  photo(ctx, spec)
  // The badge's upload page takes only JPEG and PNG, so this one image cannot be WebP.
  return c.convertToBlob({ type: "image/png" })
}

const pixels = (ctx: Ctx, size = S) => ctx.getImageData(0, 0, size, size).data

const sheet = (face: Layer["face"], ctx: Ctx): Layer => ({
  face, format: Format.rgb565, depth: 0, w: S, h: S, x: 0, y: 0, raw: rgb565(pixels(ctx), S, S),
})

// The back's lines are too small to read at the card's scale and its corners fall outside the circle, so they are centred.
function back() {
  const [, ctx] = canvas()
  paper(ctx)
  ctx.textAlign = "center"
  const line = (text: string, y: number, size: number, color: string) => {
    ctx.fillStyle = color
    ctx.font = `400 ${size}px ${LATIN}, ${HAN}`
    ctx.fillText(text, R, y)
  }
  line("浙大宁波理工学院", 62, 20, NAVY)
  line("计算机协会", 90, 20, NAVY)
  line("NingboTech University", 122, 16, NAVY)
  line("Computer Association", 143, 16, NAVY)
  const qr = siteQr()
  const cell = 5
  ctx.save()
  ctx.translate(R - (qr.size * cell) / 2, 166)
  ctx.scale(cell, cell)
  ctx.fillStyle = NAVY
  ctx.fill(new Path2D(qr.path))
  ctx.restore()
  line("nbtca.space", 318, 16, "#222")
  return sheet(Face.back, ctx)
}

export async function drawBadgeCard(spec: BadgeSpec, meta: { alias: string; sub: string }) {
  const [, front] = canvas()
  await print(front, spec)
  const layers = [sheet(Face.front, front)]

  const size = S + BLEED * 2
  const [, person] = canvas(size)
  photo(person, spec, BLEED)
  const data = pixels(person, size)
  const box = opaqueBox(data, size, size)
  if (box) {
    layers.push({
      face: Face.front, format: Format.rgb565a8, depth: 5, w: box.w, h: box.h, x: box.x - BLEED, y: box.y - BLEED,
      raw: rgb565a8(crop(data, size, box), box.w, box.h),
    })
  }

  layers.push(back())
  return packBundle({ v: 1, name: spec.name, alias: meta.alias, sub: meta.sub, rendered_at: Date.now() }, layers)
}
