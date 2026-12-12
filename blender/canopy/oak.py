"""Open-grown white oak with a fluted root collar and a wide, uneven crown."""

from math import cos, sin, tau
from random import Random

from mathutils import Vector


UP = Vector((0, 0, 1))
BARK = (94, 71, 54)

# The lower limbs swing almost level before turning up. Each successive fork
# alternates sides of the bole, leaving windows between the outer leaf masses.
# (trunk joint, bearing in turns, reach, terminal height, sideways bend, lift)
BOUGHS = (
    (3, .02, 4.55, 4.75,  .55, -.40),
    (3, .49, 4.32, 5.47, -.71, -.08),
    (4, .26, 4.04, 5.20,  .48, -.21),
    (4, .74, 4.13, 5.93,  .66,  .17),
    (4, .90, 3.71, 6.89, -.54,  .20),
    (5, .39, 3.87, 6.68,  .43, -.23),
    (5, .15, 3.38, 7.32, -.57,  .08),
    (5, .61, 3.51, 7.55, -.48,  .26),
    (6, .80, 2.08, 8.34,  .29, -.10),
    (6, .32, 1.93, 8.53, -.31,  .19),
    (6, .04,  .59, 8.86, -.21,  .08),
)


def _direction(angle: float) -> Vector:
    return Vector((cos(angle), sin(angle), 0))


def _trunk(mesh, low: bool) -> list[Vector]:
    spine = [Vector(p) for p in (
        (0, 0, 0), (-.02, .01, .34), (.09, .04, 1.47), (.01, -.09, 2.48),
        (-.15, -.03, 3.15), (.04, .19, 4.35), (-.24, .11, 5.73),
    )]
    if low:
        mesh.branch([spine[i] for i in (0, 2, 4, 6)], [.58, .40, .36, .20], BARK, sides=6)
        return spine

    # Carry asymmetric ridges in the roots up into the twisting grain.
    rings = []
    for j, (radius, flare) in enumerate((
        (.49, .66), (.45, .26), (.38, .06), (.40, .04),
        (.35, .05), (.27, .02), (.19, .015),
    )):
        ring = []
        for k in range(16):
            ridge = (.78 + .22 * sin(2.37 * k)) if k % 2 else 0
            direction = _direction(k * tau / 16 + .068 * j + .043 * sin(k * 4.71))
            ring.append(spine[j] + direction * (radius + flare * ridge))
        rings.append(ring)
    for j, (a, b) in enumerate(zip(rings, rings[1:])):
        for k in range(16):
            tone = (.86, 1.11, .94, 1.03)[k % 4] * (.82 if j == 0 else 1)
            mesh.face([a[k-1], a[k], b[k], b[k-1]], tuple(c * tone for c in BARK))
            if j in (1, 2, 3):
                # Long tapered fissures along the exposed bark.
                inset = (a[k] - spine[j]).normalized() * .012
                point = a[k].lerp(b[k], .36 + .12 * sin(k * 2)) + inset
                mesh.face([point.lerp(a[k-1] + inset, .15), point,
                           a[k].lerp(b[k], .94) + inset], (68, 51, 43))
    return spine


def _green(light: float) -> tuple[float, float, float]:
    """Cool deep shade, olive midtones and warm expanding tips."""
    t = max(0, min(1, light))
    return 30 + 127 * t**1.63, 76 + 115 * t, 52 + 24 * t


def _spray(mesh, rng: Random, root: Vector, angle: float, scale: float, light: float) -> None:
    """Folded terminal rosette with three pointed leaves."""
    axis = (_direction(angle) + UP * rng.uniform(-.68, .68)) * scale
    cross = (_direction(angle + tau / 4) + UP * rng.uniform(-.88, .88)) * scale
    center = root + .43 * axis + .19 * scale * UP
    for side in (-1, 0, 1):
        tip = root + axis * rng.uniform(.73, 1.23) + cross * (side * .51)
        tip += UP * rng.uniform(-.18, .18)
        shoulder = center.lerp(tip, .56) + UP * rng.uniform(-.07, .07)
        wing = cross * rng.uniform(.16, .29)
        base = root + side * .25 * cross
        mesh.face([base, shoulder - wing, center], _green(light - .09))
        mesh.face([center, shoulder - wing, tip], _green(light + rng.uniform(.04, .23)))
        mesh.face([center, tip, shoulder + wing + UP * .08],
                  [_green(light + delta) for delta in (-.06, .19, .07)])


def _crown(mesh, rng: Random, center: Vector, radius: float, low: bool) -> None:
    # A lopsided wedge supports the fine sprays. The far mesh wraps the same
    # volume with one wider sawtooth ring, preserving lateral gaps.
    yaw = rng.random() * tau
    tilt = _direction(yaw) * rng.uniform(-.38, .38)
    depth = radius * rng.uniform(.61, .88)
    light = .32 + (center.z - 4.5) * .069 + rng.uniform(-.09, .09)
    tip = center + UP * depth * (1.32 if low else 1) + tilt
    heel = center - UP * depth * .85 - tilt

    def rim(count: int, phase: float, width: float, lift: float) -> list[Vector]:
        points = []
        for i in range(count):
            ray = _direction(yaw + tau * i / count + phase)
            height = lift + rng.uniform(-.28, .28) + ray.dot(tilt)
            points.append(center + ray * (radius * width * rng.uniform(.84, 1.13))
                          + UP * depth * height)
        return points

    if low:
        top = bottom = rim(5, 0, 1.38, .05)
    else:
        bottom = rim(8, 0, .81, -.26)
        top = rim(8, .39, .76, .32)
    for i in range(len(top)):
        mesh.face([tip, top[i-1], top[i]], _green(light + rng.uniform(.05, .24)))
        mesh.face([heel, bottom[i], bottom[i-1]], _green(light - rng.uniform(.11, .27)))
        if not low:
            mesh.face([bottom[i-1], bottom[i], top[i-1]], _green(light - rng.uniform(.04, .18)))
            mesh.face([bottom[i], top[i], top[i-1]], _green(light + rng.uniform(-.06, .10)))

    if not low:
        for i in range(8):
            anchor = bottom[i] if i % 2 == 0 else top[i]
            root = center.lerp(anchor, .94)
            angle = yaw + i * tau / 8 + rng.uniform(-.39, .54)
            _spray(mesh, rng, root, angle, radius * rng.uniform(.46, .72),
                   light + (.08 if i % 2 == 0 else .18))
            if i % 2 == 0:
                _spray(mesh, rng, tip.lerp(top[i], .32), angle + .42,
                       radius * rng.uniform(.50, .71), light + .22)


def build(mesh, seed: int, low: bool) -> None:
    """Emit one oak in Blender coordinates (metres, ground at z = 0)."""
    spine = _trunk(mesh, low)
    rng = Random(seed)
    foliage = Random(seed + 467)
    for joint, bearing, reach, height, bend, lift in BOUGHS:
        angle = bearing * tau + rng.uniform(-.13, .13)
        ray, side = _direction(angle), _direction(angle + tau / 4)
        start = spine[joint]
        end = ray * (reach * rng.uniform(.9, 1.07)) + UP * (height + rng.uniform(-.23, .22))
        elbow = start.lerp(end, .49) + side * bend + UP * lift
        knee = start.lerp(elbow, .42) + UP * .28 - side * bend * .41
        fork = elbow.lerp(end, .61) - UP * .24 - side * bend * .38
        girth = .252 - .032 * (joint - 3)
        if low:
            mesh.branch([start, elbow, fork, end], [girth, .14, .09, .04], BARK, sides=3)
        else:
            mesh.branch([start, knee, elbow, fork, end],
                        [girth, girth * .86, .143, .085, .035], BARK, sides=5)

        _crown(mesh, foliage, end, rng.uniform(1.26, 1.55), low)
        for sign, origin in ((1, elbow), (-1, fork)):
            target = (end + side * (sign * rng.uniform(1.02, 1.52))
                      - ray * rng.uniform(.24, 1.52) + UP * rng.uniform(-.68, .69))
            knuckle = origin.lerp(target, .62) - UP * .30 + ray * bend * .47
            if not low:
                mesh.branch([origin, knuckle, target], [.09, .061, .018], BARK, sides=3)
                bud = target - side * sign * .49 - ray * .31
                mesh.branch([knuckle, knuckle.lerp(bud, .56) - ray * .14, bud],
                            [.043, .031, .012], BARK, sides=3)
            _crown(mesh, foliage, target, rng.uniform(.93, 1.34), low)
