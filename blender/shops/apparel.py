"""Gridwear. A race-day outfitter with numbered jerseys and matching high-tops."""

INK = "#15192a"
STEEL = "#394355"
CHROME = "#aab2bf"
CHALK = "#fff4d8"
FLAME = "#ff4b24"
GOLD = "#ffc637"
PALETTE = (INK, FLAME, STEEL, "#201f2b", GOLD)


def _stripe(s, x, y, z, width, height, color, lean=0.0) -> None:
    """Front-facing applique. Lean offsets the top edge relative to the bottom."""
    left, right = x - width / 2, x + width / 2
    bottom, top = y - height / 2, y + height / 2
    k = lean / 2
    s.face([(left - k, bottom, z), (right - k, bottom, z),
            (right + k, top, z), (left + k, top, z)], color)


def _marquee(s, w: float) -> None:
    half = w / 2
    s.box(0, 3.68, .342, w - .16, 1.18, .064, INK)
    s.box(0, 3.133, .385, w - .18, .045, .036, FLAME)
    s.box(0, 4.225, .385, w - .18, .026, .036, CHROME)
    label_width = min(w - 1.66, 5.8)
    s.text("GRIDWEAR", 0, 3.665, .39, label_width, .72, FLAME, slant=.21)
    s.text("GRIDWEAR", -.032, 3.71, .41, label_width, .72, "!fff2d2", slant=.21)
    # Split racing ribbons and a pair of slanted pit marks bookend the wordmark.
    for side in (-1, 1):
        start = label_width / 2 + .22
        for dx, color in ((.07, FLAME), (.27, GOLD)):
            _stripe(s, side * (start + dx), 3.68, .39, .135, .66, color, .21)
        if half - start > .95:
            lo, hi = start + .56, half - .25
            for y, height, color in ((3.49, .065, GOLD), (3.68, .22, FLAME),
                                     (3.87, .03, "!ffa338")):
                _stripe(s, side * (lo + hi) / 2 + (y - 3.68) * .35,
                        y, .39, hi - lo, height, color, height * .35)
    s.blade(half - .14, 2.60, .35, .81, INK, "!ff7829", "GW")


def _jersey(s, x, body, contrast, trim, number, jacket: bool) -> None:
    # Steel rail hook and beech hanger above the collar.
    s.line(x, 2.39, x + .033, 2.45, .278, .019, CHROME)
    s.line(x, 2.39, x, 2.31, .278, .019, CHROME)
    for side in (-1, 1):
        s.line(x, 2.32, x + side * .24, 2.19, .279, .033, "#e2b27d")
        # Projecting shoulders, angled cuffs, one tonal stripe on each sleeve.
        wrist = 1.49 if jacket else 1.94
        cuff = .406 if jacket else .435
        points = [(x + side * .17, wrist + .09, .286),
                  (x + side * (cuff - .14), wrist, .291),
                  (x + side * cuff, wrist + .068, .307),
                  (x + side * .255, 2.184, .298)]
        s.face(points if side > 0 else points[::-1], contrast)
        for dy, color in ((.044, trim), (.103, body)):
            s.line(x + side * (cuff - .15), wrist + dy, x + side * (cuff - .04),
                   wrist + dy + .054, .312, .033, color)
    s.box(x, 1.807, .3, .488, .752, .062, body)
    s.face([(x - .244, 2.182, .332), (x + .244, 2.182, .332),
            (x + .094, 2.254, .322), (x - .094, 2.254, .322)], body)
    for side in (-1, 1):
        _stripe(s, x + side * .224, 1.736, .335, .04, .602, contrast)
    _stripe(s, x, 1.456, .338, .488, .046, trim)
    s.disc(x, 2.207, .341, .11, .065, trim, 12)
    s.disc(x, 2.229, .344, .085, .039, INK, 12)
    if jacket:
        s.line(x - .24, 2.06, x + .24, 1.88, .343, .084, contrast)
        s.line(x - .24, 2.00, x + .24, 1.82, .344, .018, trim)
        _stripe(s, x, 1.792, .348, .018, .714, CHROME)
        for side in (-1, 1):
            s.line(x + .178 * side, 1.705, x + .113 * side, 1.56, .345, .023, contrast)
        s.text(number, x + .133, 2.048, .352, .138, .093, contrast, slant=.16)
    else:
        _stripe(s, x, 2.055, .34, .487, .051, trim)
        s.text(number, x, 1.829, .35, .35, .259, contrast, slant=.14)
        _stripe(s, x, 1.591, .342, .487, .025, contrast)


def _sneaker(s, x, upper, accent) -> None:
    """Single high-top on a labelled shoe carton."""
    s.box(x, .736, .281, .512, .203, .137, upper)
    s.box(x, .842, .291, .531, .05, .144, accent)
    _stripe(s, x - .134, .74, .354, .173, .098, CHALK)
    for i in range(6):
        _stripe(s, x - .202 + .023 * i, .74, .357, .008 + .004 * (i % 2), .068, INK)
    for i in range(2):
        _stripe(s, x + .109 + .05 * i, .74, .355, .033, .081, accent, .029)
    s.box(x, .904, .299, .395, .066, .114, CHALK)
    s.face([(x - .196, .934, .346), (x + .196, .934, .346),
            (x + .184, .984, .346), (x - .006, 1.058, .346),
            (x - .177, 1.058, .346)], upper)
    _stripe(s, x - .102, 1.081, .347, .164, .104, upper, .014)
    _stripe(s, x - .096, 1.131, .35, .169, .038, accent)
    _stripe(s, x - .055, .995, .351, .115, .114, accent, .085)
    for i in range(3):
        _stripe(s, x + .006 + .044 * i, 1.045 - .017 * i, .353, .018, .05, CHALK, .02)


def _poster(s, x: float, width: float, jacket: bool) -> None:
    fill, lettering = (GOLD, INK) if jacket else (FLAME, CHALK)
    _stripe(s, x, 1.68, .226, width, 2.1, fill)
    # The diagonal grid picks up the checkered flag pattern from the plinth.
    cell = width / 6
    for row in range(3):
        for col in range(row % 2, 6, 2):
            _stripe(s, x + (col - 2.5) * cell, .63 + (row + .5) * cell,
                    .23, cell, cell, INK)
    for i, word in enumerate(("LAP", "01") if jacket else ("PIT", "CREW")):
        s.text(word, x, 2.225 - .49 * i, .24, width * .87, .398, lettering, slant=.2)
    _stripe(s, x, 1.399, .24, width * .83, .031, lettering)


def _window(s, side: int, w: float) -> None:
    start, end = 1.02, w / 2 - .26
    span = end - start
    mid = side * (start + end) / 2
    jacket = side > 0
    # Keep small shops clear. A full-height campaign poster occupies the outer
    # end of wider windows, leaving a continuous rail towards the entrance.
    if span >= 3.18:
        width = min(1.23, span * .24)
        _poster(s, side * (end - width / 2 - .09), width, jacket)
        end -= width + .18
        s.box(side * end, 1.69, .3, .048, 2.31, .136, STEEL)
    rail = end - start
    center = side * (start + end) / 2
    s.box(center, 2.44, .263, rail, .042, .049, CHROME)
    s.box(center, .592, .29, rail, .083, .168, STEEL)
    s.box(center, .579, .379, rail * .97, .019, .014, "!ffa952")
    s.box(mid, 2.773, .29, span, .117, .156, INK)
    s.box(mid, 2.737, .372, span - .078, .03, .023, "!ffdd91")
    styles = (
        (FLAME, CHALK, INK, "31"), (CHALK, INK, FLAME, "17"),
        ("#1768ad", GOLD, CHALK, "08"), (INK, CHALK, GOLD, "92"),
        (GOLD, INK, FLAME, "46"), ("#1c8179", CHALK, INK, "54"),
    )
    count = max(1, int(rail / .9))
    for i in range(count):
        x = side * (start + (i + .5) * rail / count)
        body, contrast, trim, number = styles[(i + (2 if jacket else 0)) % len(styles)]
        _jersey(s, x, body, contrast, trim, number, jacket)
        _sneaker(s, x, body, trim if body == CHALK else contrast)
    cells = round(span / .126)
    cell = span / cells
    for row in range(2):
        for col in range(row, cells, 2):
            _stripe(s, side * (start + cell * (col + .5)), .23 + row * .11,
                    .315, cell, .11, CHALK)


def decorate(s, w: float) -> None:
    """Apply Gridwear signage, merchandise and display lighting in local metres."""
    _marquee(s, w)
    for side in (-1, 1):
        _window(s, side, w)
