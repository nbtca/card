// Only Chromium runs an SVG filter inside backdrop-filter; other engines keep the blurred glass from base.css.
const brands = (navigator as unknown as { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands
const refracts = brands?.some(({ brand }) => brand === "Chromium") && !("lite" in document.documentElement.dataset)

const RIM = 10
const BEND = 26
// The thumb lies over the labels, which have to stay readable.
const THUMB_BEND = 5

// Red and blue carry how far each pixel shifts sideways and down. The grey middle stays put, so only the rim bends.
const map = (w: number, h: number, r: number) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${RIM / 2}"/></filter></defs><rect width="100%" height="100%"/><rect width="100%" height="100%" fill="url(#x)"/><rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="${RIM}" y="${RIM}" width="${w - RIM * 2}" height="${h - RIM * 2}" rx="${Math.max(0, r - RIM)}" fill="#800080" filter="url(#b)"/></svg>`,
)}`

if (refracts) {
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  defs.setAttribute("aria-hidden", "true")
  defs.style.cssText = "position:absolute;width:0;height:0"
  document.body.insertAdjacentElement("beforeend", defs as unknown as HTMLElement)

  const lens = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const glass = target as HTMLElement
      const [w, h] = [glass.offsetWidth, glass.offsetHeight]
      if (!w || !h) continue
      const bend = glass.matches(".thumb") ? THUMB_BEND : BEND
      const id = `lens-${w}-${h}-${bend}`
      if (!document.getElementById(id)) {
        defs.insertAdjacentHTML("beforeend", `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${map(w, h, h / 2)}" width="${w}" height="${h}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${-bend}" xChannelSelector="R" yChannelSelector="B"/></filter>`)
      }
      glass.style.setProperty("--lens", `url(#${id})`)
    }
  })
  document.querySelectorAll(".glass, .glass > .thumb").forEach((g) => lens.observe(g))
}

// Safari on iOS only applies :active on a page that listens for touches.
addEventListener("touchstart", () => {}, { passive: true })
addEventListener("pointerdown", (e) => {
  const glass = (e.target as Element).closest<HTMLElement>("a.glass")
  if (!glass) return
  const box = glass.getBoundingClientRect()
  glass.style.setProperty("--press", `${e.clientX - box.left}px ${e.clientY - box.top}px`)
})
