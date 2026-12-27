import type { BadgeSpec } from "./badge"

export type CardSpec = Omit<BadgeSpec, "photo"> & { photo: string | null; alias: string; sub: string }

async function image(src: string | null) {
  if (!src) return null
  const img = new Image()
  img.src = src
  await img.decode().catch(() => null)
  return img.naturalWidth ? img : null
}

// Drawn in the member's browser, like the badge wallpaper, so the Worker never runs a canvas.
export async function sendCard(spec: CardSpec, code?: string) {
  const [{ drawBadgeCard }, photo] = await Promise.all([import("./badge"), image(spec.photo)])
  const bundle = await drawBadgeCard({ ...spec, photo }, spec)
  const body = new FormData()
  if (code) body.set("code", code)
  body.set("bundle", new Blob([bundle as Uint8Array<ArrayBuffer>], { type: "application/octet-stream" }))
  const response = await fetch("/api/me/badge", { method: "POST", body })
  if (!response.ok) throw new Error(await response.text())
}
