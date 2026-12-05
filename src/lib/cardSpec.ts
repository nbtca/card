import { mediaUrl, type Member } from "./db"
import type { CardSpec } from "./badgeSync"

// What the browser needs to draw a member's card for the badge, from the same row the card page shows.
export const cardSpec = (m: Member): CardSpec => ({
  word: m.word || m.alias,
  name: m.name,
  sub: [m.section, m.role].filter(Boolean).join(" · "),
  hue: m.hue,
  background: mediaUrl(m.background),
  portrait: mediaUrl(m.portrait),
  back: { alias: m.alias, joined: m.joined, section: m.section, role: m.role, kept: m.kept, hosted: m.hosted, github: m.github, motto: m.motto },
})
