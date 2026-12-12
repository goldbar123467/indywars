"""Original Circle City street markets. Local Blender XY, counter facing -Y."""

from itertools import pairwise
from math import cos, hypot, pi, sin, tau
from pathlib import Path
from random import Random
from runpy import run_path

from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
# No sys.path edits or cached library state in an artist's live Blender process.
Mesh = run_path(str(ROOT / "blender/lib/shapes.py"))["Mesh"]

CREAM, BUTTER, CORAL = "fff0c8", "ffbf39", "ed4931"
PINE, MINT, GRAPE = "133c36", "69d1ae", "622645"
INK, BRASS, BARK = "252236", "ca8234", "713d29"
OAK, HONEY, MAPLE = "aa6033", "dd8e45", "f5bb6b"
LEAF, LIME = "479339", "a3cf48"

# Original signwriter's brush alphabet, six units tall. Slashes lift the brush.
LETTERS = {
    "A": "00031526354340/0242",
    "B": "00063645443303/3342413000",
    "C": "4536160501103041",
    "E": "46060040/0333",
    "F": "000646/0333",
    "G": "45361605011030414323",
    "H": "0600/4640/0343",
    "I": "0646/2620/0040",
    "J": "0646/36311001",
    "L": "060040",
    "M": "0006234640",
    "N": "00064046",
    "O": "011030414536160501",
    "P": "00063645443303",
    "R": "00063645443303/2340",
    "S": "46160504133342413000",
    "T": "0646/2620",
    "U": "060110304146",
    "V": "062046",
    "W": "0610233046",
    "Y": "062346/2320",
    "2": "051636454413010040",
    "3": "063645443313/3342413000",
    "4": "160242/3630",
    "5": "4606033342413000",
    "$": "45150504133342413101/2620",
}


def sheet(m, pts, color):
    """Two-sided cloth, paper, petals and leaves."""
    m.face(pts, color)
    m.face(pts[::-1], color)


def rod(m, a, b, radius, color, n=5):
    axis = (Vector(b) - Vector(a)).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    offsets = [(u * cos(i * tau / n) + v * sin(i * tau / n)) * radius for i in range(n)]
    m.loft([[tuple(Vector(p) + d) for d in offsets] for p in (a, b)], color)


def word(m, x, y, z, text, size, color):
    """Hand-painted lettering. Use a joined stroke with a small italic slant."""
    step = size / 6
    for i, letter in enumerate(text):
        if letter == " ":
            continue
        left = x + (6 * (i - len(text) * 0.5) + 0.68) * step
        bottom = z - size * 0.5 + sin(i * 2.83) * step * 0.18
        for path in LETTERS[letter].split("/"):
            pts = [
                (left + (int(a) + 0.105 * int(b)) * step, bottom + int(b) * step)
                for a, b in zip(path[::2], path[1::2])
            ]
            normals = []
            for (u, v), (p, q) in pairwise(pts):
                d = hypot(p - u, q - v)
                normals.append(((v - q) / d, (p - u) / d))
            last = None
            for j, (u, v) in enumerate(pts):
                a, b = normals[max(0, j - 1)]
                c, d = normals[min(j, len(normals) - 1)]
                width = step * 0.596 / max(0.48, 1 + a * c + b * d)
                dx, dz = (a + c) * width, (b + d) * width
                edge = ((u + dx, y, v + dz), (u - dx, y, v - dz))
                if last:
                    m.face([last[0], last[1], edge[1], edge[0]], color)
                last = edge


def plaque(m, x, y, z, w, h, label, color=PINE, trim=BUTTER):
    m.box(x, y, z, w, 0.045, h, trim, 0.014)
    m.box(x, y - 0.025, z, w - 0.034, 0.012, h - 0.032, color)
    word(m, x, y - 0.034, z, label, min((w - min(0.12, 0.28 * w)) / len(label), h * 0.6), CREAM)


def umbrella(m, glow, y, radius, fabric, accent, cart=False):
    """Scalloped market umbrella. A convex seam and a dropped hem per gore."""
    n = 10 if cart else 12
    h = 2.16 if cart else 2.595

    def polar(i, r, z):
        a = tau * i / n - pi / 2
        return (r * cos(a), y + r * sin(a), z)

    m.lathe(0, y, [(0.63, 0.034), (h + 0.39, 0.026)], BARK, 8)
    m.lathe(0, y, [(h - 0.33, 0.049), (h - 0.24, 0.056), (h - 0.22, 0.038)], BRASS, 8)
    for i in range(n):
        tint = fabric if i % 2 == 0 else CREAM
        tip = polar(i, radius, h)
        rod(m, (0, y, h - 0.28), polar(i, radius * 0.62, h + 0.149), 0.012, BRASS, 4)
        rod(m, polar(i, radius * 0.62, h + 0.149), tip, 0.012, BARK, 4)
        if i % 2 == 0:
            x0, y0, _ = tip
            m.lathe(x0, y0, [(h - 0.127, 0.016), (h, 0.014)], BRASS, 5)
            glow.lathe(x0, y0, [(h - 0.211, 0.016), (h - 0.162, 0.045), (h - 0.112, 0.018)], "ffca63", 6)
        prev = None
        for j in range(5):
            t = i + j / 4
            fullness = sin(pi * j / 4)
            edge = h - 0.091 - 0.091 * fullness
            pts = [
                polar(t, radius * f, level)
                for f, level in (
                    (0.035, h + 0.335 * radius),
                    (0.54, h + 0.224 * radius + 0.017 * fullness),
                    (0.92, h + 0.059 * radius + 0.024 * fullness),
                    (0.957, h + 0.033 * radius + 0.018 * fullness),
                    (1, h + 0.014 * fullness),
                    (1.006, edge + 0.026),
                    (1.006, edge),
                )
            ]
            if prev:
                for k, c in enumerate((tint, tint, accent, tint, tint, accent)):
                    sheet(m, [prev[k], prev[k + 1], pts[k + 1], pts[k]], c)
            prev = pts
    peak = h + 0.335 * radius
    m.lathe(
        0,
        y,
        [(peak - 0.03, 0.085), (peak + 0.045, 0.052), (peak + 0.068, 0.072), (peak + 0.13, 0.014)],
        BRASS,
        10,
    )


def crate(m, x, y, z, w, d, h):
    """Open orchard crate, nail heads and alternating plank grain."""
    m.box(x, y, z + 0.02, w, d, 0.04, BARK)
    for s in (-1, 1):
        m.box(x + s * (w / 2 - 0.018), y, z + h / 2, 0.036, d, h, OAK)
        for i in range(2):
            m.box(
                x, y + s * (d / 2 - 0.012), z + h * (0.27 + i * 0.5), w, 0.024, 0.425 * h, [HONEY, MAPLE][i]
            )
        m.box(x + s * (w / 2 - 0.056), y, z + h * 0.44, 0.049, d + 0.014, h * 0.88, OAK)
        for f in (0.26, 0.72):
            u, v, b = x + s * (w / 2 - 0.056), y - d / 2 - 0.009, z + f * h
            m.face([(u - 0.009, v, b), (u, v, b - 0.009), (u + 0.009, v, b), (u, v, b + 0.009)], INK)


def leaf(m, a, b, width, color=LEAF):
    mid = (Vector(a) + Vector(b)) * 0.5
    normal = Vector(b) - Vector(a)
    off = Vector((-normal.y, normal.x, 0)).normalized() * width
    sheet(m, [a, tuple(mid + off), b, tuple(mid - off)], color)


def fruit(m, rng, x, y, z, kind, r, top=True):
    colors = {
        "peach": ("ff7d32", "ffab43", "f45a28"),
        "apple": ("d62928", "fa3830", "af1526"),
        "pear": ("c2d944", "9fc12b", "e0da4c"),
        "plum": ("713261", "923365", "4c255d"),
        "tomato": ("ee3020", "d63120", "ff5323"),
        "lime": ("7fb522", "b4cc2b", "75bd39"),
    }
    c = rng.choice(colors[kind])
    height = r * (1.54 if kind == "pear" else 0.88 if kind == "tomato" else 1.06)
    if kind == "pear":
        profile = [
            (z - r * 0.78, r * 0.53),
            (z - r * 0.13, r),
            (z + height * 0.51, r * 0.63),
            (z + height, r * 0.28),
        ]
    else:
        profile = [(z - r * 0.79, r * 0.64), (z, r), (z + height * 0.73, r * 0.82), (z + height, r * 0.38)]
    m.lathe(x, y, profile, c, 7 if top else 5)
    if top:
        a = rng.random() * tau
        leaf(m, (x, y, z + height), (x + cos(a) * r, y + sin(a) * r, z + height + r * 0.49), r * 0.37, LEAF)


def fruit_box(m, rng, x, y, z, kind, compact=False):
    w, d, h = (0.409, 0.55, 0.145) if compact else (0.654, 0.57, 0.182)
    crate(m, x, y, z, w, d, h)
    dx, dy = (0.114, 0.118) if compact else (0.144, 0.151)
    cols, rows = (3, 4) if compact else (4, 3)
    for layer in range(2):
        for i in range(cols - layer):
            for j in range(rows - layer):
                u = x + (i - (cols - 1 - layer) / 2) * dx + rng.uniform(-0.006, 0.006)
                v = y + (j - (rows - 1 - layer) / 2) * dy + rng.uniform(-0.007, 0.007)
                fruit(m, rng, u, v, z + h - 0.023 + layer * dx * 0.72, kind, dx * 0.51, bool(layer))
    plaque(m, x, y - d * 0.5 - 0.031, z + h * 0.53, 0.184, 0.099, "$2" if compact else "$3", PINE, CREAM)


def wheel(m, x, y):
    """Spoked brass wheels with a hardwood felloe and a solid rubber tire."""
    r = 0.34

    def ring(radius, depth):
        return [
            (x + radius * cos(tau * i / 20), y + depth, r + radius * sin(tau * i / 20)) for i in range(20)
        ]

    m.loft(
        [
            ring(a, b)
            for a, b in ((r, -0.026), (r - 0.03, -0.026), (r - 0.03, 0.026), (r, 0.026), (r, -0.026))
        ],
        INK,
        False,
    )
    m.loft(
        [
            ring(a, b)
            for a, b in ((0.312, -0.019), (0.277, -0.019), (0.277, 0.019), (0.312, 0.019), (0.312, -0.019))
        ],
        HONEY,
        False,
    )
    for i in range(6):
        u, v = cos(pi * i / 6) * 0.286, sin(pi * i / 6) * 0.286
        rod(m, (x - u, y, r - v), (x + u, y, r + v), 0.012, MAPLE, 4)
    rod(m, (x, y - 0.066, r), (x, y + 0.066, r), 0.072, BRASS, 10)
    rod(m, (x, y - 0.076, r), (x, y + 0.076, r), 0.042, CORAL, 8)


def pushcart(m, glow, rng):
    umbrella(m, glow, 0.266, 0.905, CORAL, BUTTER, True)
    m.box(-0.04, 0, 0.538, 1.3, 0.723, 0.338, PINE, 0.05)
    for i in range(12):
        m.box(-0.632 + i * 0.107, 0, 0.539, 0.102, 0.732, 0.326, ("177667", "168873", "128577")[i % 3])
    for z in (0.392, 0.687):
        m.box(-0.04, 0, z, 1.339, 0.77, 0.054, BUTTER, 0.022)
    m.box(-0.04, 0, 0.745, 1.39, 0.818, 0.068, HONEY, 0.03)
    for s in (-1, 1):
        m.box(0.52, s * 0.266, 0.2, 0.061, 0.057, 0.4, BARK)
        m.box(0.52, s * 0.266, 0.042, 0.076, 0.074, 0.084, BRASS)
        rod(m, (0.572, s * 0.281, 0.586), (0.91, s * 0.281, 0.77), 0.025, OAK, 7)
        rod(m, (0.763, s * 0.281, 0.69), (0.939, s * 0.281, 0.787), 0.036, INK, 7)
        wheel(m, -0.284, 0.437 * s)
    rod(m, (-0.284, -0.424, 0.34), (-0.284, 0.424, 0.34), 0.047, INK, 8)
    for x, kind in [(-0.48, "apple"), (-0.04, "peach"), (0.40, "pear")]:
        fruit_box(m, rng, x, -0.069, 0.779, kind, True)
    plaque(m, 0.297, -0.399, 0.536, 0.532, 0.223, "FRUIT", CORAL)
    for s in (-1, 1):
        rod(m, (s * 0.677, -0.251, 0.755), (s * 0.677, -0.251, 1.736), 0.017, OAK)
    plaque(m, 0, -0.266, 1.564, 1.372, 0.34, "PIT PEACH")
    for i in range(10):
        for s in (-1, 1):
            m.box(
                0.299 + s * 0.023 * (i % 5 + 1),
                -0.399,
                0.394 + 0.023 * (i // 5),
                0.023,
                0.014,
                0.023,
                CREAM if i % 2 else INK,
            )


def bushel(m, rng, x, y, z, kind):
    """Tapered woven basket, twin hoops, steam-bent handle and a fruit stamp."""
    m.lathe(x, y, [(z, 0.146), (z + 0.272, 0.212)], HONEY, 12)
    for i in range(12):
        a = i * tau / 12
        rod(
            m,
            (x + 0.142 * cos(a), y + 0.142 * sin(a), z + 0.019),
            (x + 0.209 * cos(a), y + 0.209 * sin(a), z + 0.262),
            0.012,
            MAPLE,
            4,
        )
    for h, r in ((0.052, 0.171), (0.21, 0.208), (0.261, 0.219)):
        m.lathe(x, y, [(z + h - 0.015, r), (z + h + 0.014, r + 0.003)], OAK if h < 0.25 else BARK, 12)
    handle = [(x + 0.202 * cos(i * pi / 8), y + 0.02, z + 0.25 + 0.31 * sin(i * pi / 8)) for i in range(9)]
    for start, end in pairwise(handle):
        rod(m, start, end, 0.013, MAPLE, 4)
    for i in range(7):
        a = i * tau / 7
        fruit(m, rng, x + 0.14 * cos(a), y + 0.14 * sin(a), z + 0.284, kind, 0.064, False)
    fruit(m, rng, x - 0.047, y - 0.028, z + 0.353, kind, 0.076)
    fruit(m, rng, x + 0.067, y + 0.04, z + 0.342, kind, 0.067)
    plaque(m, x, y - 0.216, z + 0.143, 0.221, 0.112, "PIT", CORAL, CREAM)


def bouquet(m, rng, x, y, z, tones, pot):
    """Mixed cut flowers with slanted ray petals and individually folded leaves."""
    m.lathe(x, y, [(z, 0.113), (z + 0.028, 0.136), (z + 0.322, 0.161)], pot, 10)
    m.lathe(x, y, [(z + 0.291, 0.175), (z + 0.337, 0.175)], BRASS, 10)
    m.lathe(x, y, [(z + 0.337, 0.161), (z + 0.34, 0.161)], PINE, 10)
    for i in range(9):
        a = tau * i / 9 + 0.07
        d = (0.193 if i % 2 else 0.081) if i else 0
        h = z + rng.uniform(0.647, 0.765) - d * 0.44
        u, v = x + d * cos(a), y + d * sin(a)
        rod(m, (x, y, z + 0.329), (u, v, h), 0.008, LEAF, 4)
        leaf(
            m,
            (x, y, z + 0.351),
            (x + 0.241 * cos(a), y + 0.241 * sin(a), h - 0.063),
            0.051,
            (LIME, LEAF)[i % 2],
        )
        c = tones[i % len(tones)]

        def petal(t, r, height, center=(u, v, h), twist=0.21 * i):
            theta = tau * t / 7 + twist
            return (
                center[0] + r * cos(theta),
                center[1] + r * sin(theta) * 0.61 + height * 0.78,
                center[2] + r * sin(theta) * 0.78 - height * 0.61,
            )

        for j in range(7):
            sheet(
                m,
                [
                    (u, v, h),
                    petal(j - 0.46, 0.073, 0.021),
                    petal(j, 0.094, 0.034),
                    petal(j + 0.46, 0.073, 0.021),
                ],
                c,
            )
        rod(m, (u, v, h), (u, v - 0.027, h + 0.018), 0.034, BARK if c == BUTTER else BUTTER, 6)


def jar(m, x, y, z, c, lid):
    m.lathe(x, y, [(z, 0.064), (z + 0.021, 0.075), (z + 0.145, 0.075), (z + 0.17, 0.061)], c, 8)
    m.lathe(x, y, [(z + 0.164, 0.071), (z + 0.193, 0.071)], lid, 8)
    m.lathe(x, y, [(z + 0.048, 0.076), (z + 0.115, 0.076)], CREAM, 8)
    m.face(
        [
            (x - 0.024, y - 0.079, z + 0.085),
            (x, y - 0.079, z + 0.054),
            (x + 0.024, y - 0.079, z + 0.085),
            (x, y - 0.079, z + 0.108),
        ],
        c,
    )


def jam(m, rng):
    for i, c in enumerate(("a51c32", "d95823", "602856")):
        x = (i - 1) * 0.704
        m.box(x, 0.02, 0.915, 0.673, 0.545, 0.144, OAK)
        m.box(x, 0.147, 1.09, 0.662, 0.264, 0.215, HONEY)
        for j in range(4):
            for k in range(2):
                jar(
                    m, x + (j - 1.5) * 0.162, k * 0.26 - 0.113, 0.987 + 0.211 * k, c, (CORAL, BUTTER, MINT)[i]
                )
        for j in (-1, 1):
            jar(m, x + j * 0.162, 0.147, 1.391, c, CREAM)
        plaque(m, x, -0.279, 0.916, 0.522, 0.136, ("BERRY", "PEACH", "PLUM")[i], GRAPE, CREAM)
    for s in (-1, 1):
        bushel(m, rng, s * 1.434, -0.192, 0, "apple" if s < 0 else "plum")


def vegetables(m, rng, variant):
    for i, kind in enumerate(("tomato", "carrot", "lime" if variant else "pear")):
        x = (i - 1) * 0.727
        if kind != "carrot":
            fruit_box(m, rng, x, -0.054, 0.844, kind)
            continue
        crate(m, x, -0.054, 0.844, 0.654, 0.57, 0.182)
        for a in range(5):
            for b in range(3):
                u, v = x + (a - 2) * 0.115, -0.048 + (b - 1) * 0.151
                t = rng.uniform(1.116, 1.206)
                m.lathe(
                    u,
                    v,
                    [(0.894, 0.023), (t - 0.04, 0.058), (t, 0.045)],
                    ("fb701d", "fba322", "e94c0c")[(a + b) % 3],
                    6,
                )
                for k in range(3):
                    theta = k * tau / 3 + a * 0.77
                    leaf(
                        m, (u, v, t), (u + 0.085 * cos(theta), v + 0.085 * sin(theta), t + 0.167), 0.037, LEAF
                    )
        plaque(m, x, -0.365, 0.94, 0.184, 0.099, "$4", PINE, CREAM)
    crate(m, -1.413, -0.053, 0, 0.483, 0.534, 0.293)
    bushel(m, rng, -1.413, -0.053, 0.293, "apple")
    bushel(m, rng, 1.415, -0.063, 0, "pear" if variant else "lime")


def flowers(m, rng, variant):
    palettes = [(BUTTER, "ff791b"), ("d62960", "ff90a1", CREAM), ("8268cf", "c58ae3"), (CREAM, BUTTER)]
    for i in range(4):
        bouquet(
            m,
            rng,
            (i - 1.5) * 0.556,
            (-1) ** i * 0.063,
            0.844,
            palettes[(i + variant) % 4],
            ("197d78", "3e6477")[i % 2],
        )
    for s in (-1, 1):
        bouquet(m, rng, s * 1.428, 0, 0, palettes[(s + variant) % 4], "bd5538")


def stall(m, glow, rng, style, variant):
    label, primary, accent = {
        "vegetables": ("ROOT CLUB" if variant else "GREEN FLAG", "208e66", BUTTER),
        "flowers": ("PETAL RUN" if variant else "FULL BLOOM", "df3464", "ffc068"),
        "jam": ("SLOW JAM" if variant else "BERRY LAP", "704294", "ff9268"),
    }[style]
    if variant:
        primary = {"vegetables": "008489", "flowers": "f56027", "jam": "a8335a"}[style]
    umbrella(m, glow, 0.301, 1.536, primary, accent)
    # Stone pad with fired brick edging bridges the visual gap to the terrain.
    m.box(0, 0, -0.168, 3.51, 1.972, 0.328, "bd9268", 0.145)
    m.box(0, 0, -0.031, 3.351, 1.86, 0.062, "d8b68c", 0.081)
    for i in range(11):
        m.box((i - 5) * 0.296, -0.881, 0.002, 0.286, 0.093, 0.004, ("be694b", "aa593b")[i % 2])
    for s in (-1, 1):
        for t in (-1, 1):
            rod(m, (s * 0.942, t * 0.397, 0.029), (s * 0.942, -t * 0.302, 0.804), 0.058, OAK, 4)
        m.box(s * 0.945, 0, 0.041, 0.108, 0.871, 0.082, BARK)
        m.box(s * 1.086, -0.341, 1.402, 0.057, 0.057, 1.184, OAK)
    m.box(0, 0, 0.314, 1.9, 0.084, 0.114, BARK)
    m.box(0, 0, 0.796, 2.29, 0.856, 0.096, HONEY, 0.022)
    # Striped valance, a narrow piped hem and checkered corner trim.
    m.box(0, -0.429, 0.637, 2.27, 0.026, 0.384, primary)
    for i in range(9):
        m.box(0.251 * (i - 4), -0.444, 0.633, 0.074, 0.012, 0.376, CREAM)
    for z in (0.485, 0.783):
        m.box(0, -0.454, z, 2.26, 0.013, 0.022, accent)
    plaque(m, 0, -0.385, 1.924, 2.292, 0.355, label, PINE if style == "vegetables" else GRAPE, accent)
    plaque(m, 0, -0.475, 0.631, 0.99, 0.229, ("3 FOR $5" if style == "jam" else "FRESH"), PINE, CREAM)
    if style == "jam":
        jam(m, rng)
    elif style == "flowers":
        flowers(m, rng, variant)
    else:
        vegetables(m, rng, variant)


# Mapped counter centres in Three coordinates and CCW Blender heading. The canal
# row stays between footprint 340194653 and the waterside lamp / walking strip.
SITES = {
    "meridian": [(8.29, 87.98, -1.542, "cart")],
    "canal": [
        (-617.65, -616.6, 1.598, "vegetables"),
        (-617.78, -612.6, 1.598, "jam"),
        (-617.90, -608.6, 1.598, "flowers"),
    ],
    "fountain": [
        (1536.6, 1824.8, -0.337, "flowers"),
        (1540.6, 1826.2, -0.337, "vegetables"),
        (1544.6, 1827.6, -0.337, "jam"),
    ],
}


def build(key: str, local=False) -> tuple:
    """Merge by layer. Preview the same geometry before the map transform."""
    result = Mesh(), Mesh(), Mesh()
    rng = Random(3914)
    for i, (x, z, angle, style) in enumerate(SITES[key]):
        m, glow, col = Mesh(), Mesh(), Mesh()
        if style == "cart":
            pushcart(m, glow, rng)
            col.box(-0.04, 0, 0.519, 1.34, 0.862, 1.038, "Rubber")
        else:
            stall(m, glow, rng, style, key == "fountain")
            col.box(0, 0, 0.556, 2.283, 0.844, 1.112, "Rubber")
            for s in (-1, 1):
                col.box(s * 1.415, -0.042, 0.233, 0.4, 0.402, 0.466, "Rubber")
        if local:
            x, z, angle = (i - (len(SITES[key]) - 1) / 2) * 4, 0, 0
        c, s = cos(angle), sin(angle)
        for dst, src in zip(result, (m, glow, col)):
            offset = len(dst.verts)
            dst.verts.extend((x + u * c - v * s, -z + u * s + v * c, h) for u, v, h in src.verts)
            dst.faces.extend(tuple(idx + offset for idx in f) for f in src.faces)
            dst.colors.extend(src.colors)
    return result
