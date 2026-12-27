const FULL = 1.4e6
const THUMB = 0.25e6

// Safari cannot encode WebP and returns PNG, which keeps a cut-out's transparency, so the server accepts both.
function encode(bitmap: ImageBitmap, area: number) {
  const k = Math.min(1, Math.sqrt(area / (bitmap.width * bitmap.height)))
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * k)), Math.max(1, Math.round(bitmap.height * k)))
  const ctx = canvas.getContext("2d")!
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.convertToBlob({ type: "image/webp", quality: 0.86 })
}

export async function uploadPhoto(bitmap: ImageBitmap) {
  const [full, thumb] = await Promise.all([encode(bitmap, FULL), encode(bitmap, THUMB)])
  const body = new FormData()
  body.set("full", full)
  body.set("thumb", thumb)
  body.set("ratio", String(bitmap.width / bitmap.height))
  const response = await fetch("/api/me/photo", { method: "PUT", body })
  if (!response.ok) throw new Error(await response.text())
}
