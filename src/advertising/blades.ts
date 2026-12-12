type Shop = 'pork' | 'vinyl' | 'pitfit' | 'pantry'
type Paint = string | CanvasGradient

const ivory = '#fff6cd'
const ink = '#17142b'

// All coordinates are in the 512 × 1024 print. Keep cutouts transparent for the sky behind the sign.
function press(c: CanvasRenderingContext2D) {
  function draw(d: string | Path2D, fill: Paint | null, edge = ink, width = 0) {
    const p = typeof d === 'string' ? new Path2D(d) : d
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (width) {
      c.strokeStyle = edge
      c.lineWidth = width
      c.stroke(p)
    }
    return p
  }
  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    fill: Paint | null,
    edge = ink,
    width = 0,
  ) {
    const p = new Path2D()
    p.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
    return draw(p, fill, edge, width)
  }
  function ramp(top: number, bottom: number, ...stops: string[]) {
    const g = c.createLinearGradient(0, top, 0, bottom)
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s))
    return g
  }
  function tube(d: string | Path2D, color: string, core = ivory, thickness = 7) {
    c.save()
    c.shadowBlur = thickness * 2
    c.shadowColor = color
    const p = draw(d, null, color, thickness * 2)
    draw(p, null, core, thickness)
    c.restore()
  }
  function shell(d: string, face: Paint, trim: string) {
    const p = new Path2D(d)
    c.save()
    c.translate(0, 10)
    draw(p, ink, ink, 30)
    c.restore()
    draw(p, face, ink, 30)
    draw(p, null, trim, 14)
    draw(p, null, ivory, 4)
  }
  // Fit actual ink bounds so fallback fonts keep the same placement and cap height.
  function label(text: string, y: number, w: number, h: number, color: string, serif = false, tilt = 0) {
    c.save()
    c.font = serif ? 'bold 100px Georgia, serif' : '100px Impact, "Arial Black", sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'alphabetic'
    const m = c.measureText(text)
    c.translate(256, y)
    c.rotate(tilt)
    c.translate(-w / 2, 0)
    c.scale(
      w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
      h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    )
    c.fillStyle = color
    c.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
    c.restore()
  }
  return { draw, oval, ramp, tube, shell, label }
}

type Press = ReturnType<typeof press>

function diner({ draw, oval, ramp, tube, shell, label }: Press) {
  const plum = '#510f32'
  const orange = '#ff7b30'
  shell('M80 248 H432 V795 L256 988 80 795Z', ramp(240, 960, '#92223c', plum, '#be1d35'), orange)
  // Winged enamel marquee and the cook in his paper cap.
  shell('M28 428 L484 365 457 689 57 722Z', ramp(380, 725, '#ff4334', '#c10d2c', '#8c0d2b'), '#ffd050')
  draw(
    'M63 353 H455 L421 384 H97Z M36 306 H476 L444 336 H68Z M17 260 H495 L466 289 H46Z',
    '#ffc04e',
    plum,
    9,
  )
  draw(
    'M140 237 Q70 248 67 142 Q125 118 166 174 M362 191 Q398 119 446 158 Q441 228 369 239',
    '#ff837e',
    plum,
    14,
  )
  oval(255, 261, 145, 129, ramp(140, 390, '#ffd8a3', '#ff947e', '#f94e5f'), plum, 13)
  draw(
    'M148 171 L155 129 C49 69 170 4 211 53 C242 2 316 17 323 53 C412 31 413 126 359 130 L358 177 Q244 138 148 171Z',
    ivory,
    plum,
    13,
  )
  draw('M151 135 Q245 105 358 141 M205 92 L214 117 M310 92 L297 119', null, '#f58b71', 9)
  draw('M86 160 Q109 157 126 178 L100 199Z M427 170 Q415 158 392 183 L412 211Z', '#ce415b')
  oval(192, 227, 15, 29, plum)
  oval(188, 216, 5, 8, ivory)
  draw('M295 229 Q318 189 341 233 M183 308 Q253 407 333 303', null, plum, 14)
  oval(255, 281, 71, 46, '#ff6875', plum, 11)
  draw('M216 258 Q231 247 263 247', null, '#ffc08c', 6)
  for (const x of [230, 280]) oval(x, 280, 10, 18, plum)
  label('PORK', 448, 354, 139, plum)
  label('PORK', 436, 354, 139, ivory)
  label('AUTHORITY', 604, 332, 59, '#ffe784')
  label('DINER', 745, 267, 68, ivory)
  tube('M174 845 L256 929 338 845 M256 864 V918', '#ff663c')
  for (let i = 0; i < 6; i++) {
    for (const x of [59 + i * 5, 453 - i * 5]) oval(x, 456 + i * 42, 6, 6, '#ffffc7')
  }
}

function records({ draw, oval, ramp, tube, shell, label }: Press) {
  const mint = '#51ffea'
  const pink = '#ff4187'
  shell(
    'M59 296 H453 L409 845 C398 1037 114 1037 103 845Z',
    ramp(290, 950, '#53247b', '#190d47', '#272368'),
    mint,
  )
  oval(256, 257, 233, 233, '#100d2b', ink, 15)
  draw(
    'M256 257 L44 205 Q68 109 154 65Z M256 257 L468 309 Q444 405 358 449Z',
    ramp(60, 450, '#498aa7', '#312155', '#bc477f'),
  )
  for (let r = 113; r < 228; r += 14) oval(256, 257, r, r, null, '#0b0821', 5)
  tube(oval(256, 257, 223, 223, null), '#b344ff', '#ffbcff', 6)
  oval(256, 257, 101, 101, ramp(140, 348, '#ffcd68', pink, '#c51b84'), ink, 8)
  oval(256, 257, 79, 79, null, '#ab2379', 3)
  draw('M219 219 Q256 184 293 219 M238 306 H274', null, ivory, 9)
  oval(256, 257, 22, 22, ink, ivory, 6)
  // A needle dropping onto the record and the resulting ripples.
  draw('M397 138 V276 L318 358', null, ink, 41)
  draw('M397 138 V276 L318 358', null, mint, 19)
  oval(397, 138, 36, 36, ivory, ink, 10)
  oval(397, 138, 13, 13, '#5441c7')
  draw('M316 323 L356 363 298 421 258 381Z', ivory, ink, 11)
  tube('M236 385 H133 M211 356 L155 339 M211 415 L155 432', pink, '#fff5fb', 6)
  shell('M26 528 L483 461 461 627 48 687Z', '#30135c', pink)
  label('Ripple', 521, 368, 121, '#ce2d94', true, -0.145)
  label('Ripple', 511, 368, 121, ivory, true, -0.145)
  label('RECORDS', 712, 281, 73, mint)
  for (let i = 0; i < 3; i++) {
    const x = 75 - i * 17
    const y = 832 + i * 32
    tube(`M${256 - x} ${y} Q256 ${y + 35} ${256 + x} ${y}`, pink, '#ffb2db', 5)
  }
}

function apparel({ draw, oval, ramp, shell, label }: Press) {
  const yellow = '#eeff41'
  const red = '#ff421c'
  shell('M31 96 L97 30 H478 V902 L412 975 H31Z', '#14171f', '#89999b')
  draw('M56 110 L109 55 H452 V390 H56Z', ramp(50, 390, red, '#c4180c'))
  // A racing helmet, with a swept visor and the reflection of the pit wall.
  draw(
    'M93 312 C55 16 409 33 398 244 L436 329 232 363Z',
    ramp(94, 320, '#ffffff', ivory, '#a8a6ae'),
    ink,
    13,
  )
  draw('M92 260 L203 303 405 293 430 329 232 352 99 306Z', yellow)
  draw(
    'M245 181 L390 159 417 239 283 255 Q226 252 245 181Z',
    ramp(154, 256, '#3781a3', '#171c43'),
    ink,
    14,
  )
  draw('M288 184 L319 181 276 238 259 223Z M338 180 L356 178 311 238 293 239Z', '#8ae9ee')
  draw('M98 229 L173 183 235 99 268 103 194 223 95 266Z', red)
  oval(202, 217, 35, 35, '#535f69', ink, 12)
  oval(202, 217, 12, 12, ivory)
  draw('M374 309 L380 324 M394 307 L400 322', null, ink, 9)
  label('GRID', 423, 389, 135, ivory)
  label('WEAR', 578, 389, 127, yellow)
  draw('M50 733 H460 L440 762 H50Z M50 780 H410 L390 809 H50Z', red)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 10 - row; col++) {
      if ((col + row) % 2 === 0) continue
      const x = 56 + col * 40
      draw(`M${x} ${832 + row * 39} h40 v39 h-40Z`, ivory)
    }
  }
}

function market({ draw, oval, ramp, tube, shell, label }: Press) {
  const green = '#063d3b'
  const lime = '#b5f76a'
  const amber = '#ffbd35'
  shell(
    'M50 242 Q256 54 462 242 V793 L256 986 50 793Z',
    ramp(160, 975, '#028b68', green, '#035548'),
    lime,
  )
  // Citrus crate label, with leaves breaking the die line.
  oval(256, 312, 177, 177, ramp(136, 480, '#ffe876', '#ffad19', '#fb5923'), green, 15)
  draw(
    'M253 160 Q247 9 57 38 Q82 176 253 160Z M253 160 Q394 159 412 61 Q285 45 253 160Z',
    lime,
    green,
    15,
  )
  draw('M121 74 L253 160 350 94', null, green, 10)
  oval(256, 312, 149, 149, ramp(163, 461, '#ffc523', '#ff681b'), ivory, 14)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    draw(`M256 312 L${256 + Math.cos(a) * 144} ${312 + Math.sin(a) * 144}`, null, ivory, 11)
  }
  draw(
    'M145 278 Q151 253 165 243 M297 204 Q318 211 325 222 M358 378 Q368 363 371 351',
    null,
    '#ffe897',
    10,
  )
  oval(256, 312, 23, 23, ivory)
  shell('M24 533 Q256 413 488 533 V668 H24Z', ivory, amber)
  label('CIRCLE', 532, 398, 105, green, true)
  label('MARKET', 706, 354, 83, ivory)
  tube('M168 827 Q256 898 344 827 M206 880 L256 927 306 880', '#ff9834', ivory)
}

const designs = { pork: diner, vinyl: records, pitfit: apparel, pantry: market }

export function paintBlade(c: CanvasRenderingContext2D, id: Shop): void {
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  designs[id](press(c))
  c.restore()
}
