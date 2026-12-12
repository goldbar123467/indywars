"""Ribbon Mile Fairgrounds, metres in the Monument Circle projection.

Site plan and oval derived from © OpenStreetMap contributors, ODbL 1.0
https://www.openstreetmap.org/copyright (Geofabrik Indiana 261211).
Architectural details, heights, colours and signs are original approximations.
"""

from math import cos, hypot, pi, sin

BASE = -0.32
LIMESTONE = "#ead9b5"
TERRA = "#aa5543"
OCHRE = "#c38d61"
MORTAR = "#a89483"
CREAM = "#fff1cf"
STEEL = "#2c393e"
ZINC = "#adb8bb"
TEAL = "#286960"
GLASS = "#315064"
GLINT = "#80b2bb"
RED = "#df382c"
GOLD = "#f6b343"
BLUE = "#266197"


class Frame:
    """The two main venues follow a slight skew relative to east."""

    def __init__(self, site, x: float, z: float, yaw: float = 0.0):
        self.site = site
        self.x, self.z = x, z
        self.yaw = yaw
        self.c, self.s = cos(yaw), sin(yaw)

    def point(self, x, y, z):
        return self.x + x * self.c - z * self.s, y, self.z + x * self.s + z * self.c

    def box(self, x, y, z, width, height, depth, color, solid=False):
        self.site.box(self.point(x, y, z), (width, height, depth), color, self.yaw, solid=solid)

    def wall(self, x, z, width, depth, top, color):
        self.box(x, (BASE + top) / 2, z, width, top - BASE, depth, color, solid=True)

    def rod(self, a, b, radius, color):
        self.site.beam(self.point(*a), self.point(*b), radius, color, sides=6)

    def face(self, points, color):
        self.site.face([self.point(*p) for p in points], color)

    def panel(self, x, y, z, width, height, color):
        a, b = x - width / 2, x + width / 2
        self.face([(a, y, z), (b, y, z), (b, y + height, z), (a, y + height, z)], color)


# Highway=raceway 169098752. Use the centreline, since the leisure boundary
# 169098776 includes buildings on the south edge. Keep drive-in gates clear.
OVAL = (
    (2213.5, -6691.4), (2226.8, -6691.9), (2237.4, -6692.8), (2250.7, -6694.2),
    (2263.6, -6697.8), (2275.5, -6702.0), (2291.6, -6710.2), (2305.3, -6718.9),
    (2314.5, -6726.2), (2324.6, -6737.7), (2336.5, -6750.9), (2344.8, -6763.3),
    (2353.5, -6783.9), (2358.1, -6799.9), (2360.9, -6816.4), (2361.3, -6831.1),
    (2360.0, -6846.6), (2357.7, -6860.8), (2352.2, -6877.8), (2344.8, -6894.7),
    (2335.6, -6911.2), (2324.6, -6924.5), (2313.1, -6934.5), (2298.4, -6945.1),
    (2281.0, -6954.7), (2265.9, -6960.2), (2248.0, -6964.7), (2231.0, -6966.6),
    (1823.4, -6965.6), (1812.8, -6964.7), (1799.1, -6962.9), (1783.5, -6959.7),
    (1770.6, -6955.1), (1757.3, -6949.2), (1744.9, -6942.3), (1732.0, -6932.2),
    (1721.0, -6922.6), (1712.8, -6912.1), (1704.0, -6897.9), (1695.8, -6881.9),
    (1689.4, -6864.0), (1685.7, -6846.6), (1684.8, -6827.8), (1686.1, -6807.7),
    (1689.4, -6791.2), (1694.9, -6773.4), (1700.8, -6760.6), (1710.0, -6745.9),
    (1718.7, -6734.4), (1729.3, -6723.5), (1739.4, -6715.2), (1749.9, -6708.4),
    (1764.2, -6701.0), (1780.2, -6695.5), (1794.5, -6691.9), (1808.7, -6689.1),
    (1822.4, -6687.9),
)


def oval(site):
    # Clay shoulders and darker wheel lines share vertices to avoid coplanar decals.
    offsets = (-10.5, -9, -8.7, -5.0, -4.5, 3.0, 3.5, 8.7, 9, 10.5)
    colors = ("#ac8058", CREAM, "#c6946b", "#af7959", "#bd8861",
              "#ad7954", "#c59266", CREAM, "#a77552")
    rows = []
    for i, (x, z) in enumerate(OVAL):
        a, b = OVAL[i - 1], OVAL[(i + 1) % len(OVAL)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = hypot(dx, dz)
        rows.append([(x - d * dz / length, -0.065, z + d * dx / length) for d in offsets])
    for i, row in enumerate(rows):
        prev = rows[i - 1]
        for j, color in enumerate(colors):
            site.face([prev[j], row[j], row[j + 1], prev[j + 1]], color)

    # Checkered timing stripe opposite the judges' box.
    for row in range(18):
        for col in range(2):
            x, z = 2096 + col, -6699.4 + row
            site.face([(x, -0.03, z), (x + 1, -0.03, z), (x + 1, -0.03, z + 1),
                       (x, -0.03, z + 1)], CREAM if (row + col) % 2 else STEEL)


def grandstand(site):
    # Way 1009750117. The north side faces the oval. The narrow service
    # road behind the south facade needs space even at the projecting booth.
    f = Frame(site, 2097.4, -6655.55, -0.013)
    f.wall(0, 18, 150, 4.8, 14.3, TERRA)
    f.wall(0, 21, 24, 3.2, 12.6, OCHRE)
    f.box(0, 13, 21.1, 25, 0.8, 4, LIMESTONE)
    f.box(0, 6.0, 22.8, 25, 0.55, 1.2, TEAL)
    f.panel(0, 7.2, 22.63, 22, 3.7, GLASS)
    for x in range(-10, 11, 2):
        f.box(x, 9, 22.69, 0.14, 4.0, 0.15, CREAM)
        f.panel(x, 0, 22.64, 1.7, 4.7, STEEL)

    # Continuous concrete risers, recessed aisles and blue bench rows.
    for row in range(36):
        z = -19.9 + row
        y = 1.2 + row * 0.354
        f.box(0, (BASE + y) / 2, z, 149.6, y - BASE, 1, "#a6a29a")
        for section in range(10):
            x = -67.5 + section * 15
            tone = (BLUE, "#407eae", "#234e80")[(section + row // 12) % 3]
            f.box(x, y + 0.16, z + 0.12, 13.65, 0.32, 0.52, tone)
        if row % 3 == 0:
            # Coarsen collision to twelve steps instead of every seat row.
            site.proxy(f.point(0, (BASE + y + 0.5) / 2, z + 1),
                       (149.6, y + 0.5 - BASE, 3), f.yaw)

    # Canopy frame, triangulated steel trusses and a high lip over the track.
    for bay in range(11):
        x = (bay - 5) * 14.94
        for z, top in ((-9, 18.65), (18, 20.0)):
            f.box(x, top / 2, z, 0.42, top, 0.42, STEEL)
        f.rod((x, 13, -9), (x, 18.5, -15), 0.17, STEEL)
        f.rod((x, 13, -9), (x, 19, -3), 0.17, STEEL)
        f.rod((x, 18.3, -15), (x, 20.1, 21), 0.18, STEEL)
        f.rod((x, 20.4, -15), (x, 22.2, 21), 0.16, STEEL)
        for n in range(12):
            z = -15 + n * 3
            h = 18.3 + n * 0.15
            f.rod((x, h + (n % 2) * 2.1, z), (x, h + 0.15 + (1 - n % 2) * 2.1, z + 3),
                  0.095, ZINC)
        if bay % 2 == 0:
            f.box(x, 22, -14.5, 0.24, 4.0, 0.24, STEEL)
            f.box(x, 23.6, -14.5, 5.6, 1.5, 0.55, STEEL)
            for bulb in range(-2, 3):
                f.panel(x + bulb, 23.12, -14.8, 0.79, 0.94, CREAM)

    for i in range(20):
        x = -75 + i * 7.5
        f.face([(x, 20.5, -15), (x + 7.5, 20.5, -15), (x + 7.5, 22.3, 21),
                (x, 22.3, 21)], "#bac5c3" if i % 2 else "#cbd1c9")
    f.box(0, 20.18, -15, 150.4, 0.8, 0.32, TEAL)
    f.box(0, 21.85, 21, 150.4, 1, 0.38, TEAL)
    f.box(0, 19.12, -15, 150, 0.26, 0.24, STEEL)
    f.box(0, 14.45, 18.6, 150.4, 0.55, 4.7, LIMESTONE)
    for sign in (-1, 1):
        for bay in range(4):
            x = sign * (22.5 + bay * 15)
            f.panel(x, 0, 20.43, 10.4, 4.8, STEEL)
            f.panel(x, 7, 20.44, 11.2, 4.3, GLASS)
            for step in (-4, -2, 0, 2, 4):
                f.box(x + step, 9.1, 20.5, 0.15, 4.6, 0.15, ZINC)
                f.panel(x + step, 0.35, 20.5, 1.72, 3.9, GLASS)
            f.box(x, 5.1, 21.05, 11.8, 0.44, 1.5, RED if bay % 2 else BLUE)
            f.box(x + sign * 7, 7, 20.47, 1, 14.2, 0.55, LIMESTONE)
    # Central roof lookout, flags and pennants.
    f.box(0, 23, 12, 27, 4, 9, TEAL)
    f.box(0, 23.65, 12, 27.2, 2, 9.2, GLASS)
    f.box(0, 25.3, 12, 28.4, 0.6, 10.4, CREAM)
    for x in range(-12, 13, 3):
        f.box(x, 23.65, 7.32, 0.14, 2.1, 0.18, ZINC)
    for i, x in enumerate(range(-72, 73, 12)):
        y = 25.6 if abs(x) < 14 else 22.2
        f.rod((x, y - 1, 14), (x, y + 4.8, 14), 0.07, STEEL)
        f.face([(x, y + 4.75, 14), (x, y + 3, 14), (x + 3, y + 4, 14.6)],
               (RED, GOLD, BLUE)[i % 3])


def marquee(f: Frame):
    # Individual red channel letters on the north roofline. Each pair of
    # digits gives the (right, up) cell of one vertex of a letter stroke.
    strokes = {
        "C": ("23 24 04 00 20 21",),
        "I": ("04 24", "14 10", "00 20"),
        "T": ("04 24", "14 10"),
        "Y": ("04 12 24", "12 10"),
        "F": ("00 04 24", "02 22"),
        "A": ("00 03 14 23 20", "02 22"),
        "R": ("00 04 24 22 02", "12 20"),
    }
    f.box(0, 21, -37, 33, 0.3, 1.2, STEEL)
    for j, letter in enumerate("CITY FAIR"):
        if letter == " ":
            continue
        x = (4 - j) * 3.6
        f.box(x, 22.9, -36.55, 0.18, 4.2, 0.16, STEEL)
        for stroke in strokes[letter]:
            points = [(x + 1 - int(p[0]), 21.4 + int(p[1]), -37.45) for p in stroke.split()]
            for a, b in zip(points, points[1:]):
                f.rod(a, b, 0.25, RED)


def arena(site):
    # Way 169098835. Recessed corner wings and an Art Deco limestone entrance.
    f = Frame(site, 1959.24, -6562.42, -0.013)
    f.wall(0, 0, 116, 46, 15, OCHRE)
    f.wall(0, 0, 101, 64, 15.4, OCHRE)
    f.wall(0, 0, 70, 76, 14.6, OCHRE)
    f.wall(46.1, 30.2, 22, 13.6, 8, TERRA)
    f.box(0, 15.4, 0, 102, 0.75, 65, MORTAR)
    f.box(0, 14.8, 0, 116.8, 0.72, 47, LIMESTONE)
    # Shallow vault over the arena with standing seams and arched end walls.
    arch = [(30 * sin(n * pi / 20), 15.7 + 9.4 * cos(n * pi / 20))
            for n in range(-10, 11)]
    for i, ((z0, y0), (z1, y1)) in enumerate(zip(arch, arch[1:])):
        f.face([(-50, y0, z0), (50, y0, z0), (50, y1, z1), (-50, y1, z1)],
               "#bbc4c2" if i % 2 else "#cbd2ce")
        for x in (-50, 50):
            f.face([(x, y0, z0), (x, y1, z1), (x, 15.65, z1), (x, 15.65, z0)], OCHRE)
            f.rod((x, y0, z0), (x, y1, z1), 0.22, LIMESTONE)
    for x in (-36, -18, 0, 18, 36):
        f.box(x, 25.15, 0, 9, 1.0, 4, STEEL)
        f.box(x, 25.7, 0, 9.8, 0.3, 4.8, ZINC)
    for side in (-1, 1):
        f.box(0, 14.6, side * 38, 70.8, 0.7, 1.2, LIMESTONE)
        for x in range(-30, 31, 5):
            z = side * 38
            f.panel(x, 5.1, z + side * 0.04, 2.9, 7.1, GLASS)
            f.panel(x, 5.4, z + side * 0.08, 2.4, 6.5, GLINT)
            f.box(x, 8.65, z + side * 0.15, 0.15, 6.8, 0.16, LIMESTONE)
            f.box(x, 4.95, z + side * 0.18, 3.3, 0.32, 0.5, LIMESTONE)
            f.panel(x, 0, z + side * 0.05, 3.4, 3.8, GLASS)
            f.box(x, 1.92, z + side * 0.12, 0.1, 3.9, 0.12, ZINC)
        for z in range(-18, 19, 6):
            f.box(side * 58, 7.7, z, 0.28, 8.6, 3.5, GLASS)
            f.box(side * 58.2, 7.7, z, 0.18, 8.6, 0.23, CREAM)
            f.box(side * 58.2, 7.7, z, 0.2, 0.22, 3.55, CREAM)
        for x in (39, 45):
            f.panel(x * side, 3.2, -32.08, 3, 9, GLASS)
            f.box(x * side, 7.7, -32.16, 0.16, 9, 0.18, CREAM)
            f.box(x * side, 3.1, -32.18, 3.6, 0.3, 0.5, LIMESTONE)

    f.box(0, 16.3, -33.5, 40, 3.5, 9, OCHRE)
    f.box(0, 18.5, -33.5, 34, 2.1, 9.1, LIMESTONE)
    f.box(0, 20, -33.5, 30, 1.2, 9.3, OCHRE)
    for i in range(-7, 7):
        x = 2.5 + i * 5
        top = 21 if abs(x) < 18 else 16.8
        f.box(x, top / 2, -38.4, 1.4, top, 1.25, LIMESTONE)
        f.box(x, top / 2 + 1, -39.12, 0.56, top - 2, 0.28, CREAM)
        f.box(x, top - 0.55, -38.65, 1.85, 0.55, 1.65, MORTAR)
        if abs(x) < 18:
            f.box(x, 16, -39.35, 0.38, 5, 0.18, GOLD)
    f.box(0, 4.2, -40.2, 39, 0.52, 5, TEAL)
    f.box(0, 4.45, -42.67, 39.4, 0.2, 0.22, GOLD)
    marquee(f)


def pavilion(site, x: float, z: float, length: float, depth: float, ribbon: bool):
    """Two brick exhibition halls, one with a clerestory, one with twin gables."""
    f = Frame(site, x, z)
    half = length / 2
    edge = depth / 2
    f.wall(0, 0, length, depth, 8.9, TERRA if ribbon else OCHRE)
    f.box(0, 8.98, 0, length + 0.8, 0.38, depth + 0.8, TEAL)
    f.box(0, 0.55, 0, length + 0.3, 1.45, depth + 0.3, MORTAR)
    sections = 2 if ribbon else 1
    span = depth / sections
    for n in range(sections):
        mid = -edge + (n + 0.5) * span
        ridge = 13 if ribbon else 14.4
        for sign in (-1, 1):
            eave = mid + sign * span / 2
            f.face([(-half, 9, eave), (half, 9, eave), (half, ridge, mid),
                    (-half, ridge, mid)], "#75988d" if ribbon else "#b7c5bb")
            end = half * sign
            f.face([(end, 9, mid - span / 2), (end, ridge, mid),
                    (end, 9, mid + span / 2)], TERRA if ribbon else OCHRE)
            for j in range(-5, 6):
                f.rod((j * 10, 9, eave), (j * 10, ridge, mid), 0.09, TEAL)
        f.box(0, ridge + 0.12, mid, length * 0.78, 1.6, 5.6, GLASS)
        f.box(0, ridge + 1, mid, length * 0.79, 0.35, 6.4, TEAL)
    for side in (-1, 1):
        for j in range(-5, 6):
            u = j * length / 12
            if abs(j) <= 1:
                # Keep the mapped connector clear on the facing walls.
                continue
            wall_z = side * edge
            f.box(u, 4.4, wall_z, 0.78, 9, 0.92, LIMESTONE)
            u += 4.35 if j < 0 else -4.35
            f.panel(u, 1.35, wall_z + side * 0.06, 6.5, 4.95, GLASS)
            for k in (-1, 0, 1):
                f.box(u + k * 1.62, 3.85, wall_z + side * 0.14, 0.1, 5, 0.16, GLINT)
            f.box(u, 6.45, wall_z + side * 0.25, 7.5, 0.36, 0.85, TEAL)
        for j in (-2, -1, 0, 1, 2):
            f.box(side * half, 3.2, j * 8, 0.46, 6.8, 6.3, STEEL)
            f.box(side * (half + 0.24), 3.0, j * 8, 0.2, 6.2, 5.8, ZINC)
            f.box(side * (half + 0.36), 5.0, j * 8, 0.1, 0.8, 5.5, GLASS)

    # Projecting glazed entry and a faceted prize rosette above the doors.
    side = 1 if ribbon else -1
    front = side * edge
    f.box(0, 5.55, front, 23, 11.6, 1.9, TEAL, solid=True)
    f.box(0, 4.7, front + side, 20.4, 9.8, 0.28, GLASS)
    for u in range(-10, 11, 2):
        f.box(u, 4.7, front + side * 1.2, 0.12, 9.7, 0.16, ZINC)
    f.box(0, 4.75, front + side * 2, 24, 0.5, 3, TEAL)
    f.box(0, 4.61, front + side * 3.5, 24.3, 0.22, 0.2, GOLD)
    for scale, color, lift in ((2.8, CREAM, 1.4), (2.45, BLUE if ribbon else RED, 1.46),
                               (1.46, GOLD, 1.52)):
        ring = [(scale * cos(i * pi / 12), 9.2 + scale * sin(i * pi / 12),
                 front + side * lift) for i in range(24)]
        f.face(ring, color)


def build(s) -> None:
    """Generate the oval and four venues. Leave OSM connector 177841367 intact."""
    oval(s)
    grandstand(s)
    arena(s)
    # Fit rectangular halls and lower side annexes to the stepped footprints
    # of ways 177841365 and 177841366 without encroaching on perimeter roads.
    pavilion(s, 2089.5, -6564.8, 116, 57.6, ribbon=False)
    east = Frame(s, 2152.1, -6570.8)
    east.wall(0, 0, 9.2, 45.5, 7.8, OCHRE)
    east.box(0, 7.9, 0, 9.4, 0.4, 45.9, TEAL)
    pavilion(s, 2098.25, -6482.1, 107, 63.4, ribbon=True)
    west = Frame(s, 2038.7, -6492.1)
    west.wall(0, 0, 12.1, 45.4, 8.6, TERRA)
    west.box(0, 8.75, 0, 12.4, 0.42, 45.9, TEAL)
    south = Frame(s, 2067.65, -6447.6)
    south.wall(0, 0, 45.8, 5.6, 4.4, TERRA)
    south.box(0, 4.5, 0, 46, 0.35, 6, TEAL)
