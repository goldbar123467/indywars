"""Circle Market, Meridian Street. All coordinates are local Three metres."""

from math import pi
from random import Random

from room import box, cyl, shell, text


PINE, JADE, MINT = "#083e37", "#147354", "#b6e7c0"
MILK, MAIZE, ORANGE = "#fff3d1", "#ffd246", "#ff6b23"
WOOD, BARK, INK = "#cb874d", "#894924", "#142632"
TOMATO, LIME, PLUM, SKY = "#da3830", "#a5cd36", "#80355b", "#2595bd"
CHROME, ICE, SUN = "+#adbdba", "!#c5faff", "!#ffdf97"


def _citrus(x: float, y: float, z: float, r: float) -> None:
    """The shop mark is a sliced orange with a mint leaf."""
    for i, (scale, color) in enumerate(((1, ORANGE), (.88, MILK), (.79, MAIZE))):
        cyl(x, y, z + .012*i, r*scale, .015, color, axis="z", n=32)
    for i in range(4):
        box(x, y, z + .039, 1.63*r, .06*r, .012, MILK, tilt=i*pi/4)
    box(x + .53*r, y + .97*r, z + .052, .72*r, .25*r, .04, MINT, tilt=.44)


def _checkout() -> None:
    # Backlit fascia, hand-painted citrus ads and a ribbed oak backdrop.
    box(0, 1.32, -9.94, 11.98, 2.64, .1, BARK)
    for i in range(45):
        box((i-22)*.16, 1.28, -9.864, .129, 2.56, .06, WOOD)
    box(0, 3.21, -9.82, 11.98, 1.42, .32, PINE)
    box(0, 2.52, -9.64, 11.98, .065, .05, SUN)
    box(0, 3.87, -9.64, 11.98, .055, .05, ORANGE)
    _citrus(-3.17, 3.19, -9.61, .46)
    text("CIRCLE MARKET", .61, 3.24, -9.59, .61, SUN, max_width=6.05)
    text("MERIDIAN ST.", .57, 2.75, -9.59, .14, MINT)
    for side, title, cost, color in ((-1, "CITRUS", "3 FOR $2", JADE),
                                     (1, "FRESH OJ", "$3.50", TOMATO)):
        x = side*4.62
        box(x, 1.43, -9.85, 1.53, 1.97, .12, MILK)
        box(x, 1.43, -9.773, 1.44, 1.88, .04, color)
        text(title, x, 2.105, -9.73, .23, MILK, max_width=1.25)
        _citrus(x, 1.44, -9.73, .415)
        text(cost, x, .79, -9.73, .216, MAIZE, max_width=1.2)

    # The customer faces the scale and payment screen. Bags sit to the right.
    box(0, .46, -8.05, 3.98, .92, .86, PINE)
    box(0, .95, -8.05, 4.15, .10, 1, MILK)
    box(0, .85, -7.599, 3.98, .04, .05, MAIZE)
    box(0, .10, -7.599, 3.98, .045, .05, WOOD)
    text("CHECKOUT", 0, .49, -7.59, .25, MILK)
    box(-.36, 1.012, -8.04, .57, .024, .49, INK)
    box(-.36, 1.028, -8.04, .38, .016, .22, CHROME)
    box(-.36, 1.04, -8.04, .32, .01, .016, "!#ff3224")
    box(.44, 1.03, -8.04, .46, .06, .26, INK)
    cyl(.44, 1.15, -8.04, .043, .2, CHROME)
    box(.44, 1.34, -8.04, .53, .317, .075, INK)
    box(.44, 1.34, -7.999, .474, .246, .016, JADE)
    text("$ 8.50", .44, 1.34, -7.978, .094, SUN)
    for x in (1.2, 1.58):
        box(x, 1.19, -8, .32, .38, .20, "#dbaa71")
        _citrus(x, 1.19, -7.89, .083)
        for dx in (-.067, .067):
            box(x+dx, 1.422, -7.92, .018, .09, .016, BARK)
        box(x, 1.47, -7.92, .15, .017, .016, BARK)
    box(-1.4, 1.041, -7.9, .78, .082, .35, BARK)
    for i in range(8):
        box(-1.71+.088*i, 1.14, -7.9, .075, .12, .246, (TOMATO, MAIZE, PLUM)[i%3])
    for x in (-1.48, 0, 1.48):
        cyl(x, 3.91, -7.93, .013, .58, INK, n=8)
        cyl(x, 3.65, -7.93, .109, .19, PINE)
        cyl(x, 3.51, -7.93, .27, .16, ORANGE, n=24)
        cyl(x, 3.42, -7.93, .225, .03, SUN, n=24)


def _drinks() -> None:
    # Open refrigerated cases, six facings per shelf. Upper rows have long necks.
    box(5.64, 1.3, -5.05, .7, 2.6, 7.1, INK)
    box(5.46, 2.51, -5.05, .97, .51, 7.1, PINE)
    box(5.46, .148, -5.05, .97, .296, 7.1, JADE)
    for i in range(6):
        z = -8.55 + i*1.4
        box(5.18, 1.28, z, .34, 2.04, .075, INK)
        box(4.998, 1.28, z, .024, 1.96, .026, ICE)
    colors = (SKY, TOMATO, LIME, ORANGE, PLUM, JADE, MAIZE)
    for i, category in enumerate(("WATER", "SODA", "JUICE", "TEA", "MILK")):
        z = -7.85 + i*1.4
        text(category, 4.963, 2.515, z, .186, ICE, -pi/2, max_width=1.18)
        for j in range(5):
            y = .31 + j*.388
            box(5.15, y, z, .33, .049, 1.34, CHROME)
            box(4.979, y, z, .015, .043, 1.3, MILK)
            for k in range(6):
                v = z + (k-2.5)*.205
                color = colors[(i+j+k//3) % len(colors)]
                cyl(5.14, y+.148, v, .085, .25, color, n=8)
                cyl(5.14, y+.174, v, .087, .084, MILK, n=8)
                if j >= 2:
                    cyl(5.14, y+.301, v, .046, .06, color, n=8)
                    cyl(5.14, y+.34, v, .048, .023, MAIZE, n=8)
                else:
                    cyl(5.14, y+.279, v, .079, .014, CHROME, n=8)


def _bakery() -> None:
    box(-5.78, 1.3, -5.05, .4, 2.6, 7.1, BARK)
    box(-5.45, .308, -5.05, 1, .616, 7.1, WOOD)
    box(-5.46, 2.55, -5.05, 1, .53, 7.1, TOMATO)
    text("SUGAR CREAM PIES   /   BAKED HERE", -4.949, 2.55, -5.05,
         .239, MILK, pi/2, max_width=6.79)
    for i in range(29):
        z = -8.41+i*.24
        box(-5.25, 2.21, z, 1.32, .085, .241, MILK if i%2 else TOMATO,
            tilt=-.16)
        box(-4.60, 2.043, z, .052, .156, .241, MILK if i%2 else TOMATO)
    for i in range(4):
        box(-5.35, 1.39, -8.55+i*2.333, .6, 1.55, .068, WOOD)
    for j in range(3):
        y = .622+j*.459
        box(-5.28, y, -5.05, .67, .062, 7.1, WOOD)
        box(-4.938, y, -5.05, .021, .042, 7.1, MAIZE)
        for i in range(15):
            z = -8.27 + i*.46
            if (i+j*2) % 13 == 0:
                continue
            cyl(-5.255, y+.086, z, .2, .11, CHROME, n=12)
            cyl(-5.255, y+.157, z, .207, .06, WOOD, n=12)
            cyl(-5.255, y+.19, z, .174, .027, (MILK, MAIZE, TOMATO)[j], n=12)
            for k in (-1, 0, 1):
                box(-5.255+.084*k, y+.21, z, .023, .017, .347-abs(k)*.05, "#e3a04c")
            if i%3 == 1:
                box(-4.916, y, z, .026, .106, .27, PINE)
                text("$6.25", -4.897, y, z, .062, MILK, pi/2)


def _produce() -> None:
    rng = Random(317)
    x = -2.33
    box(x, .363, -4.18, 1.39, .726, 3.51, BARK)
    for j in range(5):
        box(x, .126+j*.132, -4.18, 1.43, .104, 3.58, WOOD)
    for i, (name, color, tag) in enumerate((("PEARS", LIME, "$1.19"),
                                            ("APPLES", TOMATO, "$1.49"),
                                            ("PLUMS", PLUM, "$1.99"),
                                            ("ORANGES", ORANGE, "$0.89"))):
        z = -5.53 + i*.9
        box(x, .77, z, 1.46, .12, .879, PINE)
        for side in (-1, 1):
            box(x+side*.701, .891, z, .045, .18, .885, WOOD)
            box(x, .891, z+side*.41, 1.378, .18, .045, WOOD)
        for level in (0, 1):
            for row in range(4-level):
                for col in range(7-level):
                    if level and rng.random() < .24:
                        continue
                    u = x + (col-3+.5*level)*.184 + rng.uniform(-.014, .014)
                    v = z + (row-1.5+.5*level)*.18 + rng.uniform(-.014, .014)
                    y = .889 + .123*level + rng.uniform(-.006, .006)
                    cyl(u, y, v, .09, .119, color, n=7)
                    cyl(u, y+.066, v, .064, .047, color, n=7)
                    if rng.random() < .42:
                        box(u+.023, y+.102, v, .081, .025, .042, JADE, tilt=.39)
        box(-1.588, .838, z, .048, .267, .59, PINE)
        text(name, -1.556, .895, z, .073, MILK, pi/2, max_width=.525)
        text(tag, -1.556, .772, z, .093, MAIZE, pi/2)
    box(x, .439, -2.368, 1.22, .453, .056, PINE)
    text("LOCAL", x, .443, -2.327, .211, MILK)


def _snacks() -> None:
    x = 2.33
    box(x, .816, -4.18, .165, 1.632, 3.58, PINE)
    box(x, .092, -4.18, 1.24, .184, 3.58, PINE)
    colors = (ORANGE, JADE, MAIZE, PLUM, TOMATO, SKY, LIME)
    for j in range(4):
        y = .187+j*.367
        box(x, y, -4.18, 1.32, .05, 3.58, WOOD)
        for side in (-1, 1):
            for i in range(15):
                if (j*10+i+side)%22 == 0:
                    continue
                z = -5.79+i*.229
                u = x+side*.474
                color = colors[(j*2+i//3) % len(colors)]
                h = .274+.019*((j+i//3)%3)
                box(u, y+.025+h/2, z, .274, h, .208, color)
                box(u+side*.14, y+.217, z, .013, .061, .154, MILK, pitch=-.17)
                box(u+side*.14, y+.092, z, .013, .027, .112, PINE)
                if i%3 == 1:
                    box(x+side*.667, y, z, .017, .061, .17, MILK)
    for z in (-5.952, -2.408):
        box(x, .842, z, 1.36, 1.684, .066, PINE)
    box(x, .91, -2.365, 1.217, 1.313, .036, TOMATO)
    text("PIT CHIPS", x, 1.363, -2.333, .171, MILK, max_width=1.08)
    for i in range(3):
        cyl(x+.209*(i-1), .927+.065*(i%2), -2.297+.043*i, .195,
            .034, (MAIZE, ORANGE, MAIZE)[i], axis="z", n=12)
    text("2 FOR $3", x, .483, -2.333, .165, MAIZE, max_width=1.075)


def build() -> dict:
    shell("#e3dfc7", "#eae8ce", "#cbd5c6", PINE)
    for i in range(-7, 8):
        box(i*.8, .002, -5, .011, .004, 9.98, "#bdb9a5")
    for i in range(12):
        box(0, .002, -.6-.8*i, 11.98, .004, .011, "#bdb9a5")
    for side in (-1, 1):
        box(1.364*side, .006, -4.59, .06, .004, 5.99, JADE)
        box(1.446*side, .006, -4.59, .032, .004, 5.99, ORANGE)
    box(0, .014, -.91, 3.08, .025, 1.37, PINE)
    for i in range(9):
        box(0, .029, -1.464+i*.138, 2.92, .006, .024, JADE)
    for x in (-3.93, -.93, .93, 3.93):
        for z in (-2.76, -6.69):
            box(x, 4.054, z, .178, .25, 3.55, PINE)
            box(x, 3.923, z, .132, .023, 3.5, SUN)
    for side, label, tint in ((-1, "FRESH", JADE), (1, "SNACKS", TOMATO)):
        x = side*2.47
        for dx in (-.7, .7):
            cyl(x+dx, 3.749, -3.53, .011, .902, INK, n=8)
        box(x, 3.014, -3.53, 1.96, .58, .11, tint)
        box(x, 2.729, -3.53, 1.96, .043, .13, MAIZE)
        text(label, x, 3.02, -3.46, .259, MILK, max_width=1.715)
    _checkout()
    _drinks()
    _bakery()
    _produce()
    _snacks()
    return dict(
        clerk=[0, -9.01, pi],
        till=[0, -6.93],
        guests=[[-4.04, -4.81, pi/2], [4.08, -6.31, -pi/2]],
        obstacles=[
            [-2.075, -8.55, 2.075, -7.55],
            [-6, -8.6, -4.89, -1.5],
            [4.96, -8.6, 6, -1.5],
            [-3.06, -5.97, -1.55, -2.34],
            [1.65, -5.985, 3.01, -2.19],
            [-6, -10, 6, -9.67],
        ],
    )
