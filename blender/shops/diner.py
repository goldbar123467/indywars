"""Pork Authority. Porcelain enamel, racing checks and a short-order lunch counter."""

RED, CREAM, INK = "#c32432", "#ffe8bc", "#122a33"
MINT, CHROME = "#53d0c0", "#adc3c2"
TUBE, BULB = "!60fff0", "!ffcc72"
PALETTE = (RED, CREAM, INK, "#613735", MINT)


def _panel(s, x, y, z, width, height, color) -> None:
    left, right = x - width / 2, x + width / 2
    low, high = y - height / 2, y + height / 2
    s.face([(left, low, z), (right, low, z), (right, high, z), (left, high, z)], color)


def _marquee(s, w: float) -> None:
    for y in (3.16, 4.20):
        s.box(0, y, .343, w - .29, .075, .06, INK)
        _panel(s, 0, y, .381, w - .32, .032, TUBE)

    width = min(9.1, w - 2.86)
    height = min(.71, width / 9.4)
    for x, y, z, color in ((.036, 3.637, .351, INK), (0, 3.69, .379, "!ffe7a5")):
        s.text("PORK AUTHORITY", x, y, z, width, height, color, slant=.12)

    # Stamped enamel medallions with speed lines on the long Meridian fascia.
    badge = w / 2 - .76
    for side in (-1, 1):
        if badge > width / 2 + .79:
            for dy in (-.15, 0, .15):
                s.line(side * (width / 2 + .22 + abs(dy)), 3.68 + dy,
                       side * badge, 3.68 + dy, .326, .056, CREAM)
        s.disc(side * badge, 3.68, .338, .47, .47, CREAM, 24)
        s.disc(side * badge, 3.68, .348, .426, .426, INK, 24)

    # Pig with turned-out ears and an oval snout.
    x = -badge
    for sign in (-1, 1):
        u = x + sign * .19
        s.face([(u - .115, 3.77, .357), (u + .115, 3.77, .357),
                (u + sign * .044, 3.98, .357)], "#ef7369")
        s.disc(u + sign * .022, 3.84, .363, .05, .066, RED, 8)
    s.disc(x, 3.664, .371, .301, .249, "#ff9c87", 18)
    s.disc(x, 3.583, .381, .174, .106, CREAM, 14)
    for sign in (-1, 1):
        s.disc(x + sign * .132, 3.74, .382, .03, .04, INK, 8)
        s.disc(x + sign * .069, 3.583, .391, .028, .049, RED, 8)

    # Steaming coffee cup opposite the pig.
    x = badge
    s.disc(x + .189, 3.612, .357, .103, .095, CREAM, 12)
    s.disc(x + .189, 3.612, .365, .06, .05, INK, 10)
    s.face([(x - .14, 3.478, .374), (x + .105, 3.478, .374),
            (x + .181, 3.724, .374), (x - .221, 3.724, .374)], CREAM)
    _panel(s, x, 3.443, .383, .48, .034, MINT)
    for dx in (-.12, -.015, .09):
        s.line(x + dx, 3.772, x + dx + .054, 3.918, .374, .032, TUBE)


def _awning(s, w: float) -> None:
    span = w - .28
    stripes = 2 * round(span / .68) + 1
    step = span / stripes
    # Cap both ends of the wedge and close the underside above the entrance.
    a, b = -span / 2, span / 2
    s.face([(a, 2.82, .356), (b, 2.82, .356),
            (b, 2.82, .54), (a, 2.82, .54)], "#76222b")
    s.face([(a, 2.82, .356), (a, 2.82, .54), (a, 3.067, .356)], RED)
    s.face([(b, 2.82, .54), (b, 2.82, .356), (b, 3.067, .356)], RED)
    for i in range(stripes):
        a = i * step - span / 2
        b = a + step
        color = CREAM if i % 2 else "#eb3939"
        s.face([(a, 2.82, .54), (b, 2.82, .54),
                (b, 3.067, .356), (a, 3.067, .356)], color)
        s.face([(a, 2.681, .54), (a + .24 * step, 2.62, .54),
                (b - .24 * step, 2.62, .54), (b, 2.681, .54),
                (b, 2.82, .54), (a, 2.82, .54)], color)
    _panel(s, 0, 2.81, .547, span, .024, INK)


def _special(s, x: float, span: float, pie: bool) -> None:
    """Illustrated specials boards sit behind the counter under a picture light."""
    width = min(span - .18, 1.98)
    s.box(x, 1.887, .229, width, 1.25, .044, MINT)
    _panel(s, x, 1.887, .256, width - .074, 1.17, INK)
    s.box(x, 2.51, .273, width * .72, .044, .047, BULB)
    s.text("SUGAR CREAM PIE" if pie else "TENDERLOIN", x, 2.248, .266,
           width - .18, .197, CREAM)
    s.disc(x, 1.483, .268, .651, .065, MINT, 16)
    if pie:
        s.face([(x - .514, 1.51, .277), (x + .497, 1.51, .277),
                (x + .536, 1.839, .277), (x - .514, 1.72, .277)], "#e18c35")
        s.face([(x - .514, 1.566, .286), (x + .426, 1.566, .286),
                (x + .472, 1.8, .286), (x - .514, 1.72, .286)], "#ffd365")
        s.face([(x - .514, 1.719, .295), (x + .525, 1.819, .295),
                (x + .38, 1.94, .295)], CREAM)
        for i in range(4):
            s.disc(x + .414 + i * .042, 1.94 - .04 * i, .3 + i * .005, .067, .049, "#e18c35", 8)
        s.disc(x + .062, 1.904, .312, .143, .073, "#fff8d2", 10)
        s.disc(x + .113, 1.989, .322, .064, .065, RED, 10)
    else:
        # The cutlet sticking out past the bun is the local specialty.
        s.disc(x, 1.594, .277, .369, .102, "#df8839", 14)
        s.disc(x, 1.694, .286, .612, .11, "#f7a230", 16)
        s.disc(x, 1.786, .295, .445, .055, "#95cd53", 12)
        _panel(s, x, 1.829, .302, .739, .062, "#ff473b")
        s.disc(x, 1.913, .312, .369, .148, "#ffbd54", 16)
        for dx in (-.214, -.08, .062, .166):
            s.disc(x + dx, 2.008 - abs(dx) * .19, .322, .027, .013, CREAM, 6)


def _stool(s, x: float) -> None:
    s.box(x, .666, .347, .068, .281, .066, CHROME)
    s.box(x, .799, .362, .43, .05, .104, CHROME)
    s.box(x, .878, .367, .46, .114, .13, RED)
    _panel(s, x, .912, .439, .422, .013, "#ff8d71")


def _booth(s, x: float, width: float) -> None:
    """Pendant lamp, tufted banquette and condiments in a side booth."""
    _panel(s, x, 1.355, .222, width, .598, "#9b2727")
    ribs = round(width / .173)
    for i in range(ribs):
        dx = width * ((i + .5) / ribs - .5)
        _panel(s, x + dx, 1.35, .231, width / ribs - .017, .549, "#d24837")
    s.box(x, 1.658, .234, width, .031, .051, CREAM)
    s.line(x, 2.812, x, 2.244, .256, .018, INK)
    s.disc(x, 2.101, .273, .119, .11, BULB, 10)
    s.face([(x - .239, 2.104, .287), (x + .239, 2.104, .287),
            (x + .07, 2.269, .287), (x - .07, 2.269, .287)], "#ed5035")
    _panel(s, x, 2.11, .295, .509, .036, CREAM)
    for dx, color in ((-.06, RED), (.06, "#ffb628")):
        s.box(x + dx, 1.186, .288, .087, .176, .075, color)
        s.box(x + dx, 1.303, .288, .038, .066, .033, CREAM)
    _stool(s, x)


def decorate(s, w: float) -> None:
    _marquee(s, w)
    _awning(s, w)
    s.blade(w / 2 - .143, 2.245, .344, .718, INK, TUBE, "EAT")
    span = w / 2 - 1.28
    for side in (-1, 1):
        center = side * (1.02 + span / 2)
        _special(s, center, span, pie=side > 0)
        s.box(center, 1.05, .283, span, .102, .158, CHROME)
        _panel(s, center, 1.076, .37, span, .032, CREAM)
        if span >= 3.46:
            for end in (-1, 1):
                _booth(s, center + end * (span / 4 + .505), span / 2 - 1.08)
        else:
            _stool(s, center)

        # Lay a two-course checker pattern over the recessed kick panel.
        _panel(s, center, .279, .342, span, .31, CREAM)
        tiles = round(span / .155)
        step = span / tiles
        for i in range(tiles):
            x = center - span / 2 + step * (i + .5)
            _panel(s, x, .2015 + .155 * (i % 2), .351, step, .155, INK)
