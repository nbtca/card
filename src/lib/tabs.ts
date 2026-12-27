const SLOP = 6
const LEAVE = 60

const bar = document.querySelector<HTMLElement>("[data-tabs]")!
const tabs = [...bar.querySelectorAll("a")]
const current = tabs.findIndex((tab) => tab.hasAttribute("aria-current"))

const place = (at: number) => {
  bar.style.setProperty("--at", String(at))
  tabs.forEach((tab, i) => tab.toggleAttribute("data-lit", i === Math.round(at)))
  if ("on" in bar.dataset) return
  // Settles the position first, so a thumb that was hidden appears in place instead of sliding in.
  void bar.offsetWidth
  bar.dataset.on = ""
}
const rest = () => {
  if (current >= 0) return place(current)
  delete bar.dataset.on
  tabs.forEach((tab) => tab.removeAttribute("data-lit"))
}

let held: { id: number; x: number; y: number; tab: number } | null = null
let dragged = false
let target = -1

// Past either end the thumb follows with growing resistance.
const stretch = (at: number) => {
  const over = at < 0 ? at : Math.max(0, at - (tabs.length - 1))
  return at - over + Math.sign(over) * (0.12 * (1 - 1 / (Math.abs(over) * 4 + 1)))
}

bar.addEventListener("pointerdown", (e) => {
  dragged = false
  const tab = tabs.findIndex((a) => a.contains(e.target as Node))
  // A mouse gets the slide on click but not the lift: Apple keeps glass quieter under a pointer than under a finger.
  if (e.pointerType === "mouse" || !e.isPrimary || tab < 0) return
  held = { id: e.pointerId, x: e.clientX, y: e.clientY, tab }
  target = tab
  bar.dataset.held = ""
  place(tab)
})
addEventListener("pointermove", (e) => {
  if (e.pointerId !== held?.id) return
  dragged ||= Math.hypot(e.clientX - held.x, e.clientY - held.y) > SLOP
  if (!dragged) return
  const box = bar.getBoundingClientRect()
  if (e.clientY < box.top - LEAVE || e.clientY > box.bottom + LEAVE) {
    target = -1
    delete bar.dataset.dragging
    return rest()
  }
  bar.dataset.dragging = ""
  const at = stretch(held.tab + (e.clientX - held.x) / tabs[0].offsetWidth)
  target = Math.min(tabs.length - 1, Math.max(0, Math.round(at)))
  place(at)
})
const release = (e: PointerEvent) => {
  if (e.pointerId !== held?.id) return
  held = null
  delete bar.dataset.held
  delete bar.dataset.dragging
  if (e.type === "pointercancel") return rest()
  if (!dragged) return
  if (target < 0 || target === current) return rest()
  place(target)
  tabs[target].click()
}
addEventListener("pointerup", release)
addEventListener("pointercancel", release)

bar.addEventListener("click", (e) => {
  // The browser may add its own click after a short drag, on the tab where the finger first landed.
  if (dragged && e.isTrusted) return e.preventDefault()
  const tab = tabs.findIndex((a) => a.contains(e.target as Node))
  if (tab >= 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) place(tab)
})
bar.addEventListener("dragstart", (e) => e.preventDefault())
// The back button can restore this page as it was left, with the thumb on the tab that was opened.
addEventListener("pagehide", rest)
