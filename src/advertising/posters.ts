// The four plates share a 1024 × 512 artboard. Draw once into the sign atlas.
type Ink = CanvasRenderingContext2D
const cream = '#fff1cc'
const condensed = '128px Impact, "Arial Black", sans-serif'
const slab = 'bold 128px Georgia, serif'

function cut(c: Ink, ink: string, path: string, edge?: string, width = 8) {
  const shape = new Path2D(path)
  c.fillStyle = ink
  c.fill(shape)
  if (edge) {
    c.lineWidth = width
    c.strokeStyle = edge
    c.stroke(shape)
  }
}

function disc(c: Ink, ink: string, x: number, y: number, radius: number, ry = radius) {
  c.fillStyle = ink
  c.beginPath()
  c.ellipse(x, y, radius, ry, 0, 0, Math.PI * 2)
  c.fill()
}

// Size the ink itself so that display faces and system fallbacks fit the same layout.
function type(
  c: Ink,
  ink: string,
  word: string,
  x: number,
  y: number,
  w: number,
  h: number,
  face = condensed,
  outline?: string,
  thickness = 6,
) {
  c.save()
  c.font = face
  c.letterSpacing = face === condensed ? '3px' : '0px'
  const m = c.measureText(word)
  c.translate(x, y)
  c.scale(
    w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
    h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
  )
  if (outline) {
    c.lineWidth = thickness
    c.strokeStyle = outline
    c.strokeText(word, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
  }
  c.fillStyle = ink
  c.fillText(word, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
  c.restore()
}

function flash(c: Ink, x: number, y: number, size: number, color = cream) {
  c.save()
  c.translate(x, y)
  c.scale(size / 40, size / 40)
  cut(c, color, 'M0 -50 Q4 -4 40 0 Q4 4 0 50 Q-4 4 -40 0 Q-4 -4 0 -50')
  c.restore()
}

function soda(c: Ink) {
  const dark = '#07283b',
    lagoon = '#008282',
    orange = '#ff581a',
    gold = '#ffc837'
  c.fillStyle = lagoon
  c.fillRect(0, 0, 1024, 512)
  cut(c, dark, 'M0 112L1024 15V325L0 445Z')
  cut(c, gold, 'M0 452L1024 337V396L0 473Z M1024 0V12L0 97V85Z')
  cut(c, orange, 'M0 478L1024 403V512H0Z')
  c.save()
  c.transform(1, -0.1, -0.17, 1, 75, 77)
  type(c, cream, 'C I R C L E   C I T Y   •   I N D I A N A', -20, -32, 374, 22)
  type(c, orange, 'LAPFIZZ', 13, 96, 586, 191)
  type(c, cream, 'LAPFIZZ', 0, 80, 586, 191)
  type(c, gold, 'T I M E   T R I A L   T A N G E R I N E', 8, 307, 560, 30)
  c.restore()

  // Translucent bubbles and a cut tangerine behind the printed can.
  for (let i = 0; i < 21; i++) {
    const x = 586 + ((i * 113) % 436),
      y = (i * 71) % 498,
      r = 5 + ((i * 7) % 20)
    disc(c, '#fff9b77a', x, y, r)
    disc(c, cream, x - r * 0.34, y - r * 0.4, r * 0.24)
  }
  disc(c, dark, 952, 321, 158)
  disc(c, orange, 952, 321, 149)
  disc(c, cream, 952, 321, 132)
  c.save()
  c.translate(952, 321)
  for (let i = 0; i < 9; i++) {
    cut(c, gold, 'M18 -1L111 -34Q126 -1 111 34Z')
    cut(c, orange, 'M55 9L110 10L106 24Z M87 -13L108 -23L110 -12Z')
    c.rotate((Math.PI * 2) / 9)
  }
  c.restore()
  c.save()
  c.translate(789, 253)
  c.rotate(0.235)
  cut(c, orange, 'M-87 -207Q0 -222 87 -207L108 -173V171L88 210Q0 223 -88 210L-108 171V-173Z', dark, 12)
  cut(c, '#b0301c', 'M67 -202L103 -171V170L84 205L45 210Q78 134 67 -202')
  cut(c, gold, 'M-103 -166L-74 -191V201L-103 168Z')
  cut(
    c,
    cream,
    'M-90 -210Q0 -220 90 -210V-193Q0 -186 -90 -193Z M-87 203Q0 211 87 203V213Q0 222 -87 213Z',
    dark,
    5,
  )
  cut(c, dark, 'M-108 -72L108 -128V60L-108 116Z')
  c.transform(1, -0.26, 0, 1, 0, 0)
  type(c, gold, 'LAP', -90, -89, 174, 75)
  type(c, cream, 'FIZZ', -90, -3, 174, 81)
  type(c, cream, '317', -42, -157, 84, 36, slab)
  type(c, cream, 'TANGERINE   SODA', -71, 126, 142, 18)
  c.restore()
  flash(c, 687, 99, 40)
  flash(c, 936, 129, 25)
  flash(c, 575, 393, 28)
}

function pork(c: Ink) {
  const black = '#441e26',
    red = '#b82321',
    pink = '#ff9882',
    butter = '#ffd065'
  c.fillStyle = butter
  c.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 36; i++) {
    c.fillStyle = red
    c.fillRect(i * 30, (i % 2) * 30, 30, 30)
    c.fillRect(i * 30, 482 - (i % 2) * 30, 30, 30)
  }
  disc(c, black, 247, 255, 225)
  disc(c, cream, 247, 255, 216)
  disc(c, red, 247, 255, 205)
  // Winking short-order cook, neckerchief and toque.
  c.save()
  c.translate(244, 260)
  c.rotate(-0.16)
  cut(c, cream, 'M0 135Q-110 74 -101 151Q-102 212 0 163Q113 223 100 143Q97 84 0 135Z', black)
  disc(c, black, 0, 149, 32)
  disc(c, butter, 0, 149, 22)
  cut(
    c,
    pink,
    'M-102 -64Q-224 -130 -169 2L-133 38C-160 164 133 179 140 35Q239 -102 110 -69Q0 -144 -102 -64Z',
    black,
    11,
  )
  cut(c, red, 'M-154 -2L-163 -57L-126 -45Z M133 -44L164 -53L145 -2Z')
  cut(
    c,
    cream,
    'M-114 -67L-129 -119C-218 -160 -143 -225 -80 -193C-43 -265 39 -241 61 -207C133 -238 187 -155 110 -127L99 -79Q-20 -102 -114 -67Z',
    black,
    11,
  )
  cut(
    c,
    black,
    'M-120 -108Q-43 -153 116 -114Q-17 -129 -120 -96Z M-67 -182L-33 -130H-48Z M36 -179L35 -132L20 -131Z',
  )
  disc(c, black, -53, -20, 13, 27)
  disc(c, cream, -49, -31, 4, 7)
  cut(c, black, 'M17 -16Q51 -60 84 -11Q47 -24 17 -4Z M-66 62Q-5 115 61 59Q4 154 -66 62')
  disc(c, red, 94, 30, 22, 12)
  disc(c, red, -98, 29, 22, 12)
  disc(c, black, -4, 33, 72, 47)
  disc(c, '#ff6553', -4, 31, 62, 37)
  for (const x of [-28, 21]) disc(c, black, x, 30, 10, 18)
  cut(c, cream, 'M-81 15L-116 -7L-94 19ZM80 12L107 -9L96 17Z')
  c.restore()
  type(c, black, 'PORK', 495, 94, 476, 158, condensed, black, 4)
  type(c, cream, 'PORK', 488, 84, 476, 158, condensed, black, 8)
  type(c, red, 'PORK', 488, 84, 476, 158)
  type(c, black, 'AUTHORITY', 486, 269, 493, 93)
  type(c, red, 'THE BUN IS FOR SCALE.', 494, 396, 478, 36, 'italic ' + slab)
}

function vinyl(c: Ink) {
  const night = '#171336',
    lilac = '#d998ff',
    coral = '#ff6748',
    pink = '#f43981'
  c.fillStyle = night
  c.fillRect(0, 0, 1024, 512)
  c.save()
  c.translate(841, 251)
  for (const [r, color] of [
    [359, coral],
    [323, pink],
    [286, lilac],
    [247, night],
  ] as const)
    disc(c, color, 0, 0, r)
  for (let r = 97; r < 239; r += 8) {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.lineWidth = r % 32 === 1 ? 3 : 1.5
    c.strokeStyle = '#695381'
    c.stroke()
  }
  for (let i = 0; i < 2; i++) {
    cut(c, '#a99fde5e', 'M0 0L-194 -138Q-162 -181 -124 -202Z M0 0L-113 -210L-97 -216Z')
    c.rotate(Math.PI)
  }
  disc(c, coral, 0, 0, 88)
  disc(c, night, 0, 0, 12)
  type(c, night, 'RIPPLE', -50, -56, 100, 30, 'italic ' + slab)
  type(c, night, 'S I D E    B', -31, 34, 62, 10)
  c.restore()
  cut(c, cream, 'M973 -3H993V121L886 375L869 368L973 117Z', night, 6)
  cut(c, lilac, 'M860 334L902 355L866 423L826 401Z', night)
  cut(c, night, 'M866 354L882 362L869 386L853 377Z')
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(0, [26, 13, 0][i])
    type(
      c,
      [pink, coral, cream][i],
      'Ripple',
      37,
      89,
      578,
      227,
      'italic ' + slab,
      night,
      i === 2 ? 4 : 8,
    )
    c.restore()
  }
  type(c, lilac, 'R E C O R D S', 56, 354, 447, 63)
  type(c, cream, 'NEW   /   USED    •    MERIDIAN ST.', 57, 449, 391, 22)
  flash(c, 86, 56, 22, coral)
  flash(c, 380, 69, 42)
  flash(c, 568, 401, 35)
  flash(c, 632, 381, 13)
}

function market(c: Ink) {
  const pine = '#063936',
    leaf = '#379561',
    lime = '#b3cc53',
    gold = '#ffb327',
    rust = '#df4527'
  c.fillStyle = cream
  c.fillRect(0, 0, 1024, 512)
  disc(c, gold, 827, 250, 242)
  cut(c, leaf, 'M0 372Q484 267 1024 444V512H0Z')
  cut(c, pine, 'M1024 277Q492 300 0 499V512H1024Z')
  cut(c, lime, 'M560 512Q707 361 1024 298Q772 366 714 512Z M278 512Q594 336 927 299Q656 330 404 512Z')
  // Sunlit corn with offset rows of kernels, swept back husks and a silk tassel.
  c.save()
  c.translate(780, 249)
  c.rotate(0.27)
  cut(c, rust, 'M-22 -144Q-44 -199 -12 -236L-9 -184L25 -223L11 -171L44 -196L19 -140Z')
  cut(c, pine, 'M-77 76C-139 -277 103 -259 83 75L0 175Z')
  for (let row = 0; row < 9; row++) {
    const n = Math.min(6, row + 3)
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * (row < 4 ? 22 : 24)
      const y = -146 + row * 26 + Math.abs(x) * 0.23
      c.beginPath()
      c.roundRect(x - 10, y - 11, 20, 23, 7)
      c.fillStyle = k === n - 1 ? rust : k === 1 ? cream : gold
      c.fill()
    }
  }
  cut(
    c,
    leaf,
    'M-18 199C-161 159 -100 40 -220 -69Q-35 -40 15 99Q84 -68 190 -89C93 36 151 130 -18 199Z',
    pine,
    10,
  )
  cut(c, lime, 'M-32 169Q-100 21 -184 -40Q-93 -12 -32 169M-6 163Q29 45 144 -44Q84 -9 -6 163')
  c.restore()
  type(c, rust, 'F R O M   T H E   C O U N T Y', 56, 36, 432, 27)
  type(c, pine, 'Circle', 38, 78, 522, 138, slab, pine, 3)
  type(c, pine, 'MARKET', 48, 234, 466, 88)
  type(c, cream, 'PICKED THIS MORNING', 40, 375, 365, 32)
  flash(c, 938, 148, 36)
  flash(c, 666, 90, 22, rust)
}

export function paintPoster(c: Ink, id: 'soda' | 'pork' | 'vinyl' | 'market'): void {
  c.save()
  c.beginPath()
  c.rect(0, 0, 1024, 512)
  c.clip()
  c.lineJoin = 'round'
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
  const plates = { soda, pork, vinyl, market }
  plates[id](c)
  // Dry ink and abraded edges, fixed between visits and independent of game RNG.
  let seed = 317
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (const color of ['#fff3cb50', '#301b1838']) {
    c.fillStyle = color
    for (let i = 0; i < 1050; i++)
      c.fillRect(random() * 1024, random() * 512, 1 + random() ** 5 * 10, 1 + random() * 2)
  }
  c.strokeStyle = '#3025226b'
  c.lineWidth = 12
  c.strokeRect(0, 0, 1024, 512)
  c.restore()
}
