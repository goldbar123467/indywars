"""Silver maple with ascending leaders, bowed side shoots and silver-backed sprays."""

from math import cos, sin, tau
from random import Random

from mathutils import Vector

UP = Vector((0, 0, 1))
SHADE = (29, 69, 56)
GREEN = (65, 122, 61)
SUN = (156, 184, 77)
SILVER = (147, 178, 133)
BARK = (99, 81, 67)


def radial(angle: float) -> Vector:
    return Vector((cos(angle), sin(angle), 0))


def blend(a: tuple, b: tuple, amount: float) -> tuple:
    t = max(0.0, min(1.0, amount))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def spray(mesh, start, angle, length, tilt, base, light, rng):
    """Two hooked blades in a shallow V, catching light on opposite faces."""
    along = radial(angle)
    side = UP.cross(along)
    stem = (along + UP * tilt) * length
    wing = (side + UP * rng.uniform(-0.85, 0.85)) * length
    mid = start + 0.49 * stem + UP * (0.16 * length)
    color = blend(light, SILVER, 0.55) if rng.random() < 0.21 else light
    left = start + stem - wing * 0.45
    right = start + stem * rng.uniform(0.67, 1.09) + wing * 0.48
    mesh.face([start, left, mid], [base, color, light])
    mesh.face([start, mid, right], [base, light, blend(color, SUN, 0.19)])


def plume(mesh, center, angle, size, tilt, value, rng, low):
    """Irregular overlapping foliage, each with its own pitched sunlit ridge."""
    axis = radial(angle)
    side = UP.cross(axis)
    ridge = center - axis * (size * 0.17) + UP * (size * (0.65 if low else 0.46))
    shadow = center - UP * (size * (0.47 if low else 0.34))
    dark = blend(SHADE, GREEN, value * 0.65)
    fresh = blend(GREEN, SUN, value)
    under = blend(SHADE, SILVER, 0.09 + 0.18 * value)
    rim = []
    count = 8
    for i in range(count):
        a = tau * (i + rng.uniform(-0.22, 0.22)) / count
        r = rng.uniform(0.98, 1.22) if i % 2 == 0 else rng.uniform(0.59, 0.87)
        x = cos(a) * r
        y = sin(a) * r * 0.91
        z = x * tilt + rng.uniform(-0.32, 0.32)
        point = center + size * (axis * x + side * y + UP * z)
        green = blend(dark, fresh, 0.55 + z * 0.42 + rng.uniform(-0.21, 0.23))
        rim.append((point, green))
    for i, (p, color) in enumerate(rim):
        q, other = rim[i - 1]
        mesh.face([ridge, q, p], [fresh, other, color])
        mesh.face([shadow, p, q], [dark, blend(color, under, 0.53), under])
    if low:
        return
    for i, (p, color) in enumerate(rim):
        outward = angle + tau * i / count + rng.uniform(-0.44, 0.44)
        bright = blend(fresh, SUN, rng.uniform(0.08, 0.48))
        spray(mesh, p.lerp(center, 0.09), outward, size * rng.uniform(0.33, 0.66),
              rng.uniform(-0.96, 0.47), color, bright, rng)
        if i % 2 == 0:
            start = p.lerp(ridge, rng.uniform(0.52, 0.91))
            spray(mesh, start, outward + 0.58, size * rng.uniform(0.32, 0.60),
                  rng.uniform(0.09, 0.82), color, bright, rng)
        elif i in (1, 5):
            spray(mesh, p.lerp(shadow, 0.58), outward, size * rng.uniform(0.31, 0.48),
                  rng.uniform(-1.15, -0.62), dark, blend(under, SILVER, 0.41), rng)


def terminal(mesh, point, angle, size, seed, low):
    rng = Random(seed)
    value = (point.z - 4.5) / 7 + rng.uniform(-0.07, 0.11)
    if low:
        plume(mesh, point, angle, 1.69 * size, -0.16, value, rng, True)
        return
    # Feather a central upright flush with four cascading sprays.
    plume(mesh, point + UP * (size * 0.31), angle, size, 0.21, value + 0.12, rng, False)
    for i in range(4):
        a = angle + i * tau / 4 + rng.uniform(-0.43, 0.43)
        offset = radial(a) * rng.uniform(0.61, 0.98) + UP * rng.uniform(-0.4, 0.24)
        end = point + size * offset
        if i != 2:
            mesh.branch([point, end], [0.032, 0.009], BARK, sides=3)
        plume(mesh, end, a, size * rng.uniform(0.68, 0.94), rng.uniform(-0.61, 0.14),
              value + rng.uniform(-0.14, 0.12), rng, False)


def build(mesh, seed: int, low: bool) -> None:
    """Keep all 21 branch tips registered between the near and distant meshes."""
    rng = Random(seed)
    phase = rng.uniform(0, tau)
    lean = radial(phase) * 0.28
    trunk = [Vector((0, 0, 0)), lean * 0.08 + UP * 0.5, lean * 0.32 + UP * 1.56,
             lean + UP * 2.53, lean * 0.88 + UP * 3.52]
    if low:
        mesh.branch([trunk[0], *trunk[2:]], [0.52, 0.36, 0.32, 0.21], BARK, sides=4)
    else:
        mesh.branch(trunk, [0.54, 0.379, 0.34, 0.303, 0.195], BARK, sides=10)
        for i in range(6):
            foot = radial(phase + i * tau / 6 + 0.14 * sin(i))
            mesh.branch([foot * 0.76 + UP * 0.06, foot * 0.41 + UP * 0.18,
                         foot * 0.24 + UP * (0.87 + 0.22 * cos(i))],
                        [0.05, 0.156, 0.073], (83, 68, 58), sides=4)

    for i in range(7):
        angle = phase + i * 2.39996 + rng.uniform(-0.17, 0.17)
        outward = radial(angle)
        side = UP.cross(outward) * (-1 if i % 2 else 1)
        origin = trunk[2].lerp(trunk[3], 0.79) if i == 0 else trunk[3].lerp(trunk[4], i / 6)
        reach = 0.46 if i == 6 else 3.42 - i * 0.27 + rng.uniform(-0.33, 0.3)
        height = 10.13 if i == 6 else 7.05 + i * 0.49 + rng.uniform(-0.44, 0.39)
        tip = outward * reach + side * rng.uniform(-0.57, 0.62) + UP * height
        elbow = origin.lerp(tip, 0.20) + outward * rng.uniform(-0.19, 0.54) + side * 0.17
        joint = origin.lerp(tip, 0.48) - side * 0.39 + outward * 0.42
        fork = origin.lerp(tip, 0.72) + outward * 0.16 + side * 0.23
        if low:
            mesh.branch([origin, joint, fork, tip], [0.196, 0.119, 0.083, 0.04], BARK, sides=3)
        else:
            crease = elbow.lerp(joint, 0.56) + outward * (0.19 * cos(i + 1)) + side * 0.14
            mesh.branch([origin, elbow, crease, joint, fork, tip],
                        [0.207, 0.147, 0.122, 0.094, 0.061, 0.024], BARK, sides=6)
        for j, source in enumerate((joint, fork, tip)):
            end = source
            if j != 2:
                span = outward * rng.uniform(0.81, 1.41) + side * (-1 if j else 1) * rng.uniform(0.7, 1.33)
                end = source + span + UP * rng.uniform(0.32, 1.06)
                arc = source.lerp(end, 0.54) + UP * rng.uniform(0.09, 0.52)
                if low:
                    mesh.branch([source, end], [0.079, 0.033], BARK, sides=3)
                else:
                    mesh.branch([source, arc, end], [0.08, 0.051, 0.022], BARK, sides=4)
            size = rng.uniform(0.84, 1.08) if i != 6 else 0.89
            terminal(mesh, end, angle + (0.64, -0.64, 0)[j], size, seed * 31 + i * 3 + j, low)
