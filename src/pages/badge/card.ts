import type { APIRoute } from "astro"
import { env, waitUntil } from "cloudflare:workers"
import { badgeByToken, bearer, deviceError, touch } from "../../lib/badges"

export const GET: APIRoute = async ({ request }) => {
  const token = bearer(request)
  const badge = token ? await badgeByToken(token) : null
  if (!badge) return deviceError("invalid_token", 401)
  const seen = touch(badge)
  if (seen) waitUntil(seen)
  if (!badge.badge) return deviceError("no_card", 404)
  // Bundle keys are never reused, so the key itself is the version.
  const etag = `"${badge.badge}"`
  const headers = { ETag: etag, "Cache-Control": "no-store" }
  if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers })
  const object = await env.MEDIA.get(badge.badge)
  if (!object) return deviceError("no_card", 404)
  return new Response(object.body, {
    headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Length": String(object.size) },
  })
}
