import type { APIRoute } from "astro"
import { env } from "cloudflare:workers"
import { db, forgetCard, getMember, randomId, thumbKey } from "../../../lib/db"

const MAX_BYTES = 4 * 1024 * 1024

function imageType(bytes: Uint8Array) {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp"
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png"
}

const drop = (key: string | null) => (key ? env.MEDIA.delete([key, thumbKey(key)]) : undefined)

export const PUT: APIRoute = async ({ request, locals }) => {
  const form = await request.formData().catch(() => null)
  const files = [form?.get("full"), form?.get("thumb")]
  const ratio = Number(form?.get("ratio"))
  if (!files.every((f) => f instanceof File)) return new Response("没有收到图片，请重新选择。", { status: 400 })
  if (!(ratio >= 0.1 && ratio <= 10)) return new Response("图片过长或过宽，请裁剪后重试。", { status: 400 })
  const [full, thumb] = await Promise.all((files as File[]).map(async (f) => new Uint8Array(await f.arrayBuffer())))
  if (full!.byteLength + thumb!.byteLength > MAX_BYTES) return new Response("图片过大，请换一张较小的图片。", { status: 413 })
  const type = imageType(full!)
  if (!type || imageType(thumb!) !== type) return new Response("请使用 WebP 或 PNG 图片。", { status: 415 })

  const member = (await getMember(locals.user!.member!.id))!
  const key = `members/${member.id}/photo-${randomId(8)}.${type.split("/")[1]}`
  const httpMetadata = { contentType: type }
  await Promise.all([env.MEDIA.put(key, full!, { httpMetadata }), env.MEDIA.put(thumbKey(key), thumb!, { httpMetadata })])
  await db()
    .prepare("UPDATE members SET photo = ?, photo_ratio = ?, zoom = 100, shift_x = 0, shift_y = 0 WHERE id = ?")
    .bind(key, ratio, member.id)
    .run()
  forgetCard(member.email)
  await drop(member.photo)
  return Response.json({ key })
}

export const DELETE: APIRoute = async ({ locals }) => {
  const member = (await getMember(locals.user!.member!.id))!
  await db().prepare("UPDATE members SET photo = NULL, zoom = 100, shift_x = 0, shift_y = 0 WHERE id = ?").bind(member.id).run()
  forgetCard(member.email)
  await drop(member.photo)
  return new Response(null, { status: 204 })
}
