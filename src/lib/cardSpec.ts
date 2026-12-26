import { mediaUrl, type Member } from "./db"
import type { CardSpec } from "./badgeSync"

// What the browser needs to draw a member's card for the badge, from the same row the card page shows.
export const cardSpec = (m: Member): CardSpec => ({
  name: m.name,
  alias: m.alias,
  sub: [m.section, m.role].filter(Boolean).join(" · "),
  photo: mediaUrl(m.photo),
  framing: { layout: m.layout, ratio: m.photo_ratio, zoom: m.zoom, x: m.shift_x, y: m.shift_y },
})
