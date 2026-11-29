// Draws the flip Pokédex icon pixel by pixel (61×47), adds a black and a white rim around it, writes an SVG.
// Usage: node docs/sprite-sources/draw-dex.mjs public/test/icons/pokedex.svg
import { writeFileSync } from 'node:fs'

const W = 61, H = 47
const px = Array.from({ length: H }, () => Array(W).fill(null))
const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) px[y][x] = c }
const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c) }
const disc = (cx, cy, r, c) => { for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= r * r) set(i, j, c) }
const cut = (x, y, w, h) => { for (const [i, j] of [[x, y], [x + 1, y], [x, y + 1], [x + w - 1, y], [x + w - 2, y], [x + w - 1, y + 1], [x, y + h - 1], [x + 1, y + h - 1], [x, y + h - 2], [x + w - 1, y + h - 1], [x + w - 2, y + h - 1], [x + w - 1, y + h - 2]]) set(i, j, null) }

const RED = '#dc0a2d', LIGHT = '#ff7286', LIGHT2 = '#f2384f', SHADE = '#b0081f', SIDE = '#7a0618', SIDE_TOP = '#93081d', INK = '#14161c'

// One half: body with light on the top and left, shade on the right and bottom, and its thickness underneath.
function half(x, y, w, h) {
  rect(x, y, w, h, RED)
  rect(x, y, w, 2, LIGHT); rect(x, y + 2, w, 1, LIGHT2); rect(x, y, 1, h - 4, LIGHT2)
  rect(x + w - 2, y + 2, 2, h - 6, SHADE); rect(x, y + h - 6, w, 2, SHADE)
  rect(x, y + h - 4, w, 1, SIDE_TOP); rect(x, y + h - 3, w, 3, SIDE)
  cut(x, y, w, h)
}
half(4, 3, 26, 41) // left
half(32, 9, 26, 35) // right

// hinge: a round barrel between the halves
for (const [i, c] of [[29, '#5e0614'], [30, '#c21a36'], [31, '#a3122c'], [32, '#5e0614']]) rect(i, 12, 1, 31, c)
for (const y of [20, 32]) { rect(29, y, 4, 1, '#3e0410'); set(30, y + 1, '#e0526a') }

// big glossy lens: black ring, white bezel, blue glass lit top-left, a shine
disc(13, 10.5, 5.5, INK); disc(13, 10.5, 4.5, '#e3e5ea')
for (const [i, j] of [[10, 7], [11, 6], [12, 6], [9, 8]]) set(i, j, '#fff')
disc(13, 10.5, 3.3, '#2f86e8')
for (let j = 7; j < 15; j++) for (let i = 9; i < 17; i++) {
  if (px[j][i] !== '#2f86e8') continue
  const d = (i - 13) + (j - 10.5)
  if (d < -1.5) set(i, j, '#6fb6ff'); else if (d > 1.5) set(i, j, '#1c5fb8')
}
set(11, 8, '#f2fbff'); set(12, 8, '#cfe9ff'); set(11, 9, '#cfe9ff')

// three small lights with a shine
for (const [cx, base, top, low] of [[20, '#e02424', '#ff8a8a', '#9a1414'], [23.5, '#f2c21b', '#fff0a0', '#b58a0c'], [27, '#2bc35f', '#9af5bb', '#15803d']]) {
  disc(cx, 9, 1.6, INK); disc(cx, 9, 1.1, base); set(Math.floor(cx) - 1, 8, top); set(Math.floor(cx), 9, low)
}

// groove under the top part
rect(4, 16, 26, 1, INK); rect(5, 17, 24, 1, '#ff5a6e')

// screen: bezel lit top-left, sunken glass with a shadow and a reflection
rect(7, 19, 20, 15, '#e9eaee'); rect(7, 19, 20, 1, '#fff'); rect(7, 19, 1, 15, '#f7f8fa')
rect(26, 20, 1, 14, '#a9acb6'); rect(7, 33, 20, 1, '#a9acb6'); cut(7, 19, 20, 15)
rect(9, 21, 16, 11, INK)
rect(10, 22, 14, 9, '#8fd3c1'); rect(10, 22, 14, 2, '#5fa695')
for (const [i, j] of [[18, 25], [19, 25], [17, 26], [18, 26], [16, 27], [21, 25]]) set(i, j, '#d6f7ec')

// controls: round button, two slim buttons, d-pad
disc(10, 37, 2.4, INK); set(9, 35, '#6b7180'); set(9, 36, '#4a4f5c')
rect(14, 35, 5, 1, '#5fe68e'); rect(14, 36, 5, 1, '#1f8a44')
rect(14, 38, 5, 1, '#ffad66'); rect(14, 39, 5, 1, '#b4561a')
rect(21, 36, 7, 3, INK); rect(23, 34, 3, 7, INK); set(23, 34, '#6b7180'); set(21, 36, '#4a4f5c'); set(24, 37, '#2a2e38')

// right: black screen with text and a glint
rect(34, 13, 22, 7, INK); rect(35, 13, 20, 1, '#2a2e38')
rect(36, 15, 6, 1, '#3bd16b'); rect(36, 17, 4, 1, '#2a9c52'); set(52, 14, '#5a6070'); set(53, 14, '#5a6070'); set(53, 15, '#3a3f4a')

// right: blue keys, each lit on top and shaded below
for (const y of [23, 28]) for (const x of [34, 38, 42, 46, 50]) {
  rect(x, y, 3, 3, '#2f86e8'); rect(x, y, 3, 1, '#79bcff'); rect(x, y + 2, 3, 1, '#1c4f9a'); set(x + 2, y, '#4f9cf0')
}

// right: two white buttons and a yellow light
for (const [x, w] of [[34, 8], [44, 7]]) { rect(x, 34, w, 3, '#e3e5ea'); rect(x, 34, w, 1, '#fff'); rect(x, 36, w, 1, '#a9acb6') }
disc(54.5, 35.5, 1.8, INK); disc(54.5, 35.5, 1.2, '#f2c21b'); set(53, 34, '#fff0a0')

// Rims: 1px black around the drawing, then 2px white around that (8 neighbours).
const ring = (inside) => {
  const out = []
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (inside(i, j)) continue
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (inside(i + di, j + dj)) { out.push([i, j]); di = dj = 2 }
  }
  return out
}
const filled = (i, j) => px[j]?.[i] != null
const black = ring(filled); black.forEach(([i, j]) => set(i, j, INK))
for (let k = 0; k < 2; k++) { const white = ring(filled); white.forEach(([i, j]) => set(i, j, '#fff')) }

// SVG: one rect per run of equal colour in a row.
let rects = ''
for (let j = 0; j < H; j++) for (let i = 0; i < W;) {
  const c = px[j][i]; let k = i
  while (k < W && px[j][k] === c) k++
  if (c) rects += `<rect x="${i}" y="${j}" width="${k - i}" height="1" fill="${c}"/>`
  i = k
}
writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="crispEdges">\n<!-- Original pixel drawing of an opened flip Pokédex, shaded for depth (light from the top left), with a black and a white rim like the other PC icons. Drawn by a script (draw-dex.mjs), not traced from a game sprite. -->\n${rects}\n</svg>\n`)
console.log('wrote', process.argv[2])
