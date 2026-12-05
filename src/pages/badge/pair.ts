import type { APIRoute } from "astro"
import { userCode } from "../../lib/badgeCard"
import { hash, PAIR_TTL, secret } from "../../lib/badges"
import { db } from "../../lib/db"

export const POST: APIRoute = async ({ url }) => {
  const now = Date.now()
  const device = secret()
  const deviceHash = await hash(device)
  // The code is unique; a second draw after a collision costs nothing.
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = userCode()
    const { meta } = await db()
      .prepare("INSERT OR IGNORE INTO badge_pairings (device_hash, user_code, created_at, expires_at) VALUES (?, ?, ?, ?)")
      .bind(deviceHash, code, now, now + PAIR_TTL)
      .run()
    if (!meta.changes) continue
    await db().prepare("DELETE FROM badge_pairings WHERE expires_at < ?").bind(now).run()
    return Response.json({
      device_code: device,
      user_code: code,
      url: new URL(`/pair?c=${code}`, url.origin).href,
      interval: 5,
      expires_in: PAIR_TTL / 1000,
    })
  }
  return Response.json({ error: "busy" }, { status: 503 })
}
