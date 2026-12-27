import type { APIRoute } from "astro"
import { env } from "cloudflare:workers"
import { storedMedia } from "../../lib/cache"

export const GET: APIRoute = ({ params, request }) => storedMedia(request, () => load(params.key!, request))

async function load(key: string, request: Request) {
  if (!key.startsWith("members/") && !key.startsWith("events/")) return new Response(null, { status: 404 })
  const object = await env.MEDIA.get(key, { onlyIf: request.headers })
  if (!object) return new Response(null, { status: 404 })

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set("ETag", object.httpEtag)
  headers.set("Cache-Control", `${key.startsWith("events/") ? "public" : "private"}, max-age=31536000, immutable`)
  if (!("body" in object)) return new Response(null, { status: 304, headers })

  headers.set("Content-Length", String(object.size))
  return new Response(object.body, { headers })
}
