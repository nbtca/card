import { alpha, crop, Face, Format, type Layer, opaqueBox, packBundle, rgb565, rgb565a8, splitRows } from "./badgeCard"

export interface BadgeSpec {
  background: HTMLImageElement | null
  portrait: HTMLImageElement | null
  word: string
  name: string
  sub: string
  hue: number
}

export interface BackSpec {
  alias: string
  joined: number
  section: string
  role: string
  kept: number
  hosted: number
  github: string | null
  motto: string | null
}

const S = 360
const R = S / 2
const SANS = `system-ui, -apple-system, "PingFang SC", "Noto Sans SC", sans-serif`
const DISPLAY = `"Bebas Neue", "Arial Narrow", Impact, ${SANS}`

type Ctx = OffscreenCanvasRenderingContext2D

const oklch = (l: number, c: number, h: number, a = 1) => `oklch(${l} ${c} ${h} / ${a})`

// Each layer draws on a canvas of its own size, centred on the 360 px screen, so the shared helpers take the size.
const canvas = (size = S) => {
  const c = new OffscreenCanvas(size, size)
  return [c, c.getContext("2d", { willReadFrequently: true })!] as const
}

function cover(ctx: Ctx, image: HTMLImageElement, size = S, scale = 1, anchorY = 0.5) {
  const k = Math.max(size / image.naturalWidth, size / image.naturalHeight) * scale
  const [w, h] = [image.naturalWidth * k, image.naturalHeight * k]
  ctx.drawImage(image, (size - w) / 2, (size - h) * anchorY, w, h)
}

function sky(ctx: Ctx, hue: number, size = S) {
  const base = ctx.createLinearGradient(0, 0, 0, size)
  base.addColorStop(0, oklch(0.2, 0.08, hue))
  base.addColorStop(0.65, oklch(0.48, 0.16, hue))
  base.addColorStop(1, oklch(0.72, 0.13, hue + 25))
  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)
  for (const [x, y, r, color] of [[0.5, 1, 0.9, oklch(0.82, 0.13, hue + 45)], [0.8, 0.15, 0.6, oklch(0.6, 0.16, hue - 30, 0.6)]] as const) {
    const g = ctx.createRadialGradient(x * size, y * size, 0, x * size, y * size, r * size)
    g.addColorStop(0, color)
    g.addColorStop(1, "transparent")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }
  const fade = ctx.createLinearGradient(0, size * 0.2, 0, size * 0.75)
  fade.addColorStop(0, "rgb(255 255 255 / 0)")
  fade.addColorStop(1, "rgb(255 255 255 / 0.12)")
  ctx.fillStyle = fade
  const offset = (size - S) / 2
  for (let i = 36 + offset; i < size; i += 36) {
    ctx.fillRect(i, 0, 1, size)
    ctx.fillRect(0, i, size, 1)
  }
}

function backdrop(ctx: Ctx, spec: BadgeSpec, size = S) {
  if (spec.background) {
    ctx.filter = "saturate(1.3) brightness(0.9)"
    cover(ctx, spec.background, size, 1.06)
    ctx.filter = "none"
  } else sky(ctx, spec.hue, size)
}

function word(ctx: Ctx, text: string) {
  const upper = text.toUpperCase()
  ctx.font = `400 100px ${DISPLAY}`
  const size = Math.min(150, (100 * 280) / ctx.measureText(upper).width)
  ctx.font = `400 ${size}px ${DISPLAY}`
  ctx.fillStyle = "rgb(255 255 255 / 0.92)"
  ctx.textAlign = "center"
  ctx.textBaseline = "top"
  ctx.fillText(upper, R, 62)
}

async function logo(size = S) {
  const image = new Image()
  image.src = "/logo.svg"
  await image.decode()
  const [tinted, t] = canvas(size)
  const k = size / S
  t.drawImage(image, S * 0.06 * k, S * 0.36 * k, S * 0.88 * k, S * 0.88 * k)
  t.globalCompositeOperation = "source-in"
  t.fillStyle = "rgb(255 255 255 / 0.9)"
  t.fillRect(0, 0, size, size)
  return tinted
}

async function subject(ctx: Ctx, spec: BadgeSpec, size = S) {
  if (spec.portrait) cover(ctx, spec.portrait, size, 1.08, 1)
  else ctx.drawImage(await logo(size), 0, 0)
}

// The bottom of the card seen through a blur that fades in towards the name.
function blurBand(source: OffscreenCanvas) {
  const [blurred, b] = canvas()
  b.filter = "blur(10px)"
  b.drawImage(source, 0, 0)
  b.filter = "none"
  b.globalCompositeOperation = "destination-in"
  const fade = b.createLinearGradient(0, S * 0.62, 0, S * 0.85)
  fade.addColorStop(0, "transparent")
  fade.addColorStop(1, "#000")
  b.fillStyle = fade
  b.fillRect(0, 0, S, S)
  return blurred
}

function captions(ctx: Ctx, spec: BadgeSpec) {
  ctx.save()
  ctx.shadowColor = "rgb(0 0 0 / 0.3)"
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 2
  ctx.fillStyle = "#fff"
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  ctx.letterSpacing = "4px"
  ctx.font = `400 15px ${DISPLAY}`
  ctx.fillText("NBTCA", R + 2, 38)
  ctx.fillRect(R - 14, 266, 28, 1)
  ctx.letterSpacing = "2px"
  ctx.font = `600 26px ${SANS}`
  ctx.fillText(spec.name, R + 1, 300, 230)
  ctx.letterSpacing = "0px"
  ctx.globalAlpha = 0.8
  ctx.font = `400 14px ${SANS}`
  ctx.fillText(spec.sub, R, 322, 200)
  ctx.restore()
}

const fonts = () => Promise.all([document.fonts.load(`400 100px "Bebas Neue"`), document.fonts.ready])

export async function drawBadge(spec: BadgeSpec) {
  await fonts()
  const [c, ctx] = canvas()
  backdrop(ctx, spec)
  word(ctx, spec.word)
  await subject(ctx, spec)
  ctx.drawImage(blurBand(c), 0, 0)
  captions(ctx, spec)
  // The badge's upload page takes only JPEG and PNG, so this one image cannot be WebP.
  return c.convertToBlob({ type: "image/png" })
}

const pixels = (ctx: Ctx, size = S) => ctx.getImageData(0, 0, size, size).data

function cut(ctx: Ctx, format: typeof Format.a8 | typeof Format.rgb565a8, depth: number, size = S): Layer[] {
  const data = pixels(ctx, size)
  const box = opaqueBox(data, size, size)
  if (!box) return []
  const part = crop(data, size, box)
  const offset = (S - size) / 2
  return [{
    face: Face.front, format, depth, w: box.w, h: box.h, x: box.x + offset, y: box.y + offset,
    raw: format === Format.a8 ? alpha(part, box.w, box.h) : rgb565a8(part, box.w, box.h),
  }]
}

function back(spec: BadgeSpec, card: BackSpec) {
  const [, ctx] = canvas()
  ctx.fillStyle = oklch(0.17, 0.03, spec.hue)
  ctx.fillRect(0, 0, S, S)
  const glow = ctx.createRadialGradient(R, 0, 0, R, 0, S * 0.75)
  glow.addColorStop(0, oklch(0.5, 0.14, spec.hue, 0.55))
  glow.addColorStop(1, "transparent")
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, S, S)

  const fields = [
    ["代号", card.alias],
    ["入会", String(card.joined)],
    ["部门", card.section || "—"],
    ["身份", card.role],
    ["入场", `${card.kept} 场`],
    ...(card.hosted > 0 ? [["发起", `${card.hosted} 场`]] : []),
    ...(card.github ? [["GitHub", `@${card.github}`]] : []),
  ]
  // Two columns kept within the circle: rows near the top and bottom are narrower, so the grid sits in the middle band.
  const rows = Math.ceil(fields.length / 2)
  const top = 150 - rows * 22
  ctx.fillStyle = "#fff"
  ctx.textBaseline = "alphabetic"
  fields.forEach(([label, value], i) => {
    const x = i % 2 ? 196 : 84
    const y = top + Math.floor(i / 2) * 44
    ctx.globalAlpha = 0.6
    ctx.letterSpacing = "2px"
    ctx.font = `400 12px ${DISPLAY}`
    ctx.fillText(label!, x, y)
    ctx.globalAlpha = 1
    ctx.letterSpacing = "0px"
    ctx.font = `600 16px ${SANS}`
    ctx.fillText(value!, x, y + 20, 96)
  })

  const y = top + rows * 44 + 4
  ctx.fillStyle = "rgb(255 255 255 / 0.18)"
  ctx.fillRect(84, y, 192, 1)
  ctx.fillStyle = "#fff"
  ctx.textAlign = "center"
  ctx.globalAlpha = 0.85
  ctx.font = `400 13px ${SANS}`
  const motto = card.motto || "To be at the intersection of technology and liberal arts."
  lines(ctx, motto, 210).slice(0, 2).forEach((line, i) => ctx.fillText(line, R, y + 24 + i * 20))
  ctx.globalAlpha = 0.55
  ctx.letterSpacing = "3px"
  ctx.font = `400 11px ${SANS}`
  ctx.fillText("浙大宁波理工学院计算机协会", R, 318)
  return { face: Face.back, format: Format.rgb565, depth: 0, w: S, h: S, x: 0, y: 0, raw: rgb565(pixels(ctx), S, S) } satisfies Layer
}

function lines(ctx: Ctx, text: string, width: number) {
  const out: string[] = []
  let line = ""
  for (const ch of text) {
    if (line && ctx.measureText(line + ch).width > width) {
      const space = line.lastIndexOf(" ")
      out.push(space > 0 && /\w/.test(ch) ? line.slice(0, space) : line)
      line = space > 0 && /\w/.test(ch) ? line.slice(space + 1) + ch : ch
    } else line += ch
  }
  return line ? [...out, line] : out
}

// Front layers move apart with the badge's tilt; the deeper a layer, the further it shifts.
export async function drawBadgeCard(spec: BadgeSpec, card: BackSpec) {
  await fonts()
  const layers: Layer[] = []

  const [, sky] = canvas(392)
  backdrop(sky, spec, 392)
  layers.push({ face: Face.front, format: Format.rgb565, depth: 14, w: 392, h: 392, x: -16, y: -16, raw: rgb565(pixels(sky, 392), 392, 392) })

  const [, big] = canvas()
  word(big, spec.word)
  layers.push(...cut(big, Format.a8, 9))

  const [, person] = canvas(376)
  await subject(person, spec, 376)
  layers.push(...cut(person, Format.rgb565a8, 5, 376))

  const [rest, r] = canvas()
  backdrop(r, spec)
  word(r, spec.word)
  await subject(r, spec)
  const [, overlay] = canvas()
  overlay.drawImage(blurBand(rest), 0, 0)
  captions(overlay, spec)
  const data = pixels(overlay)
  for (const box of splitRows(data, S, S)) {
    layers.push({ face: Face.front, format: Format.rgb565a8, depth: 0, ...box, raw: rgb565a8(crop(data, S, box), box.w, box.h) })
  }

  layers.push(back(spec, card))
  return packBundle({ v: 1, name: spec.name, alias: card.alias, sub: spec.sub, rendered_at: Date.now() }, layers)
}
