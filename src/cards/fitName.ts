// The largest line on a card shrinks to the 45.16 mm text width when it is too long, as on the original member card.
const SIZE = 652.6
const WIDTH = 4516

const fit = () => {
  for (const name of document.querySelectorAll<SVGTextElement>("[data-name]")) {
    name.style.fontSize = ""
    const width = name.getComputedTextLength()
    if (width > WIDTH) name.style.fontSize = `${(SIZE * WIDTH) / width}px`
  }
}
document.fonts.ready.then(fit)
addEventListener("card:refit", fit)

export {}
