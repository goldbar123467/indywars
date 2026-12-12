"""Crosswind International. Coordinates in metres from the airside hall's midpoint.

Plan derived from © OpenStreetMap contributors (ODbL), Indiana 2026-12-11.
The two corners shared by ways 85718409 and 85718395/85718404 define +u.
+v points southwest toward the curb. Heights except the tower are art direction.
"""

from math import atan2, cos, hypot, sin, tau


ORIGIN = (-11904.685, 5899.47)
YAW = atan2(181.92, 184.27)
C, S = cos(YAW), sin(YAW)
FOOT = -0.42

IVORY = "#f3f0e3"
ALLOY = "#bfcfce"
ZINC = "#879ba6"
CONCRETE = "#bcb9ae"
STEEL = "#495d6a"
INK = "#1b3546"
GLASS = "#34728b"
SKY = "#63a5bd"
HONEY = "#f3ad38"
CORAL = "#da5433"
TEAL = "#138d98"


def point(u: float, h: float, v: float) -> tuple[float, float, float]:
    return ORIGIN[0] + C * u - S * v, h, ORIGIN[1] + S * u + C * v


def slab(s, u, v, width, depth, low, high, color, angle=0, solid=False):
    s.box(point(u, (low + high) / 2, v), (width, high - low, depth), color,
          yaw=YAW + angle, solid=solid)


def strip(s, a, b, thickness, low, high, color, solid=False):
    u, v = a
    du, dv = b[0] - u, b[1] - v
    slab(s, u + du / 2, v + dv / 2, hypot(du, dv), thickness,
         low, high, color, atan2(dv, du), solid)


def prism(s, plan, low, high, color, solid=False):
    s.prism([point(u, 0, v)[::2] for u, v in plan], low, high, color, solid=solid)


def plaza(s):
    """Round skylight over the central hall, OSM 605734663."""
    slab(s, 0, 34, 262, 68, FOOT, 6.1, CONCRETE, solid=True)
    slab(s, 0, 34, 261, 67, 6.1, 20.2, GLASS, solid=True)
    slab(s, 0, 34, 266, 70, 20.2, 21.3, ALLOY)
    for side in (-1, 1):
        slab(s, side * 72.5, -3, 77, 7, FOOT, 18.6, STEEL, solid=True)
        slab(s, side * 72.5, -3, 79, 9, 18.6, 19.7, IVORY)
        for u in range(37, 111, 6):
            slab(s, side * u, -6.6, 0.42, 0.38, 5.9, 18.6, ZINC)
        for h in (6.0, 10.2, 14.4):
            slab(s, side * 72.5, -6.7, 77.3, 0.55, h, h + 0.4, ALLOY)
    s.cylinder(point(0, 10.5, 34), 42.5, 21.8, GLASS, sides=36, solid=True)
    s.cylinder(point(0, 21.7, 34), 43.4, 1.1, IVORY, sides=36)
    s.cylinder(point(0, 22.7, 34), 32.3, 1.3, STEEL, sides=36)
    rings = ((31, 23.3), (24, 26.2), (13, 28.4), (3, 29))
    for i in range(24):
        a, b = i * tau / 24, (i + 1) * tau / 24

        def pane(angle, radius, h):
            return point(radius * cos(angle), h, 34 + radius * sin(angle))

        for (r, h), (rt, ht) in zip(rings, rings[1:]):
            s.face([pane(a, r, h), pane(b, r, h), pane(b, rt, ht), pane(a, rt, ht)],
                   (SKY, GLASS, "#528ea8")[i % 3])
            s.beam(pane(a, r, h), pane(a, rt, ht), 0.21, IVORY, sides=5)
            s.beam(pane(a, r, h), pane(b, r, h), 0.14, ALLOY, sides=4)
    s.cylinder(point(0, 29.1, 34), 3.4, 0.6, IVORY, sides=24)


def lettering(s, center, v):
    """Custom monoline capitals on the two departure signs."""
    glyphs = {
        "C": ("4000031444",), "R": ("040030413202", "2244"),
        "O": ("100103143443413010",), "S": ("400002424404",),
        "W": ("0004224440",), "I": ("0040", "2024", "0444"),
        "N": ("04004440",), "D": ("04003041433404",),
    }
    slab(s, center, v, 31.5, 0.55, 6.7, 11, INK)
    slab(s, center, v + 0.31, 31.5, 0.12, 6.7, 6.99, HONEY)
    for index, letter in enumerate("CROSSWIND"):
        u = center - 14.1 + index * 3.2
        for line in glyphs[letter]:
            points = [point(u + int(x) * 0.59, 10.3 - int(y) * 0.68, v + 0.38)
                      for x, y in zip(line[::2], line[1::2])]
            for a, b in zip(points, points[1:]):
                s.beam(a, b, 0.154, IVORY, sides=5)


def departures(s):
    # Recess the lower curtain wall under the swept eaves. The flat game map
    # puts both real curb levels at grade, at v=145 and v=156.
    def front(u):
        return 132 - 0.00123 * u * u

    def roof(u, t):
        v = 64 + t * (front(u) - 31)
        y = 22.8 + 4.4 * sin(t * 2.9) + 3.5 * t - 0.00013 * u * u
        return point(u, y, v)

    us = list(range(-104, 105, 8))
    wall = [(u, front(u)) for u in us]
    plan = [(-104, 65), (104, 65)] + list(reversed(wall))
    prism(s, plan, FOOT, 6.0, INK, solid=True)
    prism(s, plan, 6.0, 20.6, GLASS, solid=True)
    for u, w in zip(us, us[1:]):
        a, b = (u, front(u)), (w, front(w))
        for h in (0.3, 5.6, 10.9, 15.9, 20.4):
            strip(s, a, b, 0.72, h, h + 0.42, ZINC if h == 0.3 else ALLOY)
        # Upper glass fills the clerestory right up to the curved soffit.
        edge = [roof(x, (front(x) - 64) / (front(x) - 31)) for x in (u, w)]
        s.face([point(u, 20.6, front(u)), point(w, 20.6, front(w)),
                edge[1], edge[0]], SKY if (u // 8) % 3 else GLASS)
        s.beam(point(u, 0, front(u)), edge[0], 0.25, IVORY, sides=6)
        if abs(u + 4) in (20, 44, 76):
            strip(s, a, b, 2.2, 0.2, 4.7, SKY)
            strip(s, a, b, 4.7, 4.7, 5.1, HONEY)
            for x in (u + 0.35, u + 4, w - 0.35):
                slab(s, x, front(x) + 1.07, 0.19, 0.3, 0, 4.7, STEEL)
        # Cantilevered steel forks stay above the through lanes.
        if u % 16 == 0:
            foot = (u, front(u) + 3.6)
            s.cylinder(point(u, 6.0, foot[1]), 0.62, 12.8, IVORY, sides=8, solid=True)
            for du in (-5.7, 5.7):
                s.beam(point(u, 12.3, foot[1]), roof(u + du, 0.963), 0.45, IVORY)
            s.beam(point(u, 12.3, foot[1]), roof(u, 0.71), 0.39, ALLOY)
            s.cylinder(point(u, 0.72, foot[1]), 0.88, 1.48, HONEY, sides=8)
        for step in range(7):
            t0, t1 = step / 7, (step + 1) / 7
            p, q, r, t = roof(u, t0), roof(w, t0), roof(w, t1), roof(u, t1)
            s.face([p, q, r, t], IVORY if (u // 8) % 4 else "#d5e1e2")
            s.beam(p, t, 0.19, ZINC, sides=4)
        for t0 in (0.0, 1.0):
            p, q = roof(u, t0), roof(w, t0)
            s.beam(p, q, 0.65, ALLOY, sides=6)
        s.face([roof(u, 0), roof(w, 0), point(w, 21.3, 64), point(u, 21.3, 64)], STEEL)
    for side in (-1, 1):
        u = side * 104
        # End walls, fascia and the two projecting tablet signs.
        for i in range(5):
            def side_point(k):
                return roof(u, k / 5 * (front(u) - 64) / (front(u) - 31))
            a, b = side_point(i), side_point(i + 1)
            s.face([a, b, (b[0], 20.6, b[2]), (a[0], 20.6, a[2])], STEEL)
        for i in range(7):
            s.beam(roof(u, i / 7), roof(u, (i + 1) / 7), 0.6, IVORY, sides=6)
        lettering(s, side * 56, 135.8)
        for x in (side * 43, side * 69):
            slab(s, x, 130, 0.32, 11.6, 9.6, 10.1, STEEL)


def concourse(s, side):
    """Splayed galleries, curved connector heels and raised boarding bridges."""
    run = 275.3
    offset = 26.7 if side == -1 else 24.8
    angle = atan2(side * offset, run)
    length = hypot(offset, run)

    def uv(w, t):
        return (side * 146.8 + cos(angle) * w + sin(angle) * t,
                4 + sin(angle) * w - cos(angle) * t)

    accent = CORAL if side == 1 else TEAL
    for width, low, high, color in (
        (34.2, FOOT, 5.8, CONCRETE), (34.7, 5.8, 6.6, IVORY),
        (34.2, 6.6, 13.2, GLASS), (34.5, 10.7, 11.1, SKY),
        (37.8, 13.2, 14.6, IVORY), (29, 14.6, 15.4, ALLOY),
        (14, 15.4, 16.4, ZINC), (8, 16.4, 17.1, SKY),
    ):
        slab(s, *uv(0, length / 2), width, length, low, high, color, angle,
             solid=width == 34.2)
    heel = [(128, 0), (164, 0), (161, 30), (166, 49), (179, 68), (198, 85),
            (183, 102), (150, 75), (137, 60), (128, 34)]
    plan = [(side * u, v) for u, v in heel]
    for lo, hi, color in ((FOOT, 5.8, CONCRETE), (5.8, 13.2, GLASS), (13.2, 14.6, IVORY)):
        prism(s, plan, lo, hi, color, solid=lo == FOOT)
    for a, b in zip(plan, plan[1:]):
        strip(s, a, b, 0.82, 5.8, 6.4, accent)
        strip(s, a, b, 1.6, 13.1, 13.8, ALLOY)
    for t in range(5, 277, 9):
        for sign in (-1, 1):
            slab(s, *uv(sign * 17.23, t), 0.48, 0.48, 6.6, 13.2, ALLOY, angle)
        slab(s, *uv(0, t), 14.5, 0.34, 16.3, 17.3, IVORY, angle)
    for sign in (-1, 1):
        for i, t in enumerate((29, 62, 98, 145, 184, 210, 247)):
            # The rotunda and ramp cantilever over the service apron.
            u, v = uv(sign * 18, t)
            slab(s, u, v, 6.1, 6.6, FOOT, 9.4, STEEL, angle, solid=True)
            slab(s, u, v, 6.5, 7, 8.4, 9.6, accent, angle)
            a, b = uv(sign * 21, t), uv(sign * (36 + (i % 3) * 3), t + 6)
            strip(s, a, b, 3.7, 4.4, 7.8, ALLOY)
            strip(s, a, b, 3.76, 5.3, 6.7, GLASS)
            strip(s, a, b, 3.92, 7.8, 8.2, IVORY)
            u, v = b
            s.cylinder(point(u, 2.2, v), 0.61, 5.2, STEEL, sides=8, solid=True)
            s.cylinder(point(u, 6.35, v), 2.8, 4.2, INK, sides=10)
            s.cylinder(point(u, 8.5, v), 3, 0.51, HONEY, sides=10)
            strip(s, uv(sign * 28, t - 4), uv(sign * 61, t - 4), 0.35, -0.13, -0.1, HONEY)
            strip(s, uv(sign * 28, t - 7), uv(sign * 28, t - 1), 0.43, -0.13, -0.1, IVORY)


def parking(s):
    """OSM 40007263 includes the bridge. Keep the street clear below it."""
    slab(s, 0, 312, 282, 168, FOOT, 12.8, INK, solid=True)
    slab(s, 0, 219, 115, 23, FOOT, 12.8, GLASS, solid=True)
    for level in (0, 4.3, 8.6, 12.8):
        slab(s, 0, 312, 285, 170, level, level + 1.35, CONCRETE)
        slab(s, 0, 219, 117, 24, level, level + 0.82, ALLOY)
        for side in (-1, 1):
            # Flanking circular parking ramps.
            center = side * 162.4
            s.cylinder(point(center, level + 0.62, 403), 17.15, 1.24, CONCRETE, sides=20)
            if level == 0:
                s.cylinder(point(center, 6.5, 403), 16.2, 13.8, STEEL, sides=20, solid=True)
                slab(s, side * 145, 393, 16, 12, FOOT, 13.9, CONCRETE, solid=True)
    for side in (-1, 1):
        for v in range(229, 396, 12):
            slab(s, side * 141.5, v, 2.7, 1.9, 0, 14.3, CONCRETE)
        for u in range(60, 141, 10):
            slab(s, side * u, 227.6, 1.8, 3.4, 0, 14.3, CONCRETE)
        for u in range(12, 57, 6):
            slab(s, side * u, 207.3, 0.7, 1.1, 0, 14.2, ZINC)
        # Fanned shades, open slots and striping on the top deck.
        for u in range(24, 137, 30):
            for v in range(246, 396, 24):
                slab(s, side * u, v, 9.2, 20, 17.2, 17.55, ALLOY)
                slab(s, side * u, v, 0.9, 1.6, 14, 17.2, STEEL)
            slab(s, side * (u + 7), 312, 0.23, 160, 14.15, 14.19, IVORY)
    # Landside light tube over the dual arrival and departure lanes.
    for width, low, high, color in ((11, 7.3, 8.1, STEEL), (10, 8.1, 13.5, SKY),
                                    (11.6, 13.5, 14.1, IVORY)):
        slab(s, 0, 169, width, 79, low, high, color, solid=low == 7.3)
    for side in (-1, 1):
        for v in range(132, 206, 5):
            s.beam(point(side * 5.1, 8.1, v), point(side * 5.1, 13.5, v + 5),
                   0.18, IVORY, sides=4)
            s.beam(point(side * 5.1, 13.5, v), point(side * 5.1, 8.1, v + 5),
                   0.18, ALLOY, sides=4)
        slab(s, side * 5.07, 169, 0.17, 79, 8.5, 8.95, HONEY)


def tower(s):
    """OSM 604370022 has a 340 ft height. The six-storey annex is 604370029."""
    x, z = -12528.88, 6651.19
    for bottom, high, r0, r1, color in (
        (FOOT, 4, 9.7, 9.7, STEEL), (4, 10, 9.7, 7.6, CONCRETE),
        (10, 76, 7.6, 5.9, IVORY), (76, 82, 5.9, 10.1, ALLOY),
        (82, 85, 10.1, 10.1, STEEL), (85, 86, 11.5, 11.5, IVORY),
        (86, 89, 9.9, 9.9, ZINC), (89, 90, 12.8, 12.8, STEEL),
        (90, 96, 9.3, 11.8, GLASS), (96, 97, 12.4, 12.4, INK),
        (97, 98, 12.9, 12.9, IVORY), (98, 99, 12.9, 6.5, ALLOY),
        (99, 100.5, 6.5, 6.5, STEEL), (100.5, 103, 0.58, 0.36, ZINC),
        (103, 340 * 0.3048, 0.55, 0.55, "#ff472c"),
    ):
        s.cylinder((x, (bottom + high) / 2, z), r0, high - bottom, color,
                   sides=16, top=r1, solid=bottom < 76)
    for i in range(16):
        a = i * tau / 16

        def radial(r, h):
            return x + cos(a) * r, h, z + sin(a) * r

        s.beam(radial(9.3, 90), radial(11.8, 96), 0.19, INK, sides=5)
        if i % 2 == 0:
            s.beam(radial(7.6, 10), radial(5.9, 76), 0.36, ZINC, sides=6)
            s.beam(radial(10.9, 98.4), radial(10.9, 101.8), 0.12, STEEL, sides=5)
            s.beam(radial(10.9, 101.8), radial(10.9, 102.2), 0.21, CORAL, sides=5)
    slab(s, 78, 1010, 28, 48, FOOT, 23.5, CONCRETE, solid=True)
    slab(s, 84, 985.5, 4, 6, FOOT, 7.5, STEEL, solid=True)
    for h in range(2, 23, 4):
        slab(s, 78, 1010, 28.3, 48.3, h, h + 1.4, INK)
    for u in (64, 70, 86, 92):
        slab(s, u, 1010, 0.8, 49, 0.1, 23.8, IVORY)
    slab(s, 78, 1010, 29.6, 49.6, 23.5, 24.3, IVORY)
    slab(s, 78, 1010, 16, 25, 24.3, 26.1, ZINC)


def build(s) -> None:
    # Simplified central apron within OSM 39333948, below the road ribbons.
    prism(s, [(-249, -310), (245, -310), (245, 34), (176, 101),
              (100, 120), (-100, 120), (-176, 101), (-249, 34)],
          -0.24, -0.14, "#a09e94")
    plaza(s)
    departures(s)
    concourse(s, -1)
    concourse(s, 1)
    parking(s)
    tower(s)
