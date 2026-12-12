"""Private suite in loft-local metres. Positive Z points toward the terrace."""
from math import cos, pi, sin

from kit import ball, box, col, cyl, mat, mesh, rod


def _power(t, p):
    return abs(t) ** p * (-1 if t < 0 else 1)


def _vessel(x, z, y, rx, rz, height, stone):
    """Hollow ceramic shell with a rolled lip, sloping inner wall and flat base."""
    sections = [(0.72, 0), (0.84, 0.08), (1, 0.92), (0.99, 1),
                (0.915, 1), (0.90, 0.94), (0.77, 0.29), (0.62, 0.2)]
    verts, faces = [], []
    n = 32
    for row, (scale, h) in enumerate(sections):
        for j in range(n):
            t = 2 * pi * j / n
            verts.append((x + rx * scale * _power(cos(t), 0.72), y + height * h,
                          z + rz * scale * _power(sin(t), 0.72)))
            if row:
                a, b = n * (row - 1) + j, n * (row - 1) + (j + 1) % n
                faces.append((a, a + n, b + n, b))
    faces.extend([tuple(range(n)), tuple(range(len(verts) - 1, len(verts) - n - 1, -1))])
    mesh('Porcelain', verts, faces, stone, smooth=True)


def _quilt(start, end, height, color, fall):
    """A weighted fabric surface curling over both sides of the mattress."""
    verts, faces = [], []
    nx, nz = 17, 37
    for i in range(nx):
        x = start + i * (end - start) / (nx - 1)
        for j in range(nz):
            u = (j - (nz - 1) / 2) / 14
            edge = max(abs(u) - 0.89, 0)
            wave = 0.014 * sin(16 * x + 4 * u) + 0.011 * cos(9 * x - 13 * u)
            side = abs(u) - 2.18 * edge ** 2 + 0.8 * edge ** 3
            y = height + wave - fall * (edge / 0.4) ** 1.5
            verts.append((x + 0.022 * sin(7 * u + x), y,
                          5.65 + (1 if u >= 0 else -1) * (side + wave * edge)))
            if i and j:
                a = i * nz + j
                faces.append((a - nz - 1, a - nz, a, a - 1))
    mesh('WovenCover', verts, faces, color, smooth=True)


def _bed(walnut, brass, opal, linen, stone, moss, ink):
    # Bookmatched wall panels bracket a full-width channel upholstered headboard.
    box('BedWall', (3.835, 1.97, 5.65), (0.07, 3.94, 4.7), walnut)
    for sign in (-1, 1):
        for i in range(14):
            box('Reed', (3.89, 1.96, 5.65 + sign * (1.37 + i * 0.071)),
                (0.055, 3.92, 0.045), walnut)
        box('Cove', (3.91, 2.53, 5.65 + sign * 1.31), (0.024, 2.81, 0.024), opal)
    for j in range(12):
        box('Headboard', (3.98, 0.765, 4.44 + j * 0.22), (0.21, 1.41, 0.217),
            '#ac8d74', 0.05)
    box('Rug', (5.62, 0.016, 5.65), (3.49, 0.032, 3.85), '#92796a', 0.014)
    for i in range(4):
        box('Selvedge', (7.09 + i * 0.06, 0.033, 5.65), (0.019, 0.002, 3.82), linen)
    box('BedPlinth', (5.17, 0.14, 5.65), (1.88, 0.25, 1.61), ink, 0.05)
    box('FloatingRail', (5.20, 0.285, 5.65), (2.37, 0.19, 2.12), walnut, 0.062)
    box('Mattress', (5.20, 0.505, 5.65), (2.19, 0.285, 1.97), linen, 0.115, segments=4)
    col('King', (5.14, 0.34, 5.65), (2.5, 0.68, 2.16))
    for side in (-1, 1):
        for layer in range(2):
            box('Pillow', (4.34 + 0.07 * layer, 0.73 + layer * 0.14, 5.65 + side * 0.47),
                (0.55, 0.20, 0.86), linen, 0.095, yaw=side * 0.09, segments=4)
        box('Velvet', (4.74, 0.823, 5.65 + side * 0.36), (0.25, 0.39, 0.65),
            moss, 0.118, yaw=side * -0.13, segments=4)
        z = 5.65 + side * 1.61
        cyl('Pedestal', (4.36, 0.26, z), 0.224, 0.46, walnut, 24, 0.185)
        cyl('Marble', (4.36, 0.526, z), 0.345, 0.075, stone, 32)
        col('Nightstand', (4.36, 0.28, z), (0.56, 0.56, 0.56))
        for j, color in enumerate([ink, linen, moss]):
            box('Folio', (4.38, 0.586 + j * 0.044, z), (0.18, 0.043, 0.25),
                color, 0.005, yaw=0.2 * j)
        cyl('Suspension', (4.38, 2.87, z), 0.011, 2.16, brass, 8)
        cyl('Socket', (4.38, 1.84, z), 0.05, 0.19, brass)
        ball('Pendant', (4.38, 1.617, z), (0.323, 0.34, 0.323), opal)
        cyl('Shade', (4.38, 1.709, z), 0.258, 0.102, brass, 32, 0.126)
    _quilt(4.69, 6.30, 0.708, linen, 0.29)
    _quilt(5.59, 6.15, 0.748, moss, 0.35)
    # Inlaid lunar medallion with a staggered brass horizon.
    for r, x, color in [(0.79, 3.90, brass), (0.755, 3.928, ink), (0.46, 3.96, '#bb674c')]:
        rod('Moon', (x, 2.57, 5.65), (x + 0.033, 2.57, 5.65), r, color, 48)
    for j in range(7):
        box('Inlay', (4.008, 2.12 + j * 0.07, 5.65), (0.013, 0.023, 1.1 + 0.047 * j), brass)


def _closet(walnut, brass, opal, ink):
    # Pocket door left open, with a 1.55 m clear entry into the bath.
    box('Partition', (7.175, 1.975, -0.6), (3.65, 3.95, 0.14), '#dacbb9')
    col('BathWall', (7.175, 1.975, -0.6), (3.65, 3.95, 0.14))
    box('Lintel', (4.575, 3.30, -0.6), (1.55, 1.30, 0.14), '#dacbb9')
    for x in (3.828, 5.333):
        box('Jamb', (x, 1.33, -0.6), (0.05, 2.66, 0.18), walnut)
    box('Wardrobe', (7.105, 1.50, -0.223), (3.42, 3.0, 0.597), ink)
    col('Wardrobe', (7.105, 1.50, -0.22), (3.42, 3.0, 0.68))
    for i in range(6):
        x = 5.68 + i * 0.57
        box('WardrobeDoor', (x, 1.528, 0.094), (0.562, 2.89, 0.047), walnut, 0.009)
        box('Pull', (x + (0.223 if i % 2 == 0 else -0.223), 1.27, 0.16),
            (0.019, 1.07, 0.08), brass, 0.006)
    box('Cornice', (7.105, 3.02, -0.20), (3.46, 0.056, 0.65), walnut)
    box('LED', (7.105, 3.064, -0.19), (3.37, 0.032, 0.46), opal)


def _bath(walnut, brass, opal, linen, stone, moss, ink):
    mirror = mat('PewterMirror', '#b6c6c4', 0.13, 0.48)
    crystal = mat('ReededGlass', '#8ab8b8', 0.18, 0.0, alpha=0.25)
    box('Grout', (6.35, 0.01, -2.30), (5.13, 0.02, 3.26), '#938779')
    for i in range(6):
        for j in range(4):
            box('StoneTile', (4.215 + i * 0.854, 0.024, -3.52 + j * 0.812),
                (0.848, 0.012, 0.806), stone)
    box('Cabinet', (5.36, 0.528, -3.57), (2.42, 0.49, 0.626), walnut, 0.024)
    box('Worktop', (5.36, 0.798, -3.57), (2.51, 0.068, 0.70), stone, 0.018)
    col('Vanity', (5.36, 0.50, -3.57), (2.51, 1.0, 0.70))
    for x in (4.76, 5.96):
        _vessel(x, -3.50, 0.831, 0.319, 0.207, 0.155, linen)
        box('Drawer', (x, 0.528, -3.244), (1.183, 0.456, 0.037), walnut, 0.01)
        box('DrawerPull', (x, 0.69, -3.212), (0.48, 0.016, 0.032), brass)
        rod('Tap', (x, 1.142, -3.93), (x, 1.142, -3.53), 0.018, brass)
        cyl('TapEnd', (x, 1.11, -3.53), 0.018, 0.09, brass)
        for r, z, color in [(0.53, -3.915, opal), (0.509, -3.89, brass), (0.49, -3.86, mirror)]:
            rod('Halo', (x, 1.806, z), (x, 1.806, z + 0.028), r, color, 40)
    # Walk-in shower with a fixed side panel and an open western entrance.
    box('ShowerScreen', (8.08, 1.31, -2.528), (1.66, 2.56, 0.022), crystal)
    col('ShowerScreen', (8.08, 1.31, -2.528), (1.66, 2.56, 0.055))
    for x in (7.25, 8.91):
        cyl('BrassPost', (x, 1.31, -2.528), 0.017, 2.56, brass, 8)
    cyl('RainStem', (8.06, 3.17, -3.217), 0.022, 1.56, brass)
    cyl('RainHead', (8.06, 2.39, -3.217), 0.231, 0.042, brass, 32)
    box('Drain', (8.06, 0.035, -3.78), (1.09, 0.012, 0.055), ink)
    for x in (7.88, 8.23):
        rod('Dial', (x, 1.05, -3.94), (x, 1.05, -3.819), 0.062, brass)
    _vessel(7.82, -1.571, 0.032, 0.97, 0.482, 0.614, linen)
    col('BathTub', (7.82, 0.346, -1.571), (1.84, 0.64, 0.86))
    cyl('BathTap', (7.85, 0.44, -0.887), 0.035, 0.84, brass)
    rod('BathSpout', (7.85, 0.86, -0.887), (7.85, 0.86, -1.34), 0.028, brass)
    # Wall-hung toilet and towel rail.
    ball('WC', (5.907, 0.327, -1.059), (0.451, 0.33, 0.674), linen)
    box('Lid', (5.907, 0.492, -1.059), (0.419, 0.058, 0.613), linen, 0.029)
    box('FlushPlate', (5.907, 1.03, -0.69), (0.245, 0.16, 0.034), brass)
    col('WC', (5.907, 0.265, -1.059), (0.44, 0.53, 0.673))
    rod('Rail', (3.931, 1.329, -2.598), (3.931, 1.329, -1.197), 0.017, brass)
    for z, color in [(-1.59, moss), (-2.206, linen)]:
        box('Towel', (3.937, 0.992, z), (0.074, 0.734, 0.51), color, 0.034)


def build() -> None:
    walnut = mat('SmokedWalnut', '#64412f', 0.49)
    brass = mat('Champagne', '#c99c60', 0.31, 0.71)
    opal = mat('EMIS_Suite', '#ffca8d', glow=2.1)
    linen = mat('Pearl', '#f8efdc', 0.72)
    stone = mat('AlmondStone', '#d6c3ad', 0.38)
    moss = mat('Alpine', '#3c625c', 0.86)
    ink = mat('Ink', '#282525', 0.58)
    _bed(walnut, brass, opal, linen, stone, moss, ink)
    _closet(walnut, brass, opal, ink)
    _bath(walnut, brass, opal, linen, stone, moss, ink)
