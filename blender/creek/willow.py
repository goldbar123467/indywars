"""Creek willow. Positions are Blender XYZ metres with the root at the origin."""

from math import cos, pi, sin, tau
from random import Random


# Eight low scaffolds frame gaps to the trunk. Four steeper leaders break up
# the skyline. Angle, reach, crown height, skirt clearance, sideways sweep.
BOUGHS = (
    (0.08, 3.58, 6.30, 1.10, 0.28),
    (0.82, 3.07, 6.93, 2.43, -0.13),
    (1.56, 3.81, 5.64, 0.77, -0.35),
    (2.23, 3.54, 6.51, 1.63, 0.16),
    (3.14, 3.73, 5.99, 0.88, 0.29),
    (3.79, 3.70, 6.86, 1.18, -0.32),
    (4.76, 2.95, 6.04, 2.63, 0.22),
    (5.37, 3.49, 5.33, 0.75, -0.26),
    (0.42, 2.27, 7.97, 3.29, 0.17),
    (1.92, 2.11, 7.61, 3.86, -0.07),
    (3.54, 2.59, 8.30, 3.47, 0.19),
    (5.01, 2.41, 7.48, 2.91, 0.33),
)


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def trunk(mesh, low):
    spine = [(0, 0, 0), (0.12, 0, 0.48), (0.39, -0.12, 1.52),
             (0.27, -0.04, 2.16), (-0.16, 0.19, 3.23), (-0.21, 0.09, 3.82),
             (-0.50, 0.17, 4.83), (-0.33, 0.18, 5.50)]
    radii = [0.62, 0.46, 0.34, 0.38, 0.30, 0.29, 0.23, 0.16]
    if low:
        ids = (0, 2, 4, 6, 7)
        mesh.tube([spine[i] for i in ids], [radii[i] for i in ids], "#584438", 5)
    else:
        mesh.tube(spine, radii, ["#42332f", "#655045", "#735543", "#664736",
                                "#53413a", "#554038", "#43362d", "#392f27"], 11)
        for i in range(9):
            a = tau * i / 9
            r = 1.13 + 0.26 * sin(17 * a)
            mesh.tube([(r * cos(a), r * sin(a), 0.055),
                       (0.63 * cos(a + 0.15), 0.63 * sin(a + 0.15), 0.13),
                       (0.16 + 0.36 * cos(a), 0.36 * sin(a), 0.50),
                       (0.27, -0.06, 0.95 + 0.31 * cos(3 * a))],
                      [0.043, 0.18, 0.155, 0.08],
                      ["#3c3326", "#564535", "#775841", "#715141"], 5)
    return spine


def lance(mesh, start, end, spread, normal, side, color, rng):
    """Attach a pointed leaf to a hanging switch, alternating the phyllotaxis."""
    x, y, z = lerp(start, end, rng.uniform(0.04, 0.96))
    reach = side * rng.uniform(0.13, 0.42)
    depth = rng.uniform(-0.11, 0.26)
    drop = rng.uniform(0.23, 0.58)
    dx = reach * spread[0] + depth * normal[0] + 0.075
    dy = reach * spread[1] + depth * normal[1]
    half = rng.uniform(0.035, 0.085)
    flanks = [(x + dx * 0.49 + sign * half * spread[0],
               y + dy * 0.49 + sign * half * spread[1],
               z - drop * 0.33 + sign * half * side * 0.75) for sign in (-1, 1)]
    tip = lerp(color, (205, 222, 95), rng.uniform(0.08, 0.56))
    mesh.quad((x, y, z), flanks[0], (x + dx, y + dy, z - drop), flanks[1],
              [color, color, tip, lerp(color, tip, 0.48)])


def fountain(mesh, index, fork, low):
    angle, reach, crest, clearance, sweep = BOUGHS[index]
    normal = cos(angle), sin(angle)
    spread = -normal[1], normal[0]
    top = index >= 8

    def point(r, w, z):
        return (r * normal[0] + w * spread[0] - 0.22,
                r * normal[1] + w * spread[1] + 0.09, z)

    radius = 0.18 if top else 0.84
    source = point(radius, 0, crest - 1.02)
    elbow = point(radius * 0.68, -sweep, (fork[2] + source[2]) * 0.5)
    if low:
        mesh.tube([fork, elbow, source], [0.20, 0.13, 0.065], "#503a30", 3)
    else:
        knee = lerp(fork, elbow, 0.55)
        mesh.tube([fork, (knee[0] + 0.13, knee[1] - 0.08, knee[2]), elbow,
                   point(radius * 0.72, -0.41 * sweep, source[2] - 0.51), source],
                  [0.19, 0.155, 0.13, 0.093, 0.053], "#604737", 5)
        for side in (-1, 1):
            mesh.tube([elbow, point(radius + 0.25, side * 0.39, source[2] - 0.06),
                       point(radius + 0.94, side * 0.67, crest - 0.46)],
                      [0.089, 0.059, 0.017], "#54402f", 3)

    for j in range(9):
        # Independent seeds preserve the same major strands in the distant mesh.
        if low and (j % 2 or (top and j == 8)):
            continue
        rng = Random(19103 + index * 107 + j)
        across = (j - 4) * 0.25
        edge = across ** 2
        depth = rng.uniform(-0.59, 0.38)
        run = reach + depth - edge * 0.41
        high = crest + rng.uniform(-0.18, 0.23) - edge * 0.36
        tail = clearance + rng.uniform(-0.26, 1.05) + edge * 0.50
        width = rng.uniform(0.80, 1.15) * (0.47 if low else 0.24)
        waviness = rng.uniform(-0.14, 0.17)
        gold = rng.uniform(0.0, 0.7) + 0.18 * top + depth * 0.17
        light = lerp((92, 142, 62), (184, 201, 73), gold)
        mid = lerp((37, 96, 68), (108, 151, 58), gold)
        new = lerp((84, 133, 64), (169, 190, 76), gold)
        colors = [(48, 88, 52), light, light, lerp(light, mid, 0.49),
                  mid, lerp(mid, new, 0.17), lerp(mid, new, 0.68), new]
        sections = [0, 2, 4, 6, 7] if low else range(8)
        centers = []
        last = None
        for k in sections:
            t = (0.0, 0.16, 0.33, 0.45, 0.58, 0.76, 0.9, 1.0)[k]
            curve = sin(min(t / 0.58, 1.0) * pi * 0.5)
            fall = max(0.0, (t - 0.33) / 0.67)
            z = high - (high - tail) * fall ** 1.55
            if k < 2:
                z = source[2] + (high - source[2]) * sin(5.55 * t)
            r = radius + (run - radius) * curve + waviness * sin(9 * t)
            w = (1.24 * across + sweep) * curve + waviness * sin(11 * t)
            x, y, _ = point(r, w, z)
            center = x + 0.41 * fall ** 2, y - 0.11 * fall, z
            centers.append(center)
            if k == 7:
                mesh.tri(*last, center, [last_color, last_color, new])
                continue
            half = width * (0.22, 1.13, 1.31, 1.16, 0.84, 0.59, 0.37)[k]
            tilt = across * 0.54 + rng.uniform(-0.33, 0.33)
            row = [(center[0] + side * half * (spread[0] + normal[0] * tilt),
                    center[1] + side * half * (spread[1] + normal[1] * tilt),
                    z + side * half * rng.uniform(-0.63, 0.63)) for side in (-1, 1)]
            if last:
                mesh.quad(*last, *reversed(row),
                          [last_color, last_color, colors[k], colors[k]])
            last, last_color = row, colors[k]
        if not low:
            for i in range(15 + int(j % 3 != 1)):
                k = 1 + i % 6
                lance(mesh, centers[k], centers[k + 1], spread, normal,
                      (-1) ** (i // 6 + k), colors[k], rng)


def build(mesh, low: bool) -> None:
    spine = trunk(mesh, low)
    for i, start in enumerate((3, 4, 3, 4, 3, 4, 3, 3, 7, 6, 7, 6)):
        fountain(mesh, i, spine[start], low)
