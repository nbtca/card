import { db } from "./db"

export const PAIR_TTL = 600_000
const SEEN_EVERY = 3600_000

export const secret = () => crypto.getRandomValues(new Uint8Array(32)).toBase64({ alphabet: "base64url", omitPadding: true })

export const hash = async (value: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))).toHex()

export const deviceError = (error: string, status: number) => Response.json({ error }, { status })

export const bearer = (request: Request) => request.headers.get("Authorization")?.match(/^Bearer ([\w-]{43})$/)?.[1]

export interface Badge {
  token_hash: string
  member: string
  seen_at: number | null
  badge: string | null
}

export const badgeByToken = async (token: string) =>
  db()
    .prepare("SELECT b.token_hash, b.member, b.seen_at, m.badge FROM badges b JOIN members m ON m.id = b.member WHERE b.token_hash = ?")
    .bind(await hash(token))
    .first<Badge>()

// A badge polls often; recording every visit would spend D1 writes on nothing.
export const touch = (badge: Badge, now = Date.now()) =>
  !badge.seen_at || now - badge.seen_at > SEEN_EVERY
    ? db().prepare("UPDATE badges SET seen_at = ? WHERE token_hash = ?").bind(now, badge.token_hash).run()
    : undefined

export const badgeCount = async (member: string) =>
  (await db().prepare("SELECT COUNT(*) AS n FROM badges WHERE member = ?").bind(member).first<{ n: number }>())!.n

export const pairingByCode = (code: string) =>
  db()
    .prepare("SELECT device_hash, member, expires_at FROM badge_pairings WHERE user_code = ?")
    .bind(code)
    .first<{ device_hash: string; member: string | null; expires_at: number }>()
