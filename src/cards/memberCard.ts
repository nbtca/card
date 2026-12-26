// The member card follows wen-templari's NBTCA Card Studio: an ID-1 card in millimetres, with the photo in its lower 40 mm.
// https://github.com/wen-templari/nbtca-card-studio
export const W = 53.98
export const H = 85.6
export const PHOTO_TOP = 45.6
export const PHOTO_H = H - PHOTO_TOP
export const NAVY = "#124689"

const PORTRAIT_W = 40
const PORTRAIT_H = 36

export type Layout = "full" | "portrait"

export interface Framing {
  layout: Layout
  ratio: number
  zoom: number
  x: number
  y: number
}

export const isLayout = (value: unknown): value is Layout => value === "full" || value === "portrait"
export const zoomRange = (layout: Layout) => ({ min: layout === "portrait" ? 30 : 100, max: 350 })

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

// Where the photo lands on the card, in mm. `x` and `y` come back limited so the photo cannot leave its window.
export function placePhoto({ layout, ratio, zoom, x, y }: Framing) {
  const portrait = layout === "portrait"
  const width = portrait ? PORTRAIT_W : W
  const range = zoomRange(layout)
  const h = ((portrait ? PORTRAIT_H : Math.max(W / ratio, PHOTO_H)) * clamp(zoom, range.min, range.max)) / 100
  const w = h * ratio
  const across = portrait ? (w + PORTRAIT_W) / 2 - 5 : (w - W) / 2
  const down = (h - PHOTO_H) / 2
  const dx = clamp(x, -across, across)
  const dy = portrait ? clamp(y, -35, h - 5) : clamp(y, -down, down)
  return {
    x: dx,
    y: dy,
    window: { left: (W - width) / 2, width },
    image: { left: (W - w) / 2 + dx, top: portrait ? H - h + dy : PHOTO_TOP - down + dy, width: w, height: h },
  }
}

const cqi = (mm: number) => `${((mm * 100) / W).toFixed(3)}cqi`

// Inline styles for the photo's window and the image in it, used by the server and by the live editor.
export function photoStyles(framing: Framing) {
  const { window, image } = placePhoto(framing)
  return {
    window: `left:${cqi(window.left)};width:${cqi(window.width)}`,
    image: `left:${cqi(image.left - window.left)};top:${cqi(image.top - PHOTO_TOP)};width:${cqi(image.width)};height:${cqi(image.height)}`,
  }
}
