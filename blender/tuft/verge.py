"""Roadside drifts of ripening oats and wind-combed summer grass."""

from math import cos, sin, tau
from random import Random


# Each crown has two smaller offshoots. Gaps between the groups break up
# the outline when patches overlap. Values are X, Y and blade height in m.
_OATS = (
    (-.82, -.40, .29), (-.49, .06, .38), (-.38, .64, .31),
    (-.08, -.50, .39), (.07, .14, .42), (.45, .61, .35),
    (.52, -.18, .33), (.87, .15, .28),
)
_ROUGH = (
    (-.96, .16, .35), (-.64, -.59, .29), (-.52, .56, .43),
    (-.31, -.09, .47), (.07, .36, .38), (.24, -.48, .46),
    (.58, -.05, .29), (.68, .60, .32),
)

# Root shade, blade body, sunlit end. A few whole straw-colored leaves
# interrupt the green rather than bleaching every tip the same amount.
_LEAVES = (
    ("304426", "668537", "b4cb60"),
    ("23452d", "578639", "99c462"),
    ("3c4e24", "859638", "d7ca68"),
    ("414a25", "989a48", "ebcf75"),
    ("604926", "bd9149", "f4d592"),
)


def _blade(mesh, rng, x, y, h, angle, rough, long, low, palette):
    dx, dy = cos(angle), sin(angle)
    x += .048 * dx
    y += .048 * dy
    length = h * rng.uniform(.68, 1.09)
    reach = h * rng.uniform(.22, .68)
    sweep = length * (.51 if rough else .12)
    spread = rng.uniform(.015, .024) * (2.9 if low else 1)
    # Vary the surface twist independently of the radial growth direction.
    twist = angle + rng.uniform(-.83, .83)
    u, v = -sin(twist) * spread, cos(twist) * spread
    a, b = (x + u, y + v, 0), (x - u, y - v, 0)
    base, middle, light = palette
    tip = (x + dx * reach + sweep, y + dy * reach - .18 * sweep, length)
    if low or not long:
        mesh.tri(a, b, tip, base, base, light)
        return

    # The shoulder of a broad outer leaf bends before its tip folds over.
    mx = x + .29 * dx * reach + .34 * sweep
    my = y + .29 * dy * reach - .05 * sweep
    mz = length * rng.uniform(.64, .79)
    p = (mx + .74 * u, my + .74 * v, mz)
    q = (mx - .74 * u, my - .74 * v, mz)
    tip = (*tip[:2], length * rng.uniform(.54, 1.03))
    mesh.quad(a, b, q, p, base, base, middle, middle)
    mesh.tri(p, q, tip, middle, middle, light)


def _panicle(mesh, x, y, h, angle, low):
    """A bent straw with alternating, pendant husks and pale awns."""
    dx, dy = cos(angle), sin(angle)
    u, v = -dy, dx

    def point(t, side=0, lift=0):
        return (x + h * (.17 + .15 * t) * dx + u * side,
                y + h * (.17 + .15 * t) * dy + v * side,
                h * (.77 + .23 * t) + lift)

    if low:
        # Join the distant stem and seed head at a shared vertex.
        neck = point(.08)
        mesh.tri((x - u * .022, y - v * .022, 0),
                 (x + u * .022, y + v * .022, 0), neck,
                 "445126", "445126", "d2ae55")
        mesh.quad(neck, point(.31, .041), point(1), point(.57, -.039),
                  "be934c", "e8bb63", "ffe8ae", "d8a654")
        return

    mesh.quad((x - u * .008, y - v * .008, 0),
              (x + u * .008, y + v * .008, 0), point(0, .006), point(0, -.006),
              "445126", "445126", "c2a053", "c2a053")
    mesh.quad(point(0, -.006), point(0, .006), point(1, .002), point(1, -.002),
              "bb9942", "bb9942", "ffdd85", "ffdd85")
    for j in range(5):
        t = .14 + j * .215
        side = (.078 - .008 * j) * (-1 if j % 2 else 1)
        a = point(t)
        b = point(t, side * .51, .007)
        c = point(t, side, -.037)
        d = point(t, side * .48, -.031)
        mesh.quad(a, b, c, d, "ad7833", "ffdc84", "e7b960", "c7883b")
        mesh.tri(b, point(t, side * 1.48, -.052), c,
                 "ffdf97", "fff1c4", "edbb63")
    mesh.tri(point(.59), point(.83, -.015), point(1.05),
             "c48734", "f4bc55", "fff0ac")


def build(mesh, variant: int, low: bool) -> None:
    """Generate one patch using identical clump positions at both LODs."""
    rough = variant == 1
    layout = Random(8921 + variant)
    for index, (cx, cy, height) in enumerate(_ROUGH if rough else _OATS):
        phase = layout.random() * tau
        if not rough:
            _panicle(mesh, cx, cy, .22 + height * 1.14, phase, low)
        for offset in range(3):
            theta = phase + offset * 2.31
            distance = (0, .18, .26)[offset]
            x = cx + distance * cos(theta)
            y = cy + distance * sin(theta)
            h = height * (1, .77, .61)[offset]
            rng = Random(2193 + 3 * index + offset + 800 * variant)
            count = 11 if rough else 9
            keep = (0, 4, 8) if rough and offset == 0 else (0, 4)
            if not rough and offset == 2:
                keep = (0,)
            for i in keep if low else range(count):
                angle = theta + tau * i / count + rng.uniform(-.2, .2)
                colors = (1, 2, 2, 3, 4) if rough else (0, 0, 1, 2, 3)
                palette = _LEAVES[rng.choice(colors)]
                _blade(mesh, rng, x, y, h, angle, rough, i % 2 == 1 and (rough or i < 6),
                       low, palette)
