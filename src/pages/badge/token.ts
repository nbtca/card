import type { APIRoute } from "astro"
import { badgeByToken, bearer, deviceError, hash, secret } from "../../lib/badges"
import { db } from "../../lib/db"

export const POST: APIRoute = async ({ request }) => {
  const body = (await request.json().catch(() => ({}))) as { device_code?: unknown }
  if (typeof body.device_code !== "string" || !/^[\w-]{43}$/.test(body.device_code)) return deviceError("expired_token", 400)
  const deviceHash = await hash(body.device_code)
  const pairing = await db()
    .prepare("SELECT member, expires_at FROM badge_pairings WHERE device_hash = ?")
    .bind(deviceHash)
    .first<{ member: string | null; expires_at: number }>()
  if (!pairing || pairing.expires_at < Date.now()) return deviceError("expired_token", 400)
  if (!pairing.member) return deviceError("authorization_pending", 400)
  // Deleting first keeps the claim single-use when the badge retries at the same moment.
  const { meta } = await db().prepare("DELETE FROM badge_pairings WHERE device_hash = ?").bind(deviceHash).run()
  if (!meta.changes) return deviceError("expired_token", 400)
  const token = secret()
  await db()
    .prepare("INSERT INTO badges (token_hash, member, created_at) VALUES (?, ?, ?)")
    .bind(await hash(token), pairing.member, Date.now())
    .run()
  return Response.json({ token })
}

// The badge forgot its token, so the server forgets it too.
export const DELETE: APIRoute = async ({ request }) => {
  const token = bearer(request)
  const badge = token ? await badgeByToken(token) : null
  if (!badge) return deviceError("invalid_token", 401)
  await db().prepare("DELETE FROM badges WHERE token_hash = ?").bind(badge.token_hash).run()
  return new Response(null, { status: 204 })
}
