"""Window planting, deterministic in loft-local metres."""
from math import cos, pi, sin
from random import Random

from kit import col, cyl, mat, mesh, rod


def _planter(x, z, ceramic, soil, brass, radius):
    cyl('Foot', (x, 0.038, z), radius * 0.75, 0.076, brass, 24)
    cyl('Stoneware', (x, 0.327, z), radius * 0.79, 0.53, ceramic, 28, radius)
    cyl('Lip', (x, 0.593, z), radius * 1.025, 0.038, ceramic, 28)
    cyl('Soil', (x, 0.616, z), radius * 0.923, 0.016, soil, 24)
    col('Planter', (x, 0.305, z), (1.78 * radius, 0.61, 1.78 * radius))


def _blade(origin, angle, reach, rise, width, arch, color, steps=6):
    dx, dz = cos(angle), sin(angle)
    x, y, z = origin
    verts, faces = [], []
    for i in range(steps + 1):
        t = i / steps
        w = width * (0.018 + sin(pi * t) ** 0.72)
        h = y + t * rise + arch * sin(pi * t)
        for s in (-1, 0, 1):
            verts.append((x + reach * t * dx - s * w * dz,
                          h + w * (0.27 * abs(s) + 0.48 * s * (t - 0.5)),
                          z + reach * t * dz + s * w * dx))
        if i:
            for a in (3 * i - 3, 3 * i - 2):
                face = (a, a + 1, a + 4, a + 3)
                faces.append(face)
    mesh('Leaf', verts, faces, color, smooth=False)
    # Give the underside independent vertices and outward-facing normals.
    mesh('Leaf back', verts, [f[::-1] for f in faces], color, smooth=False)


def _strelitzia(x, z, scale, palette, rng):
    for j in range(14):
        t = j / 13
        a = j * 2.39996 + x
        spread = (0.27 - 0.21 * t) * scale
        start = (x + 0.065 * cos(a), 0.615, z + 0.065 * sin(a))
        base = (x + spread * cos(a), 0.62 + scale * (0.37 + t * 0.99),
                z + spread * sin(a))
        rod('Stem', start, base, 0.014 * scale, palette[1], 6)
        _blade(base, a, scale * (0.58 - t * 0.33), scale * (t - 0.11),
               scale * rng.uniform(0.122, 0.198), 0.185 * scale, palette[j % 4])


def _olive(x, z, palette, bark, rng):
    fork = (x - 0.08, 1.38, z + 0.04)
    rod('OliveTrunk', (x, 0.60, z), fork, 0.043, bark, 9)
    for i in range(10):
        a = i * 2.39996
        r = rng.uniform(0.28, 0.59)
        elbow = (x + cos(a) * r * 0.71, 1.57 + 0.082 * i, z + sin(a) * r * 0.70)
        rod('OliveLimb', fork, elbow, 0.019, bark, 6)
        for side in (-1, 1):
            b = a + side * 0.82
            tip = (elbow[0] + 0.22 * cos(b), elbow[1] + rng.uniform(0.28, 0.53),
                   elbow[2] + 0.22 * sin(b))
            rod('Twig', elbow, tip, 0.009, bark, 5)
            for j in range(10):
                t = (j + 1) / 10
                origin = tuple(v + t * (w - v) for v, w in zip(elbow, tip))
                _blade(origin, b + j * 2.40, rng.uniform(0.107, 0.178),
                       rng.uniform(-0.053, 0.118), 0.034, 0.029, rng.choice(palette), 3)


def build() -> None:
    rng = Random(317)
    soil = mat('Loam', '#302620')
    brass = mat('PlanterMetal', '#b8905b', 0.33, 0.62)
    stone = mat('Chalk', '#e3d4ba', 0.74)
    dark = mat('Basalt', '#3e3933', 0.64)
    bark = mat('OliveBark', '#6d503a')
    green = [mat('Palm' + str(i), c, 0.42) for i, c in enumerate(
        ('#254d3f', '#517948', '#33654b', '#71964d'))]
    sage = [mat('Olive' + str(i), c) for i, c in enumerate(
        ('#7f9365', '#556947', '#a8b084'))]
    for x, z, scale, ceramic in [(-7.9, 1.4, 1.07, stone), (-8.0, 8.5, 0.86, dark)]:
        _planter(x, z, ceramic, soil, brass, 0.33 * scale)
        _strelitzia(x, z, scale, green, rng)
    _planter(2.9, 8.35, stone, soil, brass, 0.373)
    _olive(2.9, 8.35, sage, bark, rng)
