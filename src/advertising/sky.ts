type Surface = CanvasRenderingContext2D
type Ink = string | CanvasGradient

function cut(c: Surface, ink: Ink, outline: string) {
  c.fillStyle = ink
  c.fill(new Path2D(outline))
}

function oval(c: Surface, ink: Ink, x: number, y: number, rx: number, ry = rx, tilt = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2)
  c.fillStyle = ink
  c.fill()
}

function wash(c: Surface, top: string, bottom: string, from = 0, to = 512) {
  const gradient = c.createLinearGradient(0, from, 0, to)
  gradient.addColorStop(0, top)
  gradient.addColorStop(1, bottom)
  return gradient
}

// Fit the ink bounds rather than the advance so stacked lines share the same edges
// even on a machine with a different local sans-serif.
function type(c: Surface, text: string, ink: Ink, x: number, y: number, w: number, h: number) {
  c.save()
  c.font = '900 160px "Arial Black", Arial, sans-serif'
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
  const m = c.measureText(text)
  c.translate(x, y)
  c.scale(
    w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
    h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
  )
  c.fillStyle = ink
  c.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
  c.restore()
}

const navy = '#07172d'
const paper = '#fff8db'

function slick(c: Surface, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  c.rotate(0.23)
  cut(c, navy, 'M-33 -85 Q-82 -78 -80 7 Q-78 88 -25 90 L22 90 L22 -85Z')
  cut(c, '#355069', 'M-78 -14 Q-70 -84 -32 -85 H19 L-9 -57 L-70 -40Z')
  cut(c, '#6e96a8', 'M-65 -53 Q-55 -82 -28 -83 L14 -83 L-6 -76Z')
  oval(c, navy, 18, 2, 57, 88)
  oval(c, '#ffb833', 22, 1, 47, 76)
  oval(c, navy, 23, 2, 45, 73)
  oval(c, '#425269', 25, 3, 35, 57)
  oval(c, '#040c20', 29, 6, 33, 55)
  for (let i = 0; i < 9; i++) {
    const angle = (i * 2 * Math.PI) / 9
    c.beginPath()
    c.moveTo(22, 5)
    c.lineTo(28 + Math.cos(angle) * 31, 6 + Math.sin(angle) * 52)
    c.lineWidth = 4
    c.strokeStyle = '#304258'
    c.stroke()
  }
  oval(c, '#ff5530', 23, 4, 10, 17)
  oval(c, paper, 22, 2, 5, 8)
  c.restore()
}

function roadster(c: Surface) {
  const teal = '#02b8bd'
  const ice = '#8effee'
  const blue = '#075775'
  // Rear wing, far front slick and suspension.
  cut(c, navy, 'M790 100 L1015 24 L1030 105 L934 146 L931 171 L877 156 L882 126 L791 125Z')
  cut(c, paper, 'M800 102 L980 42 L964 65 L806 112Z')
  cut(c, teal, 'M985 43 L1014 30 L1015 97 L969 117Z')
  slick(c, 974, 209, 0.89)
  slick(c, 599, 261, 0.84)
  cut(c, navy, 'M583 244 L760 229 L790 315 L608 287 L591 270 L705 272 L719 246Z')
  // Airbox and the driver tucked into the cockpit.
  cut(c, navy, 'M772 195 L847 103 Q854 82 882 91 L961 177 L883 246Z')
  cut(c, teal, 'M843 115 Q858 82 880 99 L939 166 L895 155 L869 115Z')
  oval(c, navy, 809, 172, 46, 43)
  oval(c, '#ff5028', 808, 173, 38, 36)
  cut(c, paper, 'M777 155 Q796 124 836 148 L816 148 L787 162Z')
  cut(c, navy, 'M768 159 L835 160 L818 181 L765 179Z')
  cut(c, '#ffce2e', 'M776 162 H814 L781 170Z')
  cut(c, navy, 'M719 215 Q760 150 880 192 L882 207 Q762 173 742 222Z')
  // Body, sidepod, nose cone and painted racing stripe.
  cut(c, navy, 'M553 331 L723 196 L795 203 L835 220 Q899 153 949 167 L932 262 L857 326 L636 383Z')
  cut(c, blue, 'M582 325 L770 208 L834 229 Q885 180 930 177 L914 243 L731 309 L643 367Z')
  cut(c, teal, 'M567 328 L726 201 L780 210 L823 230 L698 288 L638 359Z')
  cut(c, ice, 'M579 325 L727 203 L755 208 L677 261Z M837 230 Q878 186 926 181 L921 190Z')
  cut(c, paper, 'M592 339 L746 206 L770 209 L620 351Z')
  cut(c, '#ff461f', 'M600 343 L753 207 L762 209 L608 347Z')
  // A foreshortened number panel and the two wing mirrors.
  oval(c, paper, 681, 269, 43, 18, -0.6)
  cut(c, navy, 'M683 253 L709 257 L700 264 L668 286 L654 283 L689 263 L675 261Z')
  cut(
    c,
    navy,
    'M739 216 L728 184 L704 181 L712 165 L743 170 L738 183 L745 211Z M814 230 L850 207 L862 211 L832 236Z',
  )
  cut(c, '#ff4921', 'M707 174 L712 165 L744 169 L739 178Z M845 199 L884 192 L887 206 L853 214Z')
  cut(c, paper, 'M846 199 L884 192 L881 196 L850 202Z')
  // Wing planes and endplates sit in front of the tires.
  slick(c, 810, 346, 1.2)
  cut(c, navy, 'M496 291 L529 288 L538 315 L786 388 L787 435 L720 473 L478 368Z')
  cut(c, teal, 'M502 312 L509 298 L524 295 L531 329 L741 390 L716 412 L501 340Z')
  cut(c, paper, 'M501 345 L711 419 L696 439 L493 360Z')
  cut(c, blue, 'M711 415 L776 381 L775 427 L712 462Z')
  cut(c, ice, 'M714 416 L776 384 L772 393 L715 424Z')
  cut(c, navy, 'M556 318 L633 342 L645 373 L568 349Z')
  cut(c, '#ff4921', 'M560 316 L632 338 L637 356 L561 333Z')
}

function race(c: Surface) {
  c.fillStyle = wash(c, '#ffcc26', '#ff3815')
  c.fillRect(0, 0, 1024, 512)
  cut(c, '#ff5724', 'M0 312 L803 0 H918 L0 512Z')
  cut(c, '#ffeb75', 'M430 268 L1024 0 V98Z M557 279 L1024 131 V160Z')
  cut(c, navy, 'M0 512 L1024 225 V512Z')
  cut(c, '#14617c', 'M0 512 L1024 289 V328Z M320 512 L1024 392 V410Z')
  cut(c, '#ff5e25', 'M748 512 L1024 416 V442Z')
  oval(c, '#020c1d', 807, 448, 265, 32, -0.15)
  c.save()
  c.transform(1, 0, -0.18, 1, 84, 0)
  type(c, 'CROSSROADS 500', navy, 24, 38, 408, 36)
  type(c, 'RACE', '#df3317', 18, 106, 424, 144)
  type(c, 'RACE', navy, 22, 96, 424, 144)
  type(c, 'WEEK', navy, 13, 270, 439, 144)
  type(c, 'WEEK', paper, 19, 258, 439, 144)
  for (let i = 0; i < 18; i++) {
    c.fillStyle = i % 2 ? paper : navy
    c.fillRect(18 + i * 25, 426, 26, 50)
    c.fillStyle = i % 2 ? navy : paper
    c.fillRect(18 + i * 25, 451, 26, 25)
  }
  c.restore()
  roadster(c)
}

function gridwear(c: Surface) {
  const dark = '#0b1018'
  const lime = '#dcff2b'
  c.fillStyle = dark
  c.fillRect(0, 0, 1024, 512)
  cut(c, lime, 'M710 0 H1024 V512 H461Z')
  c.save()
  c.transform(1, 0, -0.11, 1, 48, 0)
  for (let i = 0; i < 3; i++) {
    cut(c, lime, 'M24 37 H75 L61 65 H10Z')
    c.translate(59, 0)
  }
  c.restore()
  type(c, 'GRID', '#f6f8fc', 42, 94, 423, 145)
  type(c, 'WEAR', lime, 39, 256, 423, 141)
  type(c, 'SOUTH MERIDIAN', '#f6f8fc', 47, 436, 342, 30)
  // A satin pit jacket with dropped shoulders, contrast piping and a stitched back patch.
  c.save()
  c.translate(835, 254)
  c.rotate(0.22)
  cut(
    c,
    '#1b2541',
    'M-91 -158 Q-85 -203 0 -203 Q85 -204 91 -158 L201 -115 L325 246 L213 278 L139 65 L153 260 H-153 L-139 65 L-213 278 L-325 246 L-201 -115Z',
  )
  cut(c, dark, 'M-87 -166 Q-61 -190 0 -190 Q61 -190 86 -166 Q15 -175 -87 -166Z')
  cut(c, '#394d7d', 'M-95 -150 L-24 -95 L81 -135 L91 -161 Q0 -183 -95 -150Z')
  cut(c, dark, 'M-105 -152 Q-10 -113 90 -157 L164 -130 L81 -120 L-47 -76 L-76 -100 L-193 -116Z')
  // Sleeves and fabric folds.
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    cut(c, '#374876', 'M171 -119 L199 -111 L310 231 L250 191 L196 45 L214 43 L165 -84Z')
    cut(c, dark, 'M154 -110 L148 -1 L205 142 L155 89 L181 171 L147 112 L115 172 L139 31 L111 42Z')
    cut(c, '#e7eaff', 'M102 -153 L201 -115 L239 -3 L192 -24 L166 -96Z')
    cut(c, lime, 'M123 -124 L164 -95 L191 -17 L240 3 L248 29 L185 3Z')
    cut(c, dark, 'M186 -108 L201 -115 L215 -73 L198 -78Z')
    cut(
      c,
      dark,
      'M-91 -153 L-81 -156 L-35 -131Z M209 48 L254 65 L258 78 L213 61Z M214 66 L259 83 L263 96 L218 79Z M219 84 L264 101 L268 114 L223 97Z',
    )
    cut(c, dark, 'M213 278 L325 246 L322 232 L207 259Z')
    c.restore()
  }
  cut(c, '#344475', 'M-151 239 L-89 193 L-112 222 L100 150 L139 176 L-6 242 L94 224 L152 258Z')
  cut(c, dark, 'M-140 198 L-80 130 L32 161 L-52 155Z M-127 -104 L-62 -79 L-102 -15Z')
  cut(
    c,
    lime,
    'M-96 19 Q-82 -62 40 -58 H113 L89 -10 H17 Q-26 -10 -32 26 Q-42 66 17 58 L26 39 H-13 L4 8 H95 L50 98 H-13 Q-121 105 -96 19Z',
  )
  type(c, 'GRIDWEAR', '#f6f8fc', -88, 114, 154, 18)
  c.restore()
}

function night(c: Surface) {
  const pink = '#ff44ac'
  const mint = '#67fff1'
  const midnight = '#120d31'
  c.fillStyle = wash(c, '#090725', '#57177d')
  c.fillRect(0, 0, 1024, 512)
  const glow = c.createRadialGradient(764, 232, 170, 764, 232, 325)
  glow.addColorStop(0, '#ff3397')
  glow.addColorStop(1, '#e918c000')
  oval(c, glow, 764, 232, 325)
  // Vinyl moon rising over the downtown towers.
  oval(c, wash(c, '#fff09c', '#ff158e', 35, 364), 764, 232, 198)
  for (let radius = 80; radius < 198; radius += 12) {
    c.beginPath()
    c.arc(764, 232, radius, 0, 2 * Math.PI)
    c.strokeStyle = '#95145666'
    c.lineWidth = 3
    c.stroke()
  }
  oval(c, midnight, 764, 232, 74)
  oval(c, mint, 764, 232, 15)
  cut(c, '#fff1aa66', 'M709 183 L618 98 Q648 62 727 37 L750 160Z')
  cut(
    c,
    midnight,
    'M0 472 H513 V349 H533 V310 H564 V248 H608 V276 H633 V364 H659 V317 H691 V344 H713 V324 H769 V360 H812 V302 H848 V239 H862 V173 H878 L885 98 L891 173 H913 V239 H923 V345 H946 V283 H972 V232 H1024 V512 H0Z',
  )
  for (const [x, y, floors] of [
    [575, 260, 9],
    [727, 336, 5],
    [872, 189, 15],
    [981, 246, 11],
  ]) {
    for (let i = 0; i < floors; i++) {
      c.fillStyle = i % 4 ? '#9445cd' : pink
      c.fillRect(x, y + i * 13, 25, 5)
    }
  }
  cut(
    c,
    mint,
    'M563 248 H608 V253 H568 V354 H563Z M860 173 H913 V178 H866 V236 H860Z M493 406 H1000 L799 414 H512Z',
  )
  cut(c, pink, 'M576 427 H1024 L861 433Z M694 451 L916 445 L827 458Z M601 479 H821 L788 484Z')
  type(c, 'LOOP LONG', mint, 51, 45, 334, 39)
  type(c, 'WLOP', pink, 43, 110, 453, 114)
  type(c, '93.1', '#fff8e8', 42, 237, 452, 152)
  type(c, 'MIDNIGHT HOUSE', mint, 48, 422, 433, 40)
  for (const [x, y, s] of [
    [506, 60, 24],
    [553, 153, 12],
    [973, 93, 25],
    [944, 47, 9],
  ]) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    cut(c, '#fff8e8', 'M0 -1 Q0 0 1 0 Q0 0 0 1 Q0 0 -1 0 Q0 0 0 -1Z')
    c.restore()
  }
}

/** Draw an opaque 1024 × 512 billboard master in the caller's current coordinate space. */
export function paintSky(c: Surface, id: 'race' | 'gridwear' | 'night'): void {
  c.save()
  c.beginPath()
  c.rect(0, 0, 1024, 512)
  c.clip()
  if (id === 'race') race(c)
  else if (id === 'gridwear') gridwear(c)
  else night(c)
  c.restore()
}
