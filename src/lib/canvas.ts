import { encode } from "uqr"

export type Ctx = OffscreenCanvasRenderingContext2D

export const NAVY = "#124689"
export const PALE = "#b9d0ee"
export const SANS = `-apple-system, system-ui, "PingFang SC", "Noto Sans SC", sans-serif`

export const font = (weight: number, size: number) => `${weight} ${size}px ${SANS}`

// Safari cannot encode WebP, so it gets JPEG.
export async function photoBlob(canvas: OffscreenCanvas, quality: number) {
  const blob = await canvas.convertToBlob({ type: "image/webp", quality })
  return blob.type === "image/webp" ? blob : canvas.convertToBlob({ type: "image/jpeg", quality })
}

export function clip(ctx: Ctx, text: string, width: number) {
  if (ctx.measureText(text).width <= width) return text
  const chars = [...text]
  while (chars.length && ctx.measureText(`${chars.join("")}…`).width > width) chars.pop()
  return `${chars.join("").trimEnd()}…`
}

export function wrap(ctx: Ctx, text: string, width: number, max: number) {
  const words = text.match(/[\w@#.+'-]+|\s+|./gu) ?? []
  const lines: string[] = []
  let line = ""
  while (words.length) {
    if (line && ctx.measureText(line + words[0]).width > width) {
      if (lines.length === max - 1) return [...lines, clip(ctx, line + words.join(""), width)]
      lines.push(line.trimEnd())
      line = ""
    }
    line = (line + words.shift()).trimStart()
  }
  return [...lines, clip(ctx, line, width)]
}

export function cover(ctx: Ctx, image: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(w / image.naturalWidth, h / image.naturalHeight)
  const [iw, ih] = [image.naturalWidth * k, image.naturalHeight * k]
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.clip()
  ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
  ctx.restore()
}

export async function drawSeal(ctx: Ctx, x: number, y: number, size: number) {
  const pixels = Math.round(size * ctx.getTransform().a)
  const seal = new Image(pixels, pixels)
  seal.src = "/logo.svg"
  await seal.decode()
  const canvas = new OffscreenCanvas(pixels, pixels)
  const c = canvas.getContext("2d")!
  c.drawImage(seal, 0, 0, pixels, pixels)
  c.globalCompositeOperation = "source-in"
  c.fillStyle = "#fff"
  c.fillRect(0, 0, pixels, pixels)
  ctx.drawImage(canvas, x, y, size, size)
}

export function drawQr(ctx: Ctx, text: string, x: number, y: number, size: number) {
  const qr = encode(text, { ecc: "M", border: 0 })
  // Drawn on whole device pixels, or hairlines show between the modules.
  const { a, e, f } = ctx.getTransform()
  const cell = Math.floor((size * a) / qr.size)
  const inset = (size * a - cell * qr.size) / 2
  const [left, top] = [Math.round(x * a + e + inset), Math.round(y * a + f + inset)]
  ctx.save()
  ctx.resetTransform()
  qr.data.forEach((row, j) => row.forEach((on, i) => on && ctx.fillRect(left + i * cell, top + j * cell, cell, cell)))
  ctx.restore()
}
