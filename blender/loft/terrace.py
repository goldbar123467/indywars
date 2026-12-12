"""A pair of reclining teak daybeds overlooking the south terrace."""

from math import copysign, cos, pi, sin, tau

from kit import box, col, cyl, mat, mesh, rod


def _pad(x, y, z, width, depth, thickness, angle, fabric):
    """Rounded upholstered pad reclining around the transverse axis."""
    c, s = cos(angle), sin(angle)

    def place(u, v, w):
        return x + u, y + c * v - s * w, z + s * v + c * w

    def rounded(t):
        return copysign(abs(t) ** .24, t)

    verts, faces = [], []
    for i, (level, scale) in enumerate(((-1, .90), (-.73, .985), (0, 1), (.73, .985), (1, .90))):
        for j in range(24):
            a = j * tau / 24
            verts.append(place(width * scale * rounded(cos(a)) / 2,
                               thickness * level / 2, depth * scale * rounded(sin(a)) / 2))
            if i:
                k, m = 24 * i + j, 24 * i + (j + 1) % 24
                faces.append((k - 24, k, m, m - 24))
    faces.extend((tuple(range(24)), tuple(range(119, 95, -1))))
    mesh("SunPad", verts, faces, fabric, smooth=True)


def build():
    timber = mat("OiledTeak", "#a16b44", .45)
    metal = mat("TerraceBronze", "#594237", .33, .69)
    flax = mat("TerraceLinen", "#f7e9d6", .91)
    sea = mat("TerraceStripe", "#1c5657", .8)
    stone = mat("TerraceTerrazzo", "#e4cdb3", .49)
    spice = mat("Persimmon", "#da6a36", .6)
    for x in (4.24, 6.31):
        for side in (-1, 1):
            u = x + side * .449
            box("TeakFrame", (u, .244, 11.525), (.071, .139, 2.16), timber, .012, segments=1)
            for z in (10.69, 12.36):
                box("ChaiseFoot", (u, .093, z), (.07, .186, .089), metal)
            rod("Recline", (u, .314, 11.264), (u, .835, 10.526), .038, timber, n=8)
            rod("Support", (u, .29, 10.629), (u, .706, 10.704), .017, metal, n=8)
        for j in range(17):
            box("TeakSlat", (x, .286, 10.519 + j * .126), (.835, .051, .104), timber)
        _pad(x, .389, 11.94, .89, 1.27, .155, 0, flax)
        _pad(x, .642, 10.923, .865, .947, .151, .615, flax)
        _pad(x, .883, 10.791, .673, .251, .128, .615, sea)
        # A woven runner hangs over the foot of each lounger.
        box("Runner", (x, .476, 12.223), (.989, .024, .468), sea, .01, segments=1)
        for side in (-1, 1):
            box("Runner", (x + side * .485, .364, 12.223), (.019, .228, .468), sea)
            for offset in (.154, .183):
                box("RunnerStripe", (x, .489, 12.223 + side * offset), (.99, .003, .013), flax)
        col("Sunbed", (x, .227, 11.525), (.958, .454, 2.159))
        col("Headrest", (x, .658, 10.798), (.898, .413, .54))

    x, z = 5.275, 11.235
    cyl("Pedestal", (x, .145, z), .258, .29, stone, top=.17)
    cyl("Pedestal", (x, .383, z), .17, .187, stone, top=.253)
    cyl("Tray", (x, .499, z), .369, .052, metal, n=32)
    cyl("TrayInset", (x, .527, z), .338, .007, timber, n=32)
    col("TerraceTable", (x, .263, z), (.637, .526, .637))
    for side in (-1, 1):
        u = x + side * .14
        cyl("Tumbler", (u, .608, z - .109), .047, .155, flax, n=12, top=.055)
        cyl("Juice", (u, .686, z - .109), .047, .003, spice, n=12)
        rod("Straw", (u, .686, z - .109), (u + .036, .768, z - .123), .004, sea, n=6)
    for y, h, color in ((.535, .009, spice), (.552, .025, flax), (.568, .007, spice)):
        box("SummerRead", (x, y, z + .102), (.231, h, .164), color, yaw=-.22)
    box("CoverBand", (x, .573, z + .102), (.209, .003, .044), flax, yaw=-.22)
