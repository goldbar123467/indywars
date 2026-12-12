"""Eastern redbud in late bloom, with flowers on old wood and bronze new leaves."""

from math import atan2, cos, sin, tau
from random import Random

from mathutils import Vector


UP = Vector((0, 0, 1))
FORK = Vector((0.15, -0.04, 1.24))

# Three bends in each leader, then targets for its two low and two high arms.
# A leaning open fork and a taller, recessed crown leave windows between tiers.
LEADERS = (
    (((-0.31, -0.18, 1.68), (-0.79, -0.16, 2.07), (-1.06, -0.03, 2.83)),
     ((-1.31, -1.35, 2.59), (-2.16, -0.48, 2.63),
      (-2.04, 0.49, 3.38), (-1.36, -0.68, 3.74))),
    (((0.46, -0.11, 1.82), (0.59, -0.40, 2.30), (1.02, -0.60, 2.91)),
     ((0.19, -1.94, 2.76), (1.47, -1.51, 2.58),
      (2.11, -0.69, 3.21), (0.64, -1.28, 3.87))),
    (((0.39, 0.47, 1.62), (0.86, 0.81, 2.18), (1.02, 0.92, 3.18)),
     ((2.03, 0.59, 2.72), (1.32, 1.87, 3.07),
      (1.79, 0.68, 3.88), (0.48, 1.44, 4.05))),
    (((0.04, 0.22, 2.11), (-0.29, 0.60, 2.85), (-0.20, 0.42, 3.72)),
     ((-0.36, 1.95, 3.24), (-1.29, 1.47, 3.61),
      (-0.82, 0.51, 4.47), (0.41, -0.02, 4.63))),
)
PETALS = (
    ("#8d285c", "#c3407b", "#ed6395", "#ffaab2"),
    ("#a23066", "#d94787", "#ff7ca6", "#ffc5c1"),
    ("#762556", "#ae376f", "#db518a", "#fc92ac"),
    ("#932460", "#c44487", "#ec72ad", "#ffbace"),
)
LEAVES = (
    ("#634039", "#a4633c", "#df985c"),
    ("#484031", "#787f37", "#b4b94e"),
    ("#334537", "#598441", "#9fbe4f"),
)


def radial(angle: float) -> Vector:
    return Vector((cos(angle), sin(angle), 0))


def heart(mesh, base, angle, length, slope, palette):
    """Two rounded shoulders, a sunken petiole and a folded central vein."""
    along = (radial(angle) + UP * slope).normalized() * length
    across = UP.cross(radial(angle)) * length
    ridge = base + along * 0.40 + UP * length * 0.12
    tip = base + along - UP * length * 0.12
    dark, mid, bright = palette
    for sign in (-1, 1):
        lobe = base - along * 0.09 + across * (sign * 0.28)
        rim = base + along * 0.31 + across * (sign * 0.46)
        mesh.tri(base, lobe, ridge, [dark, mid, bright])
        mesh.tri(lobe, rim, ridge, [mid, mid, bright])
        mesh.tri(ridge, rim, tip, [bright, mid, bright])


def flowers(mesh, start, end, size, phase, palette, low):
    """Overlapping, fluted fans of blossoms along a single crooked twig."""
    axis = (end - start).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    dark, mid, light, pale = palette
    if low:
        width = (u * cos(phase) + v * sin(phase)) * size * 1.25
        knee = start.lerp(end, 0.56)
        mesh.tri(start, knee + width, end, [dark, mid, pale])
        mesh.tri(start, end, knee - width + v * size * 0.39, [dark, pale, light])
        return
    for j in range(3):
        angle = phase + j * tau / 3
        wing = (u * cos(angle) + v * sin(angle)) * size
        curl = axis.cross(wing)
        root = start.lerp(end, 0.13 * j)
        shoulder = start.lerp(end, 0.32 + 0.08 * j) + wing * 0.86
        fold = start.lerp(end, 0.58) + curl * 0.27
        outer = start.lerp(end, 0.74 - 0.07 * j) + wing + curl * 0.38
        notch = end + wing * 0.27
        crest = end + wing * 0.71 - axis * (0.21 * j * size)
        mesh.tri(root, shoulder, fold, [dark, mid, mid])
        mesh.tri(shoulder, outer, fold, [mid, light, mid])
        mesh.tri(outer, notch, fold, [light, light, mid])
        mesh.tri(outer, crest, notch, [light, pale, light])
        mesh.tri(fold, notch, end + curl * 0.31, [mid, light, pale])


def spur(mesh, base, angle, height, rng, low):
    # Sample the same skeleton at both levels, down to the three terminal sprays.
    tip = base + radial(angle) * rng.uniform(0.62, 1.03) + UP * height
    if not low:
        mesh.tube([base, tip], [0.024, 0.006], "#633344", sides=3)
    for i, sign in enumerate((0, -1, 1)):
        root = base.lerp(tip, i * 0.17)
        end = tip if not sign else (
            root.lerp(tip, rng.uniform(0.59, 0.92))
            + sign * UP.cross(radial(angle)) * rng.uniform(0.23, 0.45)
            + UP * rng.uniform(-0.20, 0.29)
        )
        color = PETALS[rng.choice((0, 1, 1, 3) if end.z > 4 else (0, 2, 2, 3))]
        flowers(mesh, root, end, rng.uniform(0.18, 0.31), rng.random() * tau, color, low)
        if i:
            palette = rng.choice(LEAVES)
            length = rng.uniform(0.16, 0.30)
            tilt = rng.uniform(-0.75, 0.54)
            if not low:
                heart(mesh, end, angle + sign * 1.1, length, tilt, palette)


def buds(mesh, point, angle, radius):
    """Small cauliflorous clusters break up the bark below the flowering crown."""
    for i in range(3):
        facing = radial(angle + i * 0.85)
        side = UP.cross(facing)
        base = point + facing * radius * 0.83
        hood = base + facing * 0.088 + UP * (0.064 + 0.023 * i)
        keel = base + facing * 0.114 + UP * 0.014
        for sign in (-1, 1):
            wing = base + facing * 0.067 + side * (sign * 0.059) + UP * 0.042
            mesh.tri(base, wing, hood, ["#912951", "#e05e96", "#ffa9c0"])
            mesh.tri(base, keel, wing, ["#912951", "#e05286", "#d23a77"])


def build(mesh, low: bool) -> None:
    """Append one deterministic Z-up redbud, rooted at the origin in metres."""
    rng = Random(9211)
    if low:
        mesh.tube([(0, 0, 0), (-0.07, 0, 0.57), FORK], [0.26, 0.17, 0.16],
                  "#553939", sides=4)
    else:
        mesh.tube([(0, 0, 0), (-0.02, 0, 0.14), (-0.075, 0.02, 0.44),
                   (-0.04, 0.03, 0.72), (0.09, -0.02, 1.05), FORK],
                  [0.27, 0.20, 0.175, 0.164, 0.158, 0.178],
                  ["#392b2c", "#473031", "#67483e", "#614138", "#533439", "#482e30"],
                  sides=8)
        for i in range(6):
            along = radial(i * 2.4)
            across = UP.cross(along)
            foot = along * (0.42 + 0.11 * sin(i * 4))
            spine = along * 0.24 + UP * 0.13
            for sign in (-1, 1):
                edge = along * 0.20 + across * (sign * 0.124)
                mesh.tri(foot, edge, spine, ["#38292b", "#44302c", "#745041"])
                mesh.tri(edge, spine, UP * 0.5, ["#44302c", "#745041", "#604036"])

    for n, (joints, targets) in enumerate(LEADERS):
        stem = [FORK, *map(Vector, joints)]
        mesh.tube(stem, [0.126, 0.104, 0.083, 0.055],
                  ["#4a2b30", "#60423b", "#57373b", "#513039"], sides=3 if low else 6)
        if not low:
            for k in range(3):
                buds(mesh, stem[k].lerp(stem[k + 1], 0.57), n * 1.6 + k * 2.1, 0.11 - k * 0.024)
        for j, coords in enumerate(targets):
            root, tip = stem[2 + j // 2], Vector(coords)
            angle = atan2(tip.y, tip.x)
            bend = UP.cross(radial(angle)) * rng.uniform(-0.22, 0.22)
            knee = root.lerp(tip, 0.40) + bend - UP * 0.11
            elbow = root.lerp(tip, 0.72) + bend * 0.69 + UP * 0.05
            if low:
                mesh.tube([root, tip], [0.074, 0.034], "#59373c", sides=3)
            else:
                mesh.tube([root, knee, elbow, tip], [0.067, 0.047, 0.035, 0.021],
                          "#57303b", sides=4)
                for k, point in enumerate((knee, knee.lerp(elbow, 0.5), elbow)):
                    buds(mesh, point, angle + k * 2.4, 0.046 - k * 0.007)
            for k, offset in enumerate((-1.34, 1.18, -0.45, 0.36)):
                base = (knee, elbow, tip, tip)[k]
                if low and k < 2:
                    base = root.lerp(tip, (0.40, 0.72)[k])
                spur(mesh, base, angle + offset + rng.uniform(-0.21, 0.21),
                     rng.uniform(0.26, 0.95), rng, low)
