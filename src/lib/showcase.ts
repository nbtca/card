import type { Event, Member } from "./db"

// Workers freeze the clock outside a request, so these are built per request.
export const showcaseMember = (): Member => ({
  id: "",
  email: "",
  name: "你的名字",
  alias: "NBTCA",
  section: "计算机协会",
  role: "社员",
  joined: new Date().getFullYear(),
  github: null,
  motto: null,
  hue: 212,
  photo: null,
  photo_ratio: 1,
  layout: "full",
  zoom: 100,
  shift_x: 0,
  shift_y: 0,
  kept: 0,
  hosted: 0,
  badge: null,
})

export const showcaseEvent = (): Event => {
  const at = (hours: number) => new Date(Date.now() + hours * 36e5).toISOString()
  return {
    slug: "",
    created_by: "",
    title: "理工维修日",
    word: "fix",
    design: "default",
    venue: "图书馆一楼大厅",
    venue_note: "",
    share: null,
    summary: "",
    image: null,
    capacity: null,
    needs_info: 0,
    repair: 0,
    claim_from: at(0),
    claim_until: at(72),
    starts_at: at(72),
    ends_at: at(74),
    album: null,
  }
}
