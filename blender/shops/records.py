"""Ripple Records, a plum enamel storefront with a turntable marquee."""

INK = "#161225"
PLUM = "#352048"
CORAL = "#ff536b"
AQUA = "#47dfce"
HONEY = "#ffab45"
PAPER = "#ffebc2"
WALNUT = "#8b4237"
PALETTE = (PLUM, AQUA, INK, "#472943", CORAL)


def _vinyl(s, x: float, y: float, z: float, radius: float, label: str) -> None:
    """Concentric runout grooves, reflected highlights and a punched paper label."""
    for i, (scale, color) in enumerate((
        (1, "#080919"), (.9, "#453857"), (.865, INK), (.69, "#453857"),
        (.665, INK), (.345, label), (.053, INK),
    )):
        r = radius * scale
        s.disc(x, y, z + .003 * i, r, r, color, n=24 if scale > .35 else 12)
    for sign in (-1, 1):
        r = sign * radius
        s.face([(x + dx * r, y + dy * r, z + .017) for dx, dy in (
            (.32, .21), (.8, .46), (.66, .64), (.26, .27),
        )], "#776c93")


def _marquee(s, w: float) -> None:
    s.box(0, 3.68, .333, w - .27, 1.15, .045, "#261639")
    s.disc(0, 3.68, .365, .56, .56, "!ff516a", n=32)
    _vinyl(s, 0, 3.68, .37, .506, HONEY)
    # Brass tonearm bends in from the upper right of the turntable.
    s.disc(.447, 4.044, .396, .071, .071, PAPER, n=12)
    s.line(.447, 4.044, .393, 3.664, .403, .034, PAPER)
    s.line(.397, 3.675, .288, 3.523, .408, .034, PAPER)
    s.line(.317, 3.56, .237, 3.472, .413, .069, AQUA)
    span = min(4.18, w / 2 - 1.21)
    for side, word, light in ((-1, "RIPPLE", "!77fff1"), (1, "RECORDS", "!ffe4ae")):
        center = side * (.69 + span / 2)
        s.text(word, center, 3.68, .386, span, .68, light, slant=.1)
        # Head and tail of a three-stripe pinline extend to the facade ends.
        for i, color in enumerate((CORAL, HONEY, AQUA)):
            tip = side * (.785 + span + i * .038)
            y = 3.50 + i * .18
            s.line(tip, y, side * (w / 2 - .18), y, .37, .11, color)
    s.box(0, 3.047, .423, w - .28, .051, .206, INK)
    s.box(0, 3.046, .529, w - .36, .022, .012, "!ff557c")
    s.blade(-w / 2 + .17, 2.57, .35, .86, INK, "!65eddd", "LP")


def _sleeve(s, x: float, size: float, index: int) -> None:
    """Small screen-printed LP jackets on the front rail, all art in local metres."""
    bg, fg = (
        (CORAL, INK), (AQUA, PLUM), (PAPER, CORAL), (INK, HONEY),
        ("#855bc2", PAPER), (HONEY, PLUM), (PLUM, AQUA),
    )[index % 7]
    y = .856 + size / 2
    s.face([(x + dx * size, y + dy * size, .328) for dx, dy in (
        (-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5),
    )], bg)
    motif = index % 4
    if motif == 0:
        s.disc(x, y, .333, size * .34, size * .34, fg, n=10)
    elif motif == 1:
        for offset in (-.21, 0, .21):
            s.line(x + (offset - .15) * size, y - .33 * size,
                   x + (offset + .15) * size, y + .33 * size, .333, size * .13, fg)
    elif motif == 2:
        s.face([(x - .39 * size, y - .31 * size, .333),
                (x + .39 * size, y - .31 * size, .333),
                (x, y + .35 * size, .333)], fg)
    else:
        for sign in (-1, 1):
            s.disc(x + sign * .16 * size, y + sign * .16 * size, .333,
                   .206 * size, .206 * size, fg, n=8)
    s.line(x - .38 * size, y + .41 * size, x + .042 * size, y + .41 * size,
           .338, .012, fg)


def _poster(s, center: float, side: int) -> None:
    # A suspended oversized sleeve with the disc sliding out towards the street corner.
    x = center - side * .246
    stock, paper, label = ("NEW", HONEY, AQUA) if side < 0 else ("USED", AQUA, CORAL)
    for offset in (-.38, .38):
        s.box(x + offset, 2.665, .278, .018, .353, .02, HONEY)
    _vinyl(s, center + side * .31, 1.965, .245, .495, label)
    s.box(x, 1.965, .285, 1.065, 1.065, .035, PAPER)
    s.box(x, 1.965, .306, 1.006, 1.006, .009, paper)
    s.disc(x, 2.127, .316, .275, .275, CORAL if side < 0 else PLUM, n=20)
    for i in range(4):
        y = 1.85 + .055 * i
        dx = .35 - .035 * i
        s.line(x - dx, y, x + dx, y, .323, .027, paper)
    s.text(stock, x, 1.658, .328, .866, .198, INK)


def _speaker(s, x: float) -> None:
    s.box(x, 1.943, .255, .49, 1.154, .116, WALNUT)
    s.box(x, 1.943, .315, .433, 1.083, .014, INK)
    for y, r in ((1.699, .193), (2.156, .129)):
        for i, (scale, color) in enumerate(((1, HONEY), (.91, "#443a55"), (.41, INK))):
            s.disc(x, y, .326 + .005 * i, r * scale, r * scale, color, n=14)
    s.box(x, 2.39, .328, .174, .03, .018, PAPER)


def _window(s, center: float, width: float, side: int) -> None:
    _poster(s, center, side)
    for direction in (-1, 1):
        wing = width / 2 - .862
        if wing > .62:
            _speaker(s, center + direction * (width / 2 - .318))
            wing -= .62
        bars = int(wing / .147)
        for i in range(bars):
            x = center + direction * (.86 + (i + .5) * wing / bars)
            h = (.34, .58, .85, .7, .42, .91, .62)[(i + side) % 7]
            s.line(x, 1.43, x, 1.43 + h, .222, .091, CORAL if side < 0 else AQUA)
            s.line(x, 1.465 + h, x, 1.512 + h, .222, .091, "!ffb150")
    s.box(center, 2.763, .297, width - .074, .069, .181, INK)
    s.box(center, 2.721, .351, width - .148, .025, .048, "!ffbf76")

    # A single walnut record bin behind the sill with a raised retaining lip.
    s.box(center, .686, .286, width - .058, .33, .16, WALNUT)
    s.box(center, .843, .302, width - .045, .045, .181, INK)
    count = int((width - .092) / .359)
    pitch = (width - .092) / count
    for i in range(count):
        x = center + (i + .5 - count / 2) * pitch
        _sleeve(s, x, min(.343, pitch - .019), i + (3 if side > 0 else 0))
    s.box(center, .894, .362, width - .058, .06, .056, HONEY)
    for i in range(1, count, 3):
        x = center + (i - count / 2) * pitch
        s.box(x, .681, .369, .027, .268, .019, "#62302b")


def decorate(s, w: float) -> None:
    """Dress the shared storefront without entering the central doorway."""
    _marquee(s, w)
    width = w / 2 - 1.28
    for side in (-1, 1):
        _window(s, side * (1.02 + width / 2), width, side)
