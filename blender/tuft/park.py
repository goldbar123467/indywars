"""Short bluegrass swaths and a creeping island of white clover, in meters."""
from math import cos, sin, tau
from random import Random


# Blue shadows through chartreuse new growth. Each swath shares its broad
# color changes, with just a few individual straw-colored tips.
_GRASS = (
    ("234532", "447345", "84ac58"),
    ("2d4d29", "598938", "91b84f"),
    ("365624", "71973c", "b9cd65"),
    ("40572a", "849640", "cfce79"),
)

# Uneven, curved runs with short outriders to break up repeated instances.
# The second patch leaves two gaps for broadleaf plants.
_LAWN = (
    (-.91, -.21), (-.69, -.38), (-.51, -.46), (-.26, -.66), (.09, -.69),
    (.42, -.58), (.73, -.44), (-.76, .10), (-.49, -.09), (-.31, -.24),
    (-.04, -.30), (.26, -.30), (.56, -.22), (.91, -.06), (-.52, .43),
    (-.27, .17), (.01, .04), (.37, .01), (.60, .25), (-.22, .73),
    (.07, .46), (.38, .53),
)
_BANK = (
    (-.93, .04), (-.69, .29), (-.56, -.31), (-.36, .45), (-.28, -.61),
    (-.20, .08), (-.05, .66), (.07, -.28), (.16, .34), (.28, -.59),
    (.43, -.24), (.51, .61), (.68, -.36), (.72, .27), (.91, -.10),
)
_CLOVER = (
    (-.55, .12), (-.40, -.07), (-.32, .21), (-.15, -.23),
    (.04, .03), (.26, .11), (.46, .25), (.58, .01),
)


def _grass(mesh, x, y, seed, short, low):
    rng = Random(seed)
    scale = (.21 if short else .245) * rng.uniform(.79, 1.09)
    flow = .7 * sin(x * 4 + y * 2)
    tint = 1 if short else int(1.5 + .84 * sin(x * 3 - y * 5))
    phase = rng.random() * tau
    for i in range(3 if low else 9 if short else 11):
        angle = phase + i * 2.4 + rng.uniform(-.21, .21)
        reach = rng.uniform(.05, .15)
        dx = reach * cos(angle) + .045 * cos(flow)
        dy = reach * sin(angle) + .045 * sin(flow)
        height = scale * rng.uniform(.78, 1.21) * (1.08 - reach)
        bx, by = x + .57 * dx, y + .57 * dy
        yaw = angle + rng.uniform(-.47, .47)
        # At distance each remaining ribbon represents a small fan of blades.
        width = rng.uniform(.018, .030) * (2.6 if low else 1)
        u, v = -sin(yaw) * width, cos(yaw) * width
        root, middle, tip = _GRASS[max(0, min(3, tint + rng.choice((-1, 0, 0, 1))))]
        a, b = (bx + u, by + v, 0), (bx - u, by - v, 0)
        end = (bx + dx, by + dy, height)
        if low or i >= (5 if short else 6):
            mesh.tri(a, b, end, root, middle, tip)
            continue
        # A twisted ribbon that initially grows upright, then falls into
        # the cut direction. One blade per lawn bunch has a clipped end.
        mx, my = bx + .24 * dx, by + .24 * dy
        ru, rv = .69 * u - .27 * v, .69 * v + .27 * u
        c = (mx - ru, my - rv, .62 * height)
        d = (mx + ru, my + rv, .66 * height)
        mesh.quad(a, b, c, d, root, root, middle, middle)
        if not short and i == 1:
            e = (end[0] - .66 * ru, end[1] - .66 * rv, .94 * height)
            f = (end[0] + .66 * ru, end[1] + .66 * rv, height)
            mesh.quad(d, c, e, f, middle, middle, tip, tip)
        else:
            mesh.tri(d, c, end, middle, middle, tip)


def _stem(mesh, x, y, angle, height, low):
    u, v = cos(angle), sin(angle)
    top = (x + .049 * u, y + .049 * v, height)
    a, b = (x - .007 * v, y + .007 * u, 0), (x + .007 * v, y - .007 * u, 0)
    if low:
        mesh.tri(a, b, top, "304c28", "45682d", "85a442")
    else:
        c = (top[0] + .004 * v, top[1] - .004 * u, height)
        d = (top[0] - .004 * v, top[1] + .004 * u, height)
        mesh.quad(a, b, c, d, "324a25", "46662b", "94ac50", "72903d")
    return top


def _leaf(mesh, top, angle, length, low):
    dx, dy = length * cos(angle), length * sin(angle)

    def point(along, side, lift):
        return (top[0] + dx * along - dy * side, top[1] + dy * along + dx * side,
                top[2] + length * (lift + along * .19 + side * .20))

    if low:
        mesh.tri(top, point(1, -.56, .14), point(1, .56, .14),
                 "286340", "56943d", "86b35b")
        return
    # Two lobes, a folded outer edge, and a pale chevron across each leaflet.
    rim = (top, point(.42, -.39, .13), point(.79, -.45, .18), point(1, -.24, .14),
           point(.91, 0, .07), point(1, .24, .20), point(.79, .45, .20), point(.42, .39, .11))
    colors = ("1e593b", "8bb566", "31723d", "41873e", "2b663c", "579644", "458740", "a9c778")
    center = point(.63, 0, .036)
    for i in range(8):
        mesh.tri(center, rim[i - 1], rim[i], "b9d781", colors[i - 1], colors[i])


def _flower(mesh, base, angle, low):
    # Rounded white clover with uneven cream florets above a dusty pink skirt.
    count = 2 if low else 7
    apex = (base[0], base[1], base[2] + .071)
    ring = []
    for i in range(count):
        a = angle + i * tau / count
        r = .052 if low else .041 + .006 * cos(i * 3)
        ring.append((base[0] + r * cos(a), base[1] + r * sin(a), base[2] + .032 + .009 * sin(i * 2)))
    if low:
        mesh.tri(base, ring[0], ring[1], "cf9482", "fff9cd", "f6eaca")
        mesh.tri(ring[1], ring[0], apex, "fce8c0", "f4d8ac", "fffce6")
        return
    for i in range(count):
        mesh.tri(base, ring[i], ring[i - 1], "a56254", "f6ccac", "fff2cd")
        mesh.tri(apex, ring[i - 1], ring[i], "fffce8", "f1d3aa", "fff6d3")


def build(mesh, variant: int, low: bool) -> None:
    for i, (x, y) in enumerate(_BANK if variant else _LAWN):
        _grass(mesh, x, y, 703 + i + 67 * variant, bool(variant), low)
    if not variant:
        return
    for i, (x, y) in enumerate(_CLOVER):
        if low and i % 2:
            continue
        angle = i * 2.4 + .34
        top = _stem(mesh, x, y, angle, .165 + .042 * sin(3.8 * i), low)
        for k in range(3):
            _leaf(mesh, top, angle + k * tau / 3, .113 + .019 * cos(i + k * 4), low)
    for i, (x, y) in enumerate(((-.48, .06), (-.21, -.09), (.39, .08))):
        angle = .72 + i * 2.4
        base = _stem(mesh, x, y, angle, .263 - i * .024, low)
        _flower(mesh, base, angle, low)
