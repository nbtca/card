import type { APIRoute } from "astro"
import { env } from "cloudflare:workers"
import { checkBundle, MAX_BUNDLE, TOO_LARGE } from "../../../lib/badgeCard"
import { badgeCount, pairingByCode } from "../../../lib/badges"
import { db, forgetCard, getMember, randomId } from "../../../lib/db"

export const POST: APIRoute = async ({ request, locals }) => {
  const me = locals.user!.member!
  const form = await request.formData().catch(() => null)
  const file = form?.get("bundle")
  if (!(file instanceof File)) return new Response("无法读取卡片文件。", { status: 400 })
  if (file.size > MAX_BUNDLE) return new Response(TOO_LARGE, { status: 413 })
  const bundle = new Uint8Array(await file.arrayBuffer())
  if (!checkBundle(bundle)) return new Response("无法读取卡片文件。", { status: 400 })

  const code = String(form?.get("code") ?? "").trim().toUpperCase()
  if (code) {
    const pairing = await pairingByCode(code)
    if (!pairing || pairing.expires_at < Date.now()) return new Response("配对码已过期，请在吧唧上重新获取。", { status: 410 })
    if (pairing.member) return new Response("这个配对码已被使用，请在吧唧上重新获取。", { status: 409 })
  } else if (!(await badgeCount(me.id))) return new Response("还没有绑定吧唧。", { status: 409 })

  const key = `members/${me.id}/badge-${randomId(8)}.bin`
  await env.MEDIA.put(key, bundle, { httpMetadata: { contentType: "application/octet-stream" } })
  const old = (await getMember(me.id))?.badge
  await db().prepare("UPDATE members SET badge = ? WHERE id = ?").bind(key, me.id).run()
  // Claimed only once the card is stored, so a badge never gets a token with nothing to fetch.
  if (code) {
    const { meta } = await db()
      .prepare("UPDATE badge_pairings SET member = ? WHERE user_code = ? AND member IS NULL AND expires_at >= ?")
      .bind(me.id, code, Date.now())
      .run()
    if (!meta.changes) return new Response("这个配对码已被使用，请在吧唧上重新获取。", { status: 409 })
  }
  forgetCard(me.email)
  if (old) await env.MEDIA.delete(old)
  return Response.json({ key })
}

export const DELETE: APIRoute = async ({ locals }) => {
  const me = locals.user!.member!
  const old = (await getMember(me.id))?.badge
  await db().batch([
    db().prepare("DELETE FROM badges WHERE member = ?").bind(me.id),
    db().prepare("UPDATE members SET badge = NULL WHERE id = ?").bind(me.id),
  ])
  forgetCard(me.email)
  if (old) await env.MEDIA.delete(old)
  return new Response(null, { status: 204 })
}
