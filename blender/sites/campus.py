"""Lake Road, projected from OSM ways 218972730 and 218977026 (ODbL)."""

from math import cos, pi, sin, sqrt, tau

STONE = "#d7c9aa"
LINTEL = "#f1e6ca"
GLASS = "#284759"
BRONZE = "#91633d"
INK = "#253441"
RED = "#984834"
DARK_RED = "#78362c"


def dome(s, x: float, z: float, floor: float, radius: float) -> None:
    """Aluminum panels around a dark meridian slot, with sliding shutter rails."""
    def point(azimuth, elevation, r=radius):
        a = (azimuth - 1) * tau / 32 + .3
        b = elevation * pi / 18
        return (x + r*cos(b)*sin(a), floor + r*sin(b), z + r*cos(b)*cos(a))

    shades = ("#d7e0e0", "#ebeeee", "#c4d1d4", "#e2e9e7")
    for i in range(32):
        for j in range(9):
            vertices = [point(i, j), point(i+1, j), point(i+1, j+1)]
            if j < 8:
                vertices.append(point(i, j+1))
            s.face(vertices, "#122531" if i in (0, 1) and j > 1 else shades[i % 4])
            if i % 4 == 2 or i == 0:
                s.beam(point(i, j), point(i, j+1), .105 if i in (0, 2) else .044,
                       "#8195a1", 5)
    s.cylinder((x, floor + radius, z), .39, .18, "#aebec4", 16)
    for i in range(2):
        s.beam(point(i, 2), point(i+1, 2), .1, LINTEL, 5)


def observatory(s) -> None:
    # South-facing approach, centered on OSM sidewalk 1230942824.
    x, z = -1140.89, -8106.97

    def block(u, y, v, w, h, d, color, solid=False):
        s.box((x+u, y, z+v), (w, h, d), color, solid=solid)

    block(0, 2.26, 0, 33.84, 5.36, 9.86, STONE, True)
    block(0, .26, 0, 34.04, 1.22, 10.02, "#ab967c")
    block(0, 4.84, 0, 34.18, .29, 10.19, LINTEL)
    block(0, 5, 0, 33.64, .08, 9.72, "#738083")
    block(0, 9, 0, 10.45, 8.2, 9.86, STONE, True)
    for side in (-1, 1):
        # Tower and wings have different limestone coursing.
        for j in range(7):
            u = side * (5.95 + j * 1.68)
            block(u, 2.59, 4.937, .028, 4.37, .032, "#b2a287")
            block(u, 2.97, -4.95, 1.15, 1.55, .09, GLASS)
            if j in (1, 2, 3):
                block(u, 2.42, 5, 1.25, 2.65, .18, BRONZE)
                block(u, 2.42, 5.1, 1.1, 2.51, .1, GLASS)
                block(u, 2.93, 5.17, 1.12, .075, .07, LINTEL)
                block(u, 1.08, 5.06, 1.38, .14, .44, LINTEL)
        block(side*4.74, 6.42, 5.04, .96, 13.55, .64, "#e4d9bd")
        block(side*1.96, 6.53, 5.02, .51, 9.47, .42, LINTEL)
        block(side*2.65, 1.82, 5.34, .17, 1.35, .25, BRONZE)
        block(side*2.65, 1.86, 5.49, .19, 1.01, .19, "#f8ce82")
        block(side*2.92, .16, 6.82, .52, 1.01, 3.54, STONE)
        for j in range(6):
            block(side*(6.5+j*1.75), .24, 5.99, 1.65, .96, 1.42,
                  ("#416036", "#4c7138")[j % 2])
        for j in range(9):
            block(side * 3.32, 1.5+j*1.23, 4.946, 1.82, .022, .04, "#ae9f88")
    block(0, 12.95, 0, 10.87, .48, 10.55, LINTEL)
    block(0, 5.65, 5.01, 3.61, 10.68, .16, "#203343")
    for j in range(-2, 3):
        block(.72*j, 6.77, 5.13, .072, 8.45, .13, "#bb965f")
    for j in range(8):
        block(0, 2.61+j*1.17, 5.13, 3.41, .075, .09, BRONZE)
    block(0, 2.65, 5.34, 4.61, .21, 1.38, LINTEL)
    block(0, 1.5, 5.14, .082, 2.24, .14, BRONZE)
    # Star chart in bronze above the doors.
    stars = [(-2, 11.89), (-1.17, 11.57), (-.8, 12.14), (0, 11.8),
             (.62, 12.19), (1.29, 11.57), (2, 12.07)]
    for i, (u, h) in enumerate(stars):
        s.beam((x+u, h, z+4.92), (x+u, h, z+5.12), .145 if i == 3 else .095, BRONZE)
        if i:
            a, b = stars[i-1]
            s.beam((x+a, b, z+5), (x+u, h, z+5), .026, BRONZE, 4)
    for i in range(4):
        block(0, -.075+.093*i, 6.7-.35*i, 5.42, .31, 3.66-.7*i, STONE if i % 2 else LINTEL)
    block(0, -.22, 12.87, 4.4, .26, 8.84, "#d0be9d")
    for h, r, thickness, tint in [(13.35, 5.12, .48, INK), (13.72, 4.96, .31, "#b5c3c5"),
                                  (13.95, 5.08, .19, "#ecf0ed")]:
        s.cylinder((x, h, z), r, thickness, tint, 32)
    dome(s, x, z, 14.02, 4.92)


def fieldhouse(s) -> None:
    """Three levels of brick piers, a barrel vault and a lower west annex."""
    x, z = -787.19, -8343.63
    yaw = -.0066

    def pt(u, h, v):
        return (x+cos(yaw)*u-sin(yaw)*v, h, z+cos(yaw)*v+sin(yaw)*u)

    def block(u, h, v, w, height, depth, color, solid=False):
        s.box(pt(u, h, v), (w, height, depth), color, yaw, solid)

    block(0, 6.8, 0, 102.9, 14.4, 63.17, RED, True)
    block(-66.88, 5.9, .28, 31.48, 12.71, 56.26, DARK_RED, True)
    block(-67.15, 12.25, .28, 31.59, .49, 56.84, STONE)
    block(-67.15, 12.49, .28, 31.31, .12, 56.2, "#76818b")
    block(0, .34, 0, 103.23, 1.4, 63.49, "#b5957d")
    block(0, 4.21, 0, 103.4, .29, 63.65, LINTEL)
    block(0, 13.85, 0, 103.42, .53, 63.65, STONE)

    # Curved metal shell. Clerestory rises out of the lower side roofs.
    def roof(v):
        return 16.3 + 10.85 * (1 - (v / 25.4)**2)

    for side in (-1, 1):
        block(0, 15.02, side*25.12, 102.9, 2.63, .53, GLASS)
        block(0, 16.23, side*25.19, 103.1, .21, .62, STONE)
        for j in range(27):
            block((j-13)*3.925, 15.04, side*25.43, .15, 2.16, .16, "#c6c6b3")
        block(-82.67, 7.84, side*13.51, .26, 5.56, 23.79, GLASS)
        for j in range(11):
            block(-82.92, 7.86, side*(2.23+j*2.28), .36, 6.06, .31, RED)

    for j in range(24):
        a, b = 25.4*(j/12-1), 25.4*((j+1)/12-1)
        lo, hi = roof(a), roof(b)
        s.face([pt(-51.48, lo, a), pt(51.48, lo, a), pt(51.48, hi, b), pt(-51.48, hi, b)],
               ("#8a999f", "#8f9da1", "#95a1a6")[j % 3])
        for side in (-1, 1):
            u = side*51.45
            s.face([pt(u, 13.95, a), pt(u, lo, a), pt(u, hi, b), pt(u, 13.95, b)], RED)
            s.beam(pt(u, lo+.08, a), pt(u, hi+.08, b), .31, LINTEL, 5)
        for rib in range(-5, 6):
            u = 8.52*rib
            s.beam(pt(u, lo, a), pt(u, hi, b), .106, "#c2cccd", 4)

    for side in (-1, 1):
        # End walls with vertical ribbons of blue-gray glass under the eaves.
        for i in range(-5, 6):
            v = i*4.39
            height = roof(abs(v)+1.8)-6.78
            block(51.72*side, 5.19+height/2, v, .12, height, 3.19, GLASS)
            block(51.86*side, 5.12, v, .48, .22, 3.54, LINTEL)
            for q in (-1, 1):
                block(51.81*side, 5.19+height/2, v+.57*q, .15, height, .09, "#b49d7d")
            for k in range(1, int(height/1.51)+1):
                block(51.84*side, 5.17+k*1.51, v, .12, .077, 3.23, "#b49d7d")

        for i in range(-6, 7):
            u = i*7.85
            v = side*31.66
            block(u, 7, v, .96, 14.83, 1.12, DARK_RED)
            block(u, 7.12, v+side*.19, .67, 14.94, 1.02, "#a8553b")
            block(u, 14.6, v, 1.13, .29, 1.39, STONE)
        for i in range(12):
            u = (i-5.5)*7.85
            # Tall side windows with segmental lintels, inset panes and limestone keys.
            v = 31.73*side
            for k in range(-2, 3):
                height = 6.18 + sqrt(8.41 - (k*1.14)**2) * .55
                block(u+k*1.14, 5.12+height/2, v, 1.06, height, .13,
                      ("#395064", "#496374", "#3d5c72")[(i+k) % 3])
            for k in range(10):
                left, right = (k-5)*.57, (k-4)*.57
                def head(offset):
                    return pt(u+offset, 11.34+sqrt(8.41-offset**2)*.55, v+side*.08)
                s.beam(head(left), head(right), .19, STONE if k in (4, 5) else DARK_RED, 5)
            for h in (5, 6.92, 8.97, 11.26):
                block(u, h, v+side*.1, 5.96, .12, .22, LINTEL if h == 5 else INK)
            block(u, 1.83, v, 5.25, 3.6, .18, INK)
            for k in range(-2, 3):
                block(u+k*1.04, 1.76, v+.15*side, .96, 3.32, .16, "#375466")
                block(u+k*1.04, 1.05, v+.26*side, .76, .074, .11, "#dbbb91")
            block(u, 3.6, v+.52*side, 5.61, .32, 1.46, LINTEL)
        for j in range(5):
            u = -79.7+j*6.27
            block(u, 7.74, .28+side*28.18, 4.88, 5.55, .16, GLASS)
            for dx in (-1.23, 0, 1.23):
                block(u+dx, 7.74, .28+side*28.31, .12, 5.6, .22, STONE)

    # Broad entry canopy and abstract circular medallion in warm copper.
    block(0, 3.84, 33.3, 31.9, .38, 3.74, INK)
    block(0, 4.06, 35.16, 32.18, .42, .22, "#cc793f")
    for u in (-15.7, -7.85, 0, 7.85, 15.7):
        block(u, 1.6, 34.68, .38, 4, .38, INK)
    for v, radius, tint in ((32.33, 1.96, LINTEL), (32.51, 1.79, INK), (32.68, 1.34, "#d6793e")):
        s.beam(pt(0, 9, v-.27), pt(0, 9, v), radius, tint, 28)
    for k in range(-1, 2):
        s.beam(pt(-1.08, 9+k*.65, 32.73), pt(1.08, 9+k*.65, 32.73), .07, INK, 5)


def build(s) -> None:
    observatory(s)
    fieldhouse(s)
