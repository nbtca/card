// The largest line on a card shrinks to the 45.16 mm text width when it is too long, as on the original member card.
const SIZE = 652.6
const WIDTH = 4516

document.fonts.ready.then(() => {
  for (const name of document.querySelectorAll<SVGTextElement>("[data-name]")) {
    const width = name.getComputedTextLength()
    if (width > WIDTH) name.style.fontSize = `${(SIZE * WIDTH) / width}px`
  }
})

export {}
