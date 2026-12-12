"""Southside Glasshouse & Sunken Gardens, in the park's own metric grid.

Plan derived from Geofabrik Indiana 261211, © OpenStreetMap contributors,
ODbL 1.0. Ways 238360883–86 describe the buildings, ways 238360887–93,
246196603 and 157661877 the paths. The local origin is the central fountain.
The deck and parterre sit close to grade for the game's flat terrain.
"""

from math import atan2, cos, hypot, pi, sin, tau
from random import Random


ANGLE = -0.0200
EAST, SOUTH = 1367.05, 4047.29
STONE, CAP, BRICK = "#bda58b", "#f0dfbf", "#a96043"
FRAME, SILL, METAL = "#eef3df", "#9bbeb5", "#285a59"
TURF, BOXWOOD = "#7b9c52", "#3c663e"
PAVERS, EDGE = "#d6ad87", "#e9cfb0"


def world(x: float, z: float, height: float) -> tuple[float, float, float]:
    """Rotate local east/south distances onto the mapped garden axes."""
    return (EAST + cos(ANGLE) * x - sin(ANGLE) * z, height,
            SOUTH + sin(ANGLE) * x + cos(ANGLE) * z)


def build(s) -> None:
    rng = Random(238360883)

    def box(x, z, width, depth, low, high, color, solid=False, turn=0.0):
        s.box(world(x, z, (low + high) / 2), (width, high - low, depth),
              color, yaw=ANGLE + turn, solid=solid)

    def drum(x, z, low, high, radius, color, top=None, sides=12, solid=False):
        s.cylinder(world(x, z, (low + high) / 2), radius, high - low, color,
                   sides=sides, top=top, solid=solid)

    def line(a, b, radius, color, sides=5):
        s.beam(world(*a), world(*b), radius, color, sides=sides)

    def panel(points, color):
        s.face([world(*p) for p in points], color)

    def greenhouse(x, z, width, length, eave, peak, bays, cross=False):
        # u crosses the ridge, v runs along it. The long display house has
        # fourteen structural bays and an extra narrow glazing bar per bay.
        def local(u, v, h):
            if cross:
                return x + v, z - u, h
            return x + u, z + v, h

        def slab(u, v, w, d, low, high, color):
            px, pz, _ = local(u, v, 0)
            box(px, pz, d if cross else w, w if cross else d, low, high, color)

        half, end = width / 2, length / 2
        hero = width > 14
        glass = ("#44857d", "#51928a", "#367771", "#478984")
        sky = ("#8abcb7", "#9fcac4", "#8fc3bf", "#aad2c7")
        slab(0, 0, width + 0.23, length + 0.23, -0.4, 0.62, BRICK)
        slab(0, 0, width + 0.34, length + 0.34, 0.62, 0.83, CAP)
        slab(0, 0, width, length, 0.83, eave, "#306467")
        s.proxy(world(x, z, (eave - 0.4) / 2),
                (length if cross else width, eave + 0.4, width if cross else length),
                yaw=ANGLE)

        for sign in (-1, 1):
            # Horizontal tracks, opaque shaded lower panes, brighter upper
            # panes and the two roof planes are all part of the same mesh.
            u = sign * (half + 0.025)
            div = eave * 0.61
            for h in (div, eave):
                slab(u, 0, 0.15, length + 0.24, h - 0.07, h + 0.07, FRAME)
            for k in range(bays):
                a, b = -end + k * length / bays, -end + (k + 1) * length / bays
                for lower, upper, color in ((0.83, div, glass[k % 4]),
                                            (div, eave, sky[(k + 1) % 4])):
                    panel([local(u, a, lower), local(u, b, lower),
                           local(u, b, upper), local(u, a, upper)], color)
                panel([local(sign * half, a, eave), local(sign * half, b, eave),
                       local(0, b, peak), local(0, a, peak)], sky[(k + sign) % 4])

            bars = bays * (2 if hero else 1)
            for k in range(bars + 1):
                v = -end + length * k / bars
                gauge = 0.085 if hero and k % 2 == 0 else 0.052
                slab(u, v, 0.17, gauge * 2, 0.8, eave, FRAME)
                line(local(u, v, eave), local(0, v, peak), gauge, FRAME, 4)
            for f in (0.3, 0.65):
                h = peak - (peak - eave) * f
                slab(sign * half * f, 0, 0.1, length, h - 0.05, h + 0.055, SILL)

            # Glazed gables and vertically stepped mullions at each end.
            v = sign * (end + 0.024)
            panel([local(-half, v, eave), local(half, v, eave),
                   local(0, v, peak)], "#73b4b1")
            slab(0, v, width, 0.14, eave - 0.08, eave + 0.06, FRAME)
            count = 10 if hero else 6
            for k in range(1, count):
                t = 2 * k / count - 1
                slab(t * half, v, 0.09, 0.16, 0.84,
                     peak - (peak - eave) * abs(t), FRAME)
        slab(0, 0, 0.35, length + 0.28, peak - 0.08, peak + 0.14, FRAME)
        if hero:
            for v in (-19, -8, 8, 19):
                slab(0, v, 1.08, 7.8, peak - 0.21, peak + 0.29, METAL)
                slab(0, v, 1.25, 8, peak + 0.29, peak + 0.42, SILL)

    # OSM 238360883, western bay overlooking the central fountain, and
    # north-facing entry projecting toward the public parking lot.
    greenhouse(63.2, 0, 15.6, 59.4, 5.3, 9.65, 14)
    box(53.44, 0.2, 3.98, 8.1, -0.4, 4.78, "#386b6d", solid=True)
    box(53.38, 0.2, 4.15, 8.35, 4.78, 5.08, CAP)
    box(53.38, 0.2, 4.10, 6.2, 5.08, 5.52, SILL)
    box(53.38, 0.2, 4.04, 4.4, 5.52, 5.84, FRAME)
    for k in range(-4, 5):
        box(51.42, k + 0.2, 0.2, 0.11, -0.14, 4.8, FRAME)
    for sign in (-1, 1):
        box(53.42, 0.2 + sign * 4.04, 4.05, 0.18, -0.4, 4.83, STONE)
        box(51.28, 0.2 + sign * 3.95, 0.52, 0.56, -0.4, 5.19, CAP)
        box(51.10, 0.2 + sign * 3.95, 0.25, 0.17, 0.7, 4.52, BRICK)
    box(51.28, 0.2, 0.2, 8.0, 2.68, 2.86, FRAME)
    box(51.34, 0.2, 0.28, 8.02, -0.4, 0.47, BRICK)
    # Abstract fanlight of brass rays in front of the opaque upper panes.
    for k in range(-5, 6):
        a = k * pi / 12
        line((51.18, 0.2, 2.86), (51.18, 0.2 + 2.7 * sin(a), 2.86 + 1.62 * cos(a)),
             0.048, "#ffcf73", 4)
    box(63, -32.85, 8.42, 6.5, -0.38, 3.62, "#416868", solid=True)
    box(63, -33.03, 8.89, 6.94, 3.62, 3.88, STONE)
    box(63, -36.6, 6.32, 2.52, 2.91, 3.11, METAL)
    box(63, -37.84, 6.33, 0.11, 2.99, 3.14, CAP)
    for sign in (-1, 1):
        box(63 + 2.86 * sign, -37.45, 0.18, 0.18, -0.38, 2.96, FRAME)
        box(63 + 0.65 * sign, -36.14, 1.24, 0.1, -0.21, 2.48, "#183f42")
    for k in range(-3, 4):
        box(63 + k * 1.33, -36.22, 0.09, 0.14, -0.21, 3.61, FRAME)

    # Eastern propagation houses and service wing. Keep the L-shaped
    # courtyard and gaps to the public library clear.
    greenhouse(107.65, 0.35, 7.7, 46.6, 2.7, 4.7, 17, cross=True)
    greenhouse(89.55, 20.55, 9.7, 19.7, 2.72, 5.15, 7)
    for x, z, w, d, h in ((80.1, -14.45, 8.6, 31.7, 4.15),
                         (79.15, 4.1, 10.8, 5.32, 4.12),
                         (130.45, -22.15, 4.1, 6.05, 3.13)):
        box(x, z, w, d, -0.4, h, BRICK, solid=True)
        box(x, z, w + 0.28, d + 0.28, h, h + 0.21, STONE)
        box(x, z, w - 0.15, d - 0.15, h + 0.21, h + 0.28, "#576363")
        box(x, z - d / 2 - 0.03, w * 0.6, 0.1, -0.2, 2.5, SILL)
    for z in (-26, -21, -16, -11, -6):
        box(84.43, z, 0.12, 3.96, 1.25, 3.17, METAL)
        box(84.5, z, 0.25, 4.08, 1.14, 1.25, CAP)
        drum(80.1, z, 4.38, 4.97, 0.37, METAL, sides=8)
        drum(80.1, z, 4.97, 5.11, 0.51, SILL, sides=8)

    def fountain(z, radius, jets):
        # Nested rings form the limestone coping, turquoise tile and pool.
        drum(0, z, -0.38, 0.37, radius, STONE, sides=32, solid=True)
        drum(0, z, 0.37, 0.55, radius + 0.15, CAP, sides=32)
        drum(0, z, 0.55, 0.57, radius - 0.36, "#347b86", sides=32)
        drum(0, z, 0.57, 0.59, radius - 0.71, "#5ab9be", sides=32)
        drum(0, z, 0.59, 0.79, radius * 0.24, "#98dddc", sides=20)
        drum(0, z, 0.79, 1.2, radius * 0.14, "#b8e5dc", top=0.37)
        drum(0, z, 1.2, 2.45 + radius * 0.46, 0.31, "#ddffff", top=0.06, sides=7)
        # Sample parabolas in vertical planes. The outer jet nozzles face
        # inward and the inner ones fan away from the center column.
        for k in range(jets):
            angle = k * tau / jets
            outward = k % 2 == 0
            arc = []
            for j in range(7):
                t = j / 6
                r = radius * ((0.19 + 0.42 * t) if outward else (0.78 - 0.32 * t))
                h = 0.64 + (1 - t) * (0.4 + 4 * t * radius * (0.42 if outward else 0.24))
                arc.append((r * cos(angle), z + r * sin(angle), h))
            for a, b in zip(arc, arc[1:]):
                line(a, b, 0.07 if outward else 0.052, "#c3f5f1" if outward else "#93e5e9", 4)
            drum(arc[0][0], arc[0][1], 0.63, 1.05, 0.15, METAL, top=0.08, sides=6)
            for x, pz, _ in (arc[0], arc[-1]):
                drum(x, pz, 0.59, 0.69, 0.38, "#a3e2db", top=0.17, sides=6)

    def walk(x0, z0, x1, z1, width, level):
        length = hypot(x1 - x0, z1 - z0)
        turn = atan2(z1 - z0, x1 - x0)
        for color, extra, top in ((EDGE, 0.42, level - 0.012), (PAVERS, 0, level)):
            box((x0 + x1) / 2, (z0 + z1) / 2, length + extra, width + extra,
                -0.35, top, color, turn=turn)

    # Main and secondary promenades, joined by the traced horseshoe walks.
    box(-27, 0, 99, 62, -0.31, -0.168, TURF)
    walk(-77, 0, 20, 0, 4.7, -0.09)
    walk(0, -68.5, 0, 68.5, 3.35, -0.074)
    walk(-17.8, -38, -17.8, 38, 2.65, -0.12)
    walk(15.85, -38, 15.85, 38, 2.65, -0.12)
    drum(0, 0, -0.33, -0.046, 14.05, PAVERS, sides=40)
    fountain(0, 10.55, 16)
    for sign in (-1, 1):
        walk(-76, sign * 17, 15.8, sign * 17, 2.7, -0.102)
        walk(-76, sign * 29.6, 16, sign * 29.6, 2.5, -0.102)
        walk(-76, sign * 30, -76, sign * 17, 2.3, -0.117)
        walk(-76, sign * 17, -73, 0, 2.3, -0.12)
        drum(0, sign * 29.5, -0.33, -0.05, 8.4, PAVERS, sides=28)
        fountain(sign * 29.5, 5.45, 10)
        for j in range(16):
            a, b = pi * j / 16, pi * (j + 1) / 16
            panel([(-1 + r * cos(t), sign * (38 + (r - 1.8) * sin(t)), -0.1)
                   for t, r in ((a, 15.5), (b, 15.5), (b, 18.2), (a, 18.2))], PAVERS)
        # The outer footpath tracks the raised east rim of the garden.
        bend = [(33, 0), (33, 32), (30.2, 45), (23, 56.7), (13, 65.1), (0, 68.6)]
        for i, ((x0, z0), (x1, z1)) in enumerate(zip(bend, bend[1:])):
            walk(x0, sign * z0, x1, sign * z1, 2.4, -0.091 + i % 2 * 0.016)
        walk(44.5, sign * 16, 44.5, sign * 37, 3.1, -0.092)
    walk(44, -34.5, 63, -37.5, 3.6, -0.059)
    walk(63, -37.5, 61, -44.2, 3.6, -0.081)

    def blossom_bed(x, z, w, d, color, accent):
        # A dark continuous hedge edge makes the silhouette legible at
        # driving distance. Small staggered tufts break up the mass nearby.
        box(x, z, w, d, -0.34, 0.19, BOXWOOD)
        box(x, z, w - 0.67, d - 0.67, 0.19, 0.31, color)
        box(x, z, w * 0.78, d * 0.45, 0.31, 0.4, accent)
        for _ in range(int(w * 1.7)):
            px = x + rng.uniform(-0.44, 0.44) * w
            pz = z + rng.uniform(-0.39, 0.39) * d
            h = rng.uniform(0.51, 0.85)
            tint = rng.choice((color, accent, "#f6c554", "#fff4c7"))
            # Low poly flower clusters, with the point facing upward.
            points = [(px + 0.31 * cos(a), pz + 0.31 * sin(a), 0.33)
                      for a in (0, tau / 3, 2 * tau / 3)]
            for index, point in enumerate(points):
                panel([point, points[index-1], (px, pz, h)], tint)

    for sign in (-1, 1):
        for i, x in enumerate((-64.5, -46.6, -28.7)):
            color = ("#ca465d", "#855aa5", "#c95241")[i]
            blossom_bed(x, sign * 10.1, 15.3, 6.2, color, "#f4a955")
            blossom_bed(x, sign * 23.2, 15.3, 4.4, "#f1cb62", color)
        for x in (-11.6, 11.6):
            blossom_bed(x, sign * 23.5, 4.8, 6.4, "#e16c6e", "#f6dbad")
            blossom_bed(x, sign * 37.4, 4.3, 8.1, "#9372bb", "#ed8e89")
        for x in (-6.25, 6.25):
            blossom_bed(x, sign * 44.72, 7.55, 4.7, "#ea9754", "#d14562")

    # Three stair openings in the overlook. The low relief avoids artificial
    # drops across the playable route, while the balustrades stand proud.
    box(43, 0, 23.6, 35.5, -0.36, -0.043, EDGE)
    box(26, 0, 13.8, 58, -0.32, -0.035, STONE)
    for z in (-23.4, 0, 23.4):
        for j in range(4):
            box(17.9 + j * 0.84, z, 0.84, 5.7, -0.34, -0.029 + 0.032 * j, CAP)
    for sign in (-1, 1):
        z = sign * 11.65
        box(19.6, z, 1.15, 16.7, -0.35, 0.65, STONE, solid=True)
        box(19.6, z, 1.43, 16.95, 0.65, 0.84, CAP)
        for j in range(7):
            pz = z + (j - 3) * 2.55
            box(19.6, pz, 1.08, 1.05, 0.84, 1.12, BRICK)
            drum(19.6, pz, 1.12, 1.56, 0.35, STONE, top=0.76, sides=8)
            drum(19.6, pz, 1.56, 1.68, 0.79, CAP, sides=8)
            drum(19.6, pz, 1.68, 2.0, 0.66, BOXWOOD, top=0.32, sides=8)
            drum(19.6, pz, 2, 2.19, 0.35, "#db6556", top=0.11, sides=6)
        for rx, rz, bottom, top, tint in ((3.55, 7.75, -0.3, 0.56, CAP),
                                         (3.22, 7.42, 0.56, 0.88, BOXWOOD),
                                         (2.55, 6.7, 0.88, 1.05, "#c95c53")):
            ellipse = [world(26 + rx * cos(k * tau / 20), z + rz * sin(k * tau / 20), 0)
                       for k in range(20)]
            s.prism([(x, pz) for x, _, pz in ellipse], bottom, top, tint, solid=bottom < 0)
        for pz in (10, 15):
            box(39, pz * sign, 0.69, 3.6, 0.26, 0.42, "#a56842")
            box(39.29, pz * sign, 0.12, 3.6, 0.42, 0.91, "#b97949")
            for offset in (-1.25, 1.25):
                box(39, pz * sign + offset, 0.57, 0.19, -0.35, 0.27, METAL)

    # Evergreens mark the west entrance. Leave the center of the path
    # open to Bean Creek and an uninterrupted view to the glasshouse.
    for sign in (-1, 1):
        for n in range(4):
            x, z = -80.8 + rng.uniform(-0.6, 0.6), sign * (7 + 7.2 * n)
            height = rng.uniform(8, 11)
            drum(x, z, -0.39, 3, 0.26, "#6b4734", top=0.19, sides=6, solid=True)
            for j, color in enumerate(("#25503d", "#326247", "#447652")):
                drum(x, z, 1.35 + j * 1.9, height - 3.1 + j * 1.55,
                     2.95 - j * 0.49, color, top=0.08, sides=8)

        # The rows along the north and south lawns have offset crown lobes.
        for x, distance in ((-72, 38), (-60, 38), (-48, 38), (-36, 39),
                            (-25, 43), (-14, 55), (9, 56), (23, 43)):
            z = sign * distance
            h = rng.uniform(4.3, 5.7)
            drum(x, z, -0.39, h, 0.28, "#624732", top=0.15, sides=6, solid=True)
            for j in range(3):
                a = j * tau / 3 + x
                cx, cz = x + 1.65 * cos(a), z + 1.65 * sin(a)
                y = h + rng.uniform(0.2, 1.9)
                line((x, z, h * 0.6), (cx, cz, y), 0.11, "#634639")
                drum(cx, cz, y - 1.68, y, 1.11, "#4c773e", top=2.64, sides=7)
                drum(cx, cz, y, y + 2.45, 2.64, ("#719c4a", "#84a84d", "#618f50")[j],
                     top=0.85, sides=7)
