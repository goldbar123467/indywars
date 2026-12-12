"""Honeylocust with zigzag boughs and open, pinnate leaf fans. Meters, Z up."""
from math import cos, sin, tau
from random import Random

from mathutils import Vector


UP = Vector((0, 0, 1))
BARK = (89, 65, 53)
WOOD = (106, 78, 54)
TWIG = (112, 90, 56)
PALETTE = (
    (32, 65, 39), (56, 91, 38), (81, 120, 36), (116, 147, 43),
    (150, 175, 49), (184, 196, 62), (214, 212, 85),
)


def _ray(angle: float) -> Vector:
    return Vector((cos(angle), sin(angle), 0))


def _leaf(light: float) -> tuple[int, ...]:
    return PALETTE[max(0, min(len(PALETTE) - 1, round(light)))]


def _spray(mesh, start, angle, length, lift, light, rng):
    """Paired leaflets along a curving rachis, tips curled over the crown rim."""
    along = _ray(angle) * length
    across = _ray(angle + tau / 4) * length
    roll = rng.uniform(-0.14, 0.14)
    crown = rng.uniform(0.08, 0.21)

    def axis(t):
        return start + t * along + UP * length * (t * lift + 4 * crown * t * (1 - t))

    # A folded spine connects all the serrations down to the branch.
    base, mid, tip = axis(0), axis(0.48), axis(1)
    left, right = mid + across * 0.072, mid - across * 0.072
    mesh.face([base, right, left], [_leaf(light - 1), _leaf(light), _leaf(light)])
    mesh.face([left, right, tip], [_leaf(light), _leaf(light), _leaf(light + 1)])
    for pair, width in enumerate((0.26, 0.29, 0.21)):
        t = 0.07 + pair * 0.237
        root = axis(t)
        neck = axis(t + 0.255)
        for side in (-1, 1):
            edge = axis(t + rng.uniform(0.29, 0.43))
            edge += across * side * width * rng.uniform(0.75, 1.17)
            edge += UP * (side * roll + rng.uniform(-0.11, 0.05)) * length
            shade = light + 0.35 * pair + rng.uniform(-0.7, 0.4)
            mesh.face([root, neck, edge][::side],
                      [_leaf(shade - 1), _leaf(shade), _leaf(shade + 0.7)][::side])


def _fan(mesh, center, angle, scale, light, rng, low):
    # A shallow irregular skirt keeps some mass at distance. Keep its troughs
    # and crests in the same positions at both detail levels.
    rim = []
    for i in range(8):
        a = angle + (i + rng.uniform(-0.22, 0.22)) * tau / 8
        reach = rng.uniform(0.68, 1.03) * (1.0 + 0.22 * cos(a - angle))
        dz = rng.uniform(-0.22, 0.26) - 0.09 * (i % 2)
        rim.append((_ray(a) * reach + UP * dz) * scale)
    size = 1.04 if low else 0.6
    high = center + UP * (0.35 if low else 0.17) * scale
    shade = light + (0.15 if low else -0.8)
    for i, edge in enumerate(rim):
        mesh.face([high, center + size * rim[i - 1], center + size * edge],
                  [_leaf(shade + 0.6), _leaf(shade + rim[i - 1].z * 3),
                   _leaf(shade + edge.z * 3)])
    if low:
        return

    # Alternate rising yellow-green shoots and longer hanging fronds. The
    # golden angle avoids radial spokes and leaves little windows to the sky.
    for i in range(13):
        a = angle + 2.39996 * i + rng.uniform(-0.24, 0.24)
        rise = rng.uniform(-0.61, -0.17) if i % 3 == 0 else rng.uniform(-0.12, 0.54)
        reach = scale * rng.uniform(0.74, 1.16) * (1 + 0.19 * cos(a - angle))
        _spray(mesh, center, a, reach, rise, light + rise * 2, rng)


def build(mesh, seed: int, low: bool) -> None:
    """Generate matching boughs before drawing either LOD's foliage."""
    rng = Random(seed)
    phase = rng.random() * tau
    east, north = _ray(phase), _ray(phase + tau / 4)

    def local(x, y, z):
        return x * east + y * north + z * UP

    # Angular, slightly leaning leader. The lowest forks stay high enough for
    # pedestrians and each split takes a little mass from the parent limb.
    trunk = [local(*p) for p in (
        (0, 0, 0), (0, 0, 0.28), (-0.05, 0, 1.31), (0.05, -0.08, 2.37),
        (0.24, -0.14, 2.97), (0.23, -0.05, 3.45), (0.02, 0.08, 4.24),
        (-0.26, 0.13, 4.84), (-0.24, 0.28, 5.47), (0.08, 0.38, 6.26),
        (0.04, 0.49, 6.83), (-0.32, 0.29, 7.71),
    )]
    radii = [0.34, 0.235, 0.2, 0.186, 0.172, 0.154, 0.126, 0.104,
             0.083, 0.061, 0.038, 0.012]
    # Keep every fork joint in the simplified trunk, including the crown split.
    keep = [0, *range(3, len(trunk))] if low else range(len(trunk))
    leader = [trunk[i] for i in keep]
    crown_size = 1.11
    if low:
        leader[-1] = trunk[-1] + UP * (0.35 * crown_size)
    mesh.branch(leader, [radii[i] for i in keep], BARK, 3 if low else 8)
    if not low:
        for i in range(5):
            r = _ray(phase + tau * i / 5)
            mesh.branch([trunk[1] + UP * 0.19, r * 0.28 + UP * 0.105,
                         r * (0.53 + sin(i) * 0.08) + UP * 0.019],
                        [0.147, 0.112, 0.017], BARK, 4)

    fans = []
    shoots = Random(seed + 227)

    def register_fan(point, azimuth, size, inner=False):
        fans.append((point, azimuth, size, inner))
        # LOD1 drops the individual sprigs. Run its twig right up to the fan.
        return point + UP * (0.35 * size) if low else point

    # Joint, azimuth relative to lean, reach, elevation, fork handedness.
    for joint, azimuth, span, height, turn in (
        (3, 0.10, 3.43, 4.67, 1), (4, 2.96, 2.68, 4.29, -1),
        (5, 4.72, 2.84, 5.35, -1), (5, 1.55, 3.18, 5.48, 1),
        (6, 3.63, 3.15, 5.87, 1), (7, 5.75, 2.31, 6.38, -1),
        (7, 2.41, 2.5, 6.53, -1), (8, 0.71, 2.3, 6.93, 1),
        (9, 4.45, 1.81, 7.23, 1), (9, 2.93, 1.3, 7.52, 1),
    ):
        a = phase + azimuth + rng.uniform(-0.14, 0.14)
        out, side = _ray(a), _ray(a + tau / 4) * turn
        span *= rng.uniform(0.9, 1.08)
        start = trunk[joint]
        end = out * span + UP * (height + rng.uniform(-0.21, 0.21))
        elbow = start.lerp(end, 0.46) + side * 0.19 + UP * 0.27
        knee = start.lerp(elbow, 0.44) - side * 0.19 + UP * 0.18
        notch = elbow.lerp(end, 0.59) - side * 0.18 - UP * 0.11
        width = radii[joint] * 0.62
        terminal = register_fan(end, a, rng.uniform(0.94, 1.21))
        if low:
            mesh.branch([start, elbow, terminal], [width, width * 0.63, 0.018], BARK, 3)
        else:
            mesh.branch([start, knee, elbow, notch, end],
                        [width, width * 0.81, width * 0.61, width * 0.34, 0.013], BARK, 5)
            _spray(mesh, notch, a + turn * 1.28, 0.82, 0.42, 2.3, shoots)
            _spray(mesh, notch, a + turn * 0.68, 0.63, -0.23, 1.6, shoots)
        for sign in (-1, 1):
            fork = elbow if sign == 1 or low else notch
            tip = end - out * rng.uniform(0.26, 0.81) + side * sign * rng.uniform(0.77, 1.22)
            tip += UP * (sign * 0.31 + rng.uniform(-0.27, 0.32))
            bend = fork.lerp(tip, 0.61) - UP * 0.14 + out * 0.12
            tip = register_fan(tip, a + sign * turn * 0.94, rng.uniform(0.79, 1.01))
            if low:
                mesh.branch([fork, tip], [width * 0.35, 0.012], WOOD, 3)
            else:
                mesh.branch([fork, bend, tip], [width * 0.38, 0.021, 0.007], WOOD, 3)
        spur = elbow - side * 0.51 + UP * rng.uniform(0.27, 0.69)
        if not low:
            mesh.branch([elbow, spur], [0.025, 0.005], TWIG, 3)
        register_fan(spur, a - turn * 1.42, rng.uniform(0.6, 0.84), True)

    register_fan(trunk[-1], phase + 2.17, crown_size)
    for a in (phase + 0.84, phase + 5.66):
        tip = trunk[-1] + _ray(a) * 0.95 - UP * rng.uniform(0.11, 0.33)
        tip = register_fan(tip, a, 0.92)
        mesh.branch([trunk[-2], tip], [0.029, 0.009], TWIG, 3)

    for i, (point, angle, scale, inner) in enumerate(fans):
        if inner and low:
            continue
        # Independent per-fan seeds keep the distant crown registered.
        detail = Random(seed * 73 + i)
        light = 2.35 + (point.z - 4.2) * 0.54 + detail.uniform(-0.52, 0.46) - inner
        _fan(mesh, point, angle, scale, light, detail, low)
