"""Summer meadow drifts. Coordinates are in Blender meters, Z up."""
from math import cos, sin, tau
from random import Random


# Plant bases, stem height, heading. Keep the same groups in both LODs.
_SUSANS = (
    (-.36, .16, .54, 2.82), (-.17, .11, .64, .42), (-.18, -.08, .41, 4.91),
    (.49, -.21, .52, 5.71), (.52, .03, .42, 1.46),
)
_VIOLETS = (
    (-.52, -.16, .34, 3.98), (.05, .21, .49, 2.21), (.22, .18, .39, .74),
    (.11, .03, .31, 4.85), (.56, -.41, .39, 5.57),
)
_FRINGE = (
    (-.93, -.40), (-.82, .09), (-.58, .66), (-.03, .52), (.37, .78),
    (.78, .37), (.92, -.16), (.09, -.85), (-.32, -.56),
)


def _offset(p, angle, reach, rise=0.0):
    return p[0] + reach*cos(angle), p[1] + reach*sin(angle), p[2] + rise


def _grass(mesh, x, y, scale, seed, low):
    rng = Random(seed)
    phase = rng.random()*tau
    root, mid, tip = rng.choice((
        ("25462d", "678439", "bdc963"), ("26492e", "55813f", "a6be5c"),
        ("304526", "7a9036", "d6cc65"), ("1c4236", "4f8046", "98be61"),
    ))
    for i in range(2 if low else 8):
        a = phase + i*2.4
        lean = scale*rng.uniform(.08, .21)
        height = scale*rng.uniform(.17, .31)
        base = _offset((x, y, 0), a, rng.uniform(.012, .082))
        side = a + 1.57 + rng.uniform(-.51, .51)
        width = scale*(.105 if low else .029)
        left, right = (_offset(base, side, s*width) for s in (-1, 1))
        end = _offset(_offset(base, a, lean, height), .45, .043)
        # A pair of fine, outward leaning shoots breaks the gaps between crowns.
        if i >= 6:
            mesh.tri(left, right, _offset(end, a, .092, -.046), root, mid, tip)
            continue
        if low:
            mesh.tri(left, right, end, root, mid, tip)
            continue
        bend = _offset(base, a, .25*lean, .63*height)
        l, r = (_offset(bend, side+.35, s*width*.6) for s in (-1, 1))
        mesh.quad(left, right, r, l, root, root, mid, mid)
        mesh.tri(l, r, end, mid, mid, tip)


def _stem(mesh, base, joint, top, angle, low, violet):
    for side in (angle, angle + 1.57):
        def pair(p, width):
            return _offset(p, side, -width), _offset(p, side, width)

        left, right = pair(base, .018 if low else .009)
        tl, tr = pair(top, .010 if low else .005)
        if low:
            mesh.quad(left, right, tr, tl, "365630", "365630", "86a447", "86a447")
            continue
        jl, jr = pair(joint, .007)
        mesh.quad(left, right, jr, jl, "293e25", "293e25", "678633", "678633")
        mesh.quad(jl, jr, tr, tl, "678633", "678633", "95ad57", "95ad57")
    if low:
        return
    for i in range(3):
        a = angle + i*2.4
        reach = .13 + .036*i
        rise = .15 if violet else .083
        width = .024 if violet else .041
        origin = joint if i == 0 else tuple(v + i*.35*(u-v) for u, v in zip(base, joint))
        fold = _offset(origin, a, .52*reach, rise*.85)
        ridge = _offset(fold, a, 0, .018)
        tip = _offset(origin, a, reach, rise)
        for s, shade in ((-1, "56823e"), (1, "78a74b")):
            edge = _offset(fold, a+1.57, s*width)
            mesh.tri(origin, edge, ridge, "324e2d", shade, "a3b650")
            mesh.tri(ridge, edge, tip, "a3b650", shade, "97af4e")


def _susan(mesh, center, heading, radius, low):
    # A tilted dark seed cone above drooping, gold-tipped rays.
    def point(a, r, dz):
        return _offset(center, a, radius*r, radius*(dz-.41*r*cos(a-heading)))

    crown = point(0, 0, .28)
    rim = "ffcb36"
    if low:
        for i in range(4):
            a = heading + i*tau/4
            mesh.tri(crown, point(a, 1.23, -.18), point(a+tau/4, 1.23, -.18),
                     "b45419", rim, rim)
        return
    for i in range(8):
        a = heading + i*tau/8
        b = a + tau/8
        left, right = point(a, .32, 0), point(b, .32, 0)
        mesh.tri(crown, left, right, "794126", "331d24", "462726")
        length = 1 + .1*sin(4.4*i)
        p = point(a+.11, .91*length, -.18)
        q = point(a+.46, 1.04*length, -.28)
        r = point(b-.05, .89*length, -.14)
        mesh.quad(left, p, r, right, "d6650d", "ffb717", rim, "e77a0d")
        mesh.tri(p, q, r, "ffb717", "ffe26b", rim)


def _violet(mesh, base, heading, size, low):
    # Spiralling floret cups with pale split tips and darker lower bracts.
    peak = _offset(base, heading, .032*size, .20*size)
    if low:
        for side in (heading, heading+1.57):
            l, r = (_offset(base, side, s*.068*size, .075*size) for s in (-1, 1))
            mesh.tri(base, r, l, "563582", "a86acf", "a86acf")
            mesh.tri(l, r, peak, "a86acf", "a86acf", "f3ccff")
        return
    for i in range(10):
        t = i/10
        a = heading + i*2.4
        stem = _offset(base, heading, .032*t*size, .155*t*size)
        w = (.062-.028*t)*size
        cup = _offset(stem, a, w*.74, .032*size)
        l, r = (_offset(cup, a+1.57, s*w*.56) for s in (-1, 1))
        lip = _offset(stem, a, w, .057*size)
        rear = _offset(stem, a, .12*w, .068*size)
        petal = "9b51be" if i<5 else "bf82de"
        mesh.tri(stem, r, l, "4b347c", petal, petal)
        mesh.tri(l, r, lip, petal, petal, "facdf9")
        mesh.tri(r, l, rear, petal, petal, "ebaff7")
    for i in range(3):
        a = heading + i*tau/3
        mesh.tri(_offset(base, a, .012, 0), _offset(base, a+tau/3, .012, 0), peak,
                 "4b5837", "6d447f", "e9b6fb")


def build(mesh, variant: int, low: bool) -> None:
    violet = variant == 1
    plants = _VIOLETS if violet else _SUSANS
    for i, (x, y, h, a) in enumerate(plants):
        base = (x, y, 0)
        joint = _offset(base, a, .033, h*.46)
        top = _offset(base, a, .12, h)
        _stem(mesh, base, joint, top, a, low, violet)
        if violet:
            _violet(mesh, top, a, .7 + .6*h, low)
        else:
            _susan(mesh, top, a, .044 + .065*h, low)
        _grass(mesh, x, y, 1.13, 94 + i, low)
    for i, (x, y) in enumerate(_FRINGE):
        _grass(mesh, x, y, .83 + .14*sin(i*4), 137*variant + i, low)
