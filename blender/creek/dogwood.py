"""Spring dogwood. Both detail levels follow the same crooked scaffold."""

from math import atan2, cos, radians, sin, tau
from random import Random

from mathutils import Vector


UP = Vector((0, 0, 1))
SPINE = tuple(map(Vector, (
    (0, 0, 0), (.02, -.02, .25), (.13, -.05, .89),
    (.09, .01, 1.41), (-.09, .07, 1.98), (-.13, -.08, 2.46),
    (.03, -.15, 3.01), (.17, -.1, 3.55), (.04, .06, 4.12),
    (.12, .17, 4.68),
)))
# Stem node, bearing, reach, elevation, fork side and crown width.
BOUGHS = (
    (2, 204, 2.35, 2.48, 1, .92),
    (3, 14, 2.51, 2.87, -1, 1.00),
    (3, 112, 2.17, 3.12, 1, .93),
    (4, 287, 2.16, 3.38, -1, .87),
    (4, 166, 2.22, 3.70, 1, 1.04),
    (5, 67, 2.16, 3.99, -1, .94),
    (6, 233, 1.79, 4.17, -1, .88),
    (6, 350, 1.91, 4.39, -1, 1.02),
    (7, 131, 1.56, 4.72, -1, .88),
    (8, 281, 1.19, 4.95, 1, .95),
    (9, 38, .61, 5.33, 1, .86),
)


def bearing(angle: float) -> Vector:
    return Vector((cos(angle), sin(angle), 0))


def blossom(mesh, center, angle: float, radius: float, rng: Random) -> None:
    """Four cupped bracts surround a small yellow-green eye."""
    facing = bearing(angle)
    slope = rng.uniform(.38, 1.32)
    pole = (UP * cos(slope) + facing * sin(slope)) * radius
    u = (facing * cos(slope) - UP * sin(slope)) * radius
    v = UP.cross(facing) * radius
    roll = rng.random() * tau
    rays = [u * cos(roll + j*tau/4) + v * sin(roll + j*tau/4) for j in range(4)]
    eye = [center + .16*(rays[k-1] + rays[k]) for k in range(4)]
    mesh.quad(*eye, ["#b0af35", "#ffde61", "#f7ef94", "#cfce43"])
    tip = rng.choice(("#fff9e6", "#ffe2db", "#f5c7c7", "#fff8e3"))
    for k, ray in enumerate(rays):
        side = rays[(k+1) % 4]
        end = center + rng.uniform(.87, 1.07)*ray
        left = end - .4*side + .22*pole
        right = end + .4*side + .24*pole
        notch = end - .09*ray + .08*pole
        a, b = eye[k], eye[(k+1) % 4]
        mesh.tri(a, left, notch, ["#f2e6bc", "#fffdee", tip])
        mesh.tri(a, notch, b, ["#f4eac7", tip, "#fff7d9"])
        mesh.tri(b, notch, right, ["#fff7d9", tip, "#fffdf3"])


def spray(mesh, center, radius: float, direction, seed: int, low: bool,
          anchor: Vector | None = None) -> None:
    """An uneven leaf fan with drooping edges and a gently lifted outer lip."""
    rng = Random(seed)
    leaf = Random(700 + seed)
    lateral = UP.cross(direction)
    width = rng.uniform(.76, 1.09)
    pitch = rng.uniform(-.26, .28)
    phase = rng.random() * tau
    shade = rng.choice(("#294832", "#325535", "#375d3c"))
    green = rng.choice(("#679543", "#56843c", "#779d40", "#80a844"))
    light = rng.choice(("#baca63", "#a9c750", "#d2d681"))
    top = center + radius * (leaf.uniform(.32, .53)*UP - .13*direction)
    bottom = center - radius * (leaf.uniform(.24, .42)*UP + .2*direction)
    if low and anchor is not None:
        bottom = anchor
    count = 6 if low else 9
    rim, ridge = [], []
    for i in range(count):
        a = phase + tau * i/count
        radial = cos(a)*direction + width*sin(a)*lateral
        scale = rng.uniform(.63, 1.17) * (1.17 if low else 1)
        dz = pitch*cos(a) + rng.uniform(-.29, .16)
        rim.append(center + radius*(scale*radial + dz*UP))
        ridge.append(center + radius*(leaf.uniform(.47, .79)*radial +
                                      (leaf.uniform(.12, .37) + .72*dz)*UP))
    for i, edge in enumerate(rim):
        prior = rim[i-1]
        mesh.tri(bottom, edge, prior, ["#243c32", shade, green])
        if low:
            # Preserve patches of pale petals in the distance.
            pale = ("#ffe6db", "#efdab9", "#d5d887")[i % 3]
            mesh.tri(top, prior, edge, [light, pale, green])
            continue
        mesh.quad(prior, edge, ridge[i], ridge[i-1], [shade, green, light, green])
        mesh.tri(top, ridge[i-1], ridge[i], [green, green, light])

        # Opposite pairs of folded leaves give the perimeter ragged shadows.
        outward = (edge-center).normalized()
        cross = UP.cross(outward).normalized()
        for side in ((-1, 1, 0) if i % 2 == 0 else (-1, 1)):
            stem = edge.lerp(prior, .52) if not side else edge.lerp(center, .1)
            lift = leaf.uniform(-.47, -.18) if side <= 0 else leaf.uniform(-.13, .33)
            tip = stem + radius * (leaf.uniform(.18, .38)*outward
                                   + .21*side*cross + lift*UP)
            fold = stem.lerp(tip, .52) + .08*radius*UP
            spread = .14*radius*cross
            mesh.tri(stem, fold - spread, tip, [shade, green, light])
            mesh.tri(stem, tip, fold + spread, [shade, green, shade])
        if (i + seed) % 4:
            angle = phase + tau*i/count + rng.uniform(-.23, .23)
            point = edge.lerp(ridge[i], rng.uniform(.02, .73)) + .023*UP
            blossom(mesh, point, angle + atan2(direction.y, direction.x),
                    rng.uniform(.138, .205), rng)


def build(mesh, low: bool) -> None:
    radii = (.256, .173, .145, .134, .114, .101, .085, .067, .051, .034)
    nodes = (0, 2, 4, 5, 7, 9) if low else range(len(SPINE))
    mesh.tube([SPINE[i] for i in nodes], [radii[i] for i in nodes],
              ["#52413c" if i % 2 else "#705045" for i in nodes], sides=4 if low else 9)
    if not low:
        for i in range(7):
            root = bearing(i*tau/7 + .24)
            mesh.tube([SPINE[1], .19*root + .094*UP, (.39 + .066*sin(i))*root + .022*UP],
                      [.114, .083, .019], "#614839", sides=4)

    for i, (node, degrees, reach, z, sign, radius) in enumerate(BOUGHS):
        forward = bearing(radians(degrees))
        side = sign * UP.cross(forward)
        start = SPINE[node]
        if low and node not in nodes:
            start = SPINE[node-1].lerp(SPINE[node+1], .5)
        end = reach*forward + z*UP
        shoulder = start.lerp(end, .42) + .17*side + .19*UP
        bend = shoulder.lerp(end, .58) - .105*side - .14*UP
        fork = end + radius*(.91*side - .38*forward) + (.21*sin(2*i) - .14)*UP
        thick = .081 - .004*i
        if low:
            mesh.tube([start, shoulder, end], [thick, .042, .02], "#67483a", sides=3)
            mesh.tube([shoulder, fork], [.042, .02], "#644838", sides=3)
        else:
            crook = start.lerp(shoulder, .48) + .11*UP - .09*side
            mesh.tube([start, crook, shoulder, bend, end],
                      [thick, thick*.89, thick*.71, .027, .012],
                      ["#4d3733", "#795345", "#574137", "#88634c", "#72523d"], sides=5)
            mesh.tube([shoulder, shoulder.lerp(fork, .71) - .19*UP, fork],
                      [thick*.68, .024, .011], "#795846", sides=4)
        spray(mesh, end, radius, forward, 100 + i, low)
        spray(mesh, fork, radius*.79, side, 200 + i, low)
        if i % 2 == 0:
            bud = shoulder + radius*(.16*forward - .4*side) + .32*UP
            if not low:
                mesh.tube([shoulder, bud], [.032, .012], "#735641", sides=3)
            spray(mesh, bud, radius*.66, -side, 300 + i, low, anchor=shoulder)
