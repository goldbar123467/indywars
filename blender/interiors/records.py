"""Ripple Records. All dimensions are metres in Three's Y-up room space."""

from math import cos, pi, sin

from room import box, cyl, shell, text


INK = "#131422"
GROOVE = "#36394b"
PETROL = "#105359"
TEAL = "#168885"
MINT = "#83e7cc"
ORANGE = "#ff662d"
GOLD = "#ffb633"
PAPER = "#ffefcc"
OAK = "#d0864d"
WALNUT = "#80432e"
STEEL = "+#c5d2cb"
TUBE = "!#ffe8b9"
NEON = "!#61ffce"
EMBER = "!#ff6d31"

# Three inks per sleeve. The same screen-print motifs reappear on the gig posters.
PRINTS = (
    (PETROL, GOLD, MINT), (ORANGE, INK, PAPER), (PAPER, TEAL, ORANGE),
    ("#5244ad", "#ffa7bc", GOLD), (INK, MINT, TEAL), (GOLD, ORANGE, INK),
    ("#c73558", PAPER, "#5244ad"), (MINT, INK, "#ff729e"),
)


def sleeve(x: float, y: float, z: float, number: int, side: int = 0,
           size: float = .315) -> None:
    """Project original sleeve artwork onto the aisle-facing side of a jacket."""
    paper, ink, accent = PRINTS[(number * 3 + number // 5) % len(PRINTS)]

    def point(u, v, depth):
        dx, dz = (side * depth, -side * u) if side else (u, depth)
        return x + dx * size, y + v * size, z + dz * size

    def stamp(u, v, w, h, color, layer=1):
        box(*point(u, v, .014 * layer), w * size, h * size, .013 * size,
            color, side * pi / 2)

    def dot(u, v, radius, color, layer=1):
        cyl(*point(u, v, .014 * layer), radius * size, .013 * size,
            color, "x" if side else "z", 16)

    stamp(0, 0, 1, 1, paper, 0)
    motif = number % 5
    if motif == 0:
        dot(.1, .03, .325, ink)
        for row in range(3):
            stamp(-.14, -.12 - row * .095, .72 - row * .09, .049, accent, 2)
    elif motif == 1:
        for bar in range(5):
            stamp((bar - 2) * .148, -.18 + bar * .068, .106, .40,
                  ink if bar % 2 else accent)
    elif motif == 2:
        dot(-.14, -.12, .265, ink)
        dot(.145, .08, .232, accent, 2)
        dot(.145, .08, .089, paper, 3)
    elif motif == 3:
        for col in (-.20, .20):
            for row in (-.24, .13):
                stamp(col, row, .35, .33, ink if col * row > 0 else accent)
    else:
        stamp(-.11, -.032, .48, .65, ink)
        stamp(.15, -.065, .152, .761, accent, 2)
        stamp(.12, -.19, .60, .082, paper, 3)
    stamp(-.163, .415, .526, .044, ink)
    stamp(.35, .415, .14, .044, accent)


def bin_unit(x: float, z: float, label: str, number: int) -> None:
    """Open oak bins, separated stacks of LPs and a shelf of spine-out records."""
    box(x, .121, z, 1.51, .138, .83, WALNUT)
    for end in (-1, 1):
        box(x + end * .736, .503, z, .068, 1.006, .94, OAK)
        box(x + end * .772, .842, z, .009, .127, .94, TEAL)
    box(x, .644, z, 1.44, .12, .92, OAK)
    box(x, .82, z - .443, 1.44, .39, .054, WALNUT)
    box(x, .827, z + .446, 1.44, .305, .048, PETROL)
    box(x, .985, z + .442, 1.45, .025, .066, OAK)
    text(label, x, .837, z + .478, .115, PAPER, max_width=1.24)
    for col in range(37):
        spine = PRINTS[(col + number) % len(PRINTS)][(col // 5) % 3]
        box(x + (col - 18) * .037, .353, z + .218, .034, .324, .324, spine)
    for slot in range(4):
        sx = x + (slot - 1.5) * .351
        if slot:
            box(sx - .1755, .91, z, .022, .419, .84, OAK)
        for row in range(2):
            index = number + slot + row * 7
            front = z + .385 - row * .399
            base = .869 + row * .128
            box(sx, (.70 + base) / 2, front - .181, .335, base - .70, .38, WALNUT)
            sleeve(sx, base + .158, front, index)
            for lp in range(8):
                top = .306 + .009 * ((lp + slot) % 3)
                color = PRINTS[(index + lp) % len(PRINTS)][lp % 3]
                box(sx, base + top / 2, front - .026 - lp * .043,
                    .318, top, .040, color)
            box(sx, base + .27, front - .368, .322, .134, .014, INK)
            box(sx, base + .354, front - .368, .146, .044, .014, GOLD)


def gallery(side: int) -> None:
    """Three runs of wall-mounted record ledges with coloured genre headers."""
    labels = ("JAZZ", "SOUL", "BLUES") if side < 0 else ("PUNK", "HOUSE", "INDIE")
    for bay, label in enumerate(labels):
        z = -2.015 - 2.085 * bay
        box(side * 5.93, 1.61, z, .104, 3.16, 2.015, PETROL)
        box(side * 5.755, .392, z, .49, .76, 2.03, WALNUT)
        for drawer in (-.5, .5):
            box(side * 5.495, .428, z + drawer, .046, .61, .959, OAK)
            box(side * 5.458, .655, z + drawer, .055, .034, .214, STEEL)
        for row in range(4):
            level = .795 + row * .461
            box(side * 5.744, level, z, .35, .047, 2.04, OAK)
            box(side * 5.578, level + .032, z, .03, .064, 2.025, WALNUT)
            for col in range(5):
                index = bay * 31 + row * 7 + col * 3 + side
                sleeve(side * 5.71, level + .183, z + .384 * (col - 2), index, -side)
                box(side * 5.796, level + .183, z + .384 * (col - 2),
                    .156, .311, .312, INK)
        box(side * 5.74, 2.711, z, .36, .074, 2.04, OAK)
        box(side * 5.595, 2.659, z, .047, .031, 1.96, TUBE)
        box(side * 5.806, 2.985, z, .158, .385, 2.04, INK)
        text(label, side * 5.715, 2.985, z, .211, NEON, -side * pi / 2, 1.74)


def back_wall() -> None:
    box(0, 2.075, -9.94, 11.98, 4.15, .12, PETROL)
    for bar in range(73):
        x = (bar - 36) * .081
        box(x, 2.08, -9.84, .055, 4.16, .083, WALNUT)
        # A graphic waveform set into acoustic battens below the wordmark.
        height = .077 + .63 * abs(sin(bar * .58) * cos(bar * .179))
        box(x, 1.66, -9.783, .037, height, .026, EMBER if bar % 5 else GOLD)
    box(0, 2.96, -9.725, 5.975, 1.624, .177, INK)
    for y in (2.185, 3.738):
        box(0, y, -9.625, 5.95, .029, .036, NEON)
    text("RIPPLE", 0, 3.205, -9.59, .691, TUBE, max_width=3.143)
    text("R E C O R D S", 0, 2.574, -9.59, .216, EMBER, max_width=2.915)
    for side in (-1, 1):
        x = side * 2.277
        for layer, (radius, color) in enumerate([
            (.619, NEON), (.591, INK), (.526, GROOVE), (.502, INK),
            (.433, GROOVE), (.416, INK), (.214, ORANGE), (.04, PAPER)
        ]):
            cyl(x, 2.96, -9.628 + layer * .015, radius, .015, color, "z", 48)
        # Oversized gig posters mounted above the two listening stations.
        poster_x = side * 4.332
        box(poster_x, 2.705, -9.831, 2.059, 2.418, .105, INK)
        box(poster_x, 2.705, -9.765, 1.973, 2.332, .032, PAPER)
        sleeve(poster_x, 2.893, -9.725, 0 if side < 0 else 17, size=1.849)
        text("CANAL ECHO" if side < 0 else "NIGHT BUS", poster_x, 1.777,
             -9.71, .161, INK, max_width=1.758)


def checkout() -> None:
    box(0, .071, -8.08, 3.33, .141, .732, INK)
    box(0, .562, -8.08, 3.578, .848, .826, TEAL)
    for i in range(34):
        box((i - 16.5) * .105, .538, -7.65, .071, .775, .045, PETROL)
    box(0, .941, -7.63, 3.564, .028, .03, NEON)
    box(0, 1.018, -8.08, 3.721, .092, .967, OAK)
    box(0, .55, -7.591, 2.16, .406, .096, INK)
    text("BUY   SELL   TRADE", 0, .55, -7.536, .148, PAPER, max_width=1.957)
    # Register, customer display and card terminal.
    box(.626, 1.116, -8.115, .535, .102, .372, INK)
    box(.626, 1.263, -8.109, .075, .223, .073, STEEL)
    box(.626, 1.42, -8.089, .501, .301, .064, INK)
    box(.626, 1.42, -8.049, .405, .095, .024, PETROL)
    text("RIPPLE", .626, 1.42, -8.031, .064, NEON, max_width=.353)
    box(.234, 1.099, -7.775, .131, .069, .21, GROOVE)
    box(.234, 1.138, -7.803, .109, .011, .087, NEON)
    box(-1.029, 1.16, -8.056, .755, .191, .512, WALNUT)
    for i in range(2):
        sleeve(-1.029 + (i - .5) * .353, 1.411, -7.902, 8 + i)
    text("STAFF PICKS", -1.029, 1.156, -7.791, .07, PAPER, max_width=.666)


def listening_station(side: int) -> None:
    x, z = side * 4.195, -9.154
    box(x, .498, z, 2.236, .997, .85, WALNUT)
    box(x, 1.005, z, 2.36, .093, .941, OAK)
    box(x, .726, z + .436, 2.146, .278, .052, INK)
    text("LISTEN   0" + ("1" if side < 0 else "2"), x, .726, z + .47,
         .115, NEON, max_width=1.622)
    for foot in (-.802, .802):
        box(x + foot, .301, z + .443, .181, .383, .051, OAK)
    # Deck with a stepped platter, contrasting label, cue arm and slider.
    box(x, 1.111, z, .713, .119, .569, GROOVE)
    for y, radius, color in [(1.18, .233, STEEL), (1.198, .219, INK), (1.209, .07, ORANGE)]:
        cyl(x - .062, y, z, radius, .018, color, n=32)
    cyl(x - .062, 1.224, z, .009, .03, STEEL)
    cyl(x + .236, 1.224, z - .162, .053, .106, INK)
    box(x + .155, 1.279, z - .03, .019, .018, .32, STEEL, yaw=-.536)
    box(x + .074, 1.254, z + .11, .039, .045, .051, PAPER)
    box(x + .296, 1.177, z + .103, .014, .013, .228, INK)
    box(x + .296, 1.19, z + .13, .051, .018, .029, STEEL)
    # Paired monitors with separate bass drivers and tweeters.
    for offset in (-.822, .822):
        sx = x + offset
        box(sx, 1.391, z - .079, .461, .68, .464, INK)
        for y, radius in [(1.271, .157), (1.564, .071)]:
            cyl(sx, y, z + .166, radius, .04, GOLD, "z", 24)
            cyl(sx, y, z + .19, radius * .866, .024, GROOVE, "z", 24)
            cyl(sx, y, z + .212, radius * .42, .035, INK, "z", 16)
    # Suspended headphones on a hook at the front edge.
    box(x, .96, z + .512, .059, .045, .211, STEEL)
    for k in range(13):
        a = pi * k / 12
        box(x + .126 * cos(a), .872 + .126 * sin(a), z + .568,
            .024, .038, .041, INK, tilt=a)
    for ear in (-1, 1):
        cyl(x + ear * .122, .825, z + .568, .068, .048, ORANGE, "x")
        cyl(x + ear * .083, .825, z + .568, .073, .037, INK, "x")


def finishings() -> None:
    # Staggered maple boards and a woven record rug in the middle of the aisle.
    shades = ("#c78551", "#cf9157", "#d69a5e", "#da9d63", "#ce8e56")
    for row in range(48):
        shift = (row % 3) * 2 / 3
        for board in range(-1 if shift else 0, 5):
            start = max(-10, -10 + board * 2 + shift)
            stop = min(0, -8 + board * 2 + shift)
            shade = shades[(row * 3 + board * 2 + row // 5) % len(shades)]
            box(-5.875 + row * .25, .001, (start + stop) / 2,
                .245, .006, stop - start - .005, shade)
    for layer, (radius, color) in enumerate([
        (1.527, PETROL), (1.451, MINT), (1.394, PETROL), (1.272, TEAL),
        (1.234, PETROL), (1.062, TEAL), (1.022, PETROL), (.873, TEAL),
        (.84, PETROL), (.535, ORANGE), (.41, GOLD), (.09, INK)
    ]):
        cyl(0, .006 + layer * .0015, -4.219, radius, .003, color, n=56)
    for side in (-1, 1):
        # Pendant drums, with an offset diffuser and a metal lip.
        for z in (-2.99, -5.55, -8.16):
            x = side * (2.548 if z > -7 else 4.172)
            cyl(x, 3.835, z, .018, .73, INK, n=8)
            cyl(x, 3.481, z, .102, .084, STEEL)
            cyl(x, 3.355, z, .374, .221, ORANGE, n=24)
            cyl(x, 3.24, z, .38, .037, WALNUT, n=24)
            cyl(x, 3.217, z, .347, .016, TUBE, n=24)
        box(side * 1.336, 4.091, -4.85, .113, .11, 8.92, INK)
        box(side * 1.336, 4.028, -4.85, .068, .02, 8.84, TUBE)
        for k in range(16):
            box(side * 3.58, 4.121, -.55 - .584 * k, 4.18, .152, .167, WALNUT)
        # Low two-seat vinyl benches under the front windows.
        x = side * 3.607
        box(x, .252, -.556, 2.047, .142, .683, WALNUT)
        box(x, .611, -.192, 2.073, .69, .164, PETROL)
        for i in (-1, 1):
            box(x + i * .516, .422, -.605, 1.003, .208, .642, ORANGE)
            box(x + i * .516, .738, -.324, 1.003, .407, .115, ORANGE)
            for foot in (-.79, .79):
                cyl(x + foot, .097, -.556 + i * .241, .035, .192, STEEL, n=8)


def build() -> dict:
    shell(WALNUT, TEAL, GROOVE, INK)
    finishings()
    back_wall()
    checkout()
    obstacles = [
        [-1.861, -8.564, 1.861, -7.536],
        [-6, -10, 6, -9.59],
    ]
    for side in (-1, 1):
        gallery(side)
        listening_station(side)
        for left, back, right, front in [
            (5.43, -7.206, 6, -.995),
            (3.015, -9.625, 5.375, -8.536),
            (2.57, -.926, 4.644, -.11),
        ]:
            a, b = sorted((left * side, right * side))
            obstacles.append([a, back, b, front])
        labels = ("NEW IN", "LOCAL WAX") if side < 0 else ("USED VINYL", "RARE CUTS")
        x = side * 2.548
        for index, z in enumerate((-2.99, -5.55)):
            bin_unit(x, z, labels[index], 16 + index * 11 + side * 6)
            obstacles.append([x - .777, z - .47, x + .777, z + .478])
    return dict(clerk=[0, -9.075, pi], till=[0, -6.875],
                guests=[[-2.53, -1.797, 0], [4.17, -7.79, 0]],
                obstacles=obstacles)
