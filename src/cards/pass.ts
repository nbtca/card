import { checkInOpensAt, checkInPhase, mediaUrl, type Event, type Pass } from "../lib/db"
import { formatClock, formatDay, formatSerial } from "../lib/format"
import { qrCode } from "../lib/qr"

export interface PassProps {
  event: Event
  pass: Pick<Pass, "id" | "serial" | "redeemed_at"> | null
  holder: string
  guest: boolean
  size?: "thumb" | "full"
  transitionName?: string | null
  host?: boolean
}

export function ticket({ event, pass, host }: PassProps, origin: string) {
  const when = new Date(event.starts_at)
  const checkIn = checkInPhase(event)
  // The code only reaches the page once it can be used, so a screenshot taken earlier carries nothing.
  const showCode = !!pass && !pass.redeemed_at && checkIn === "open"
  return {
    checkIn,
    opensAt: checkInOpensAt(event),
    showCode,
    state: host ? "host" : pass?.redeemed_at ? "redeemed" : checkIn === "ended" ? "expired" : pass ? "valid" : "preview",
    day: formatDay(when),
    time: formatClock(when),
    serial: pass && !host ? formatSerial(pass.serial) : null,
    image: mediaUrl(event.image),
    qr: qrCode(showCode ? `${origin}/scan#${pass!.id}` : `${origin}/e/${event.slug}`),
  } as const
}

const designs = import.meta.glob<{ default: (props: PassProps) => unknown }>("./passes/*.astro", { eager: true })

export const passDesigns = Object.fromEntries(
  Object.entries(designs).map(([path, module]) => [path.slice("./passes/".length, -".astro".length), module.default]),
)

export const passDesign = (name: string) => passDesigns[name] ?? passDesigns.default!
