"""The street kit. A single vertex-colored primitive per placeable object."""
from math import cos, pi, sin, tau
from random import Random

from lib.shapes import Mesh, proxy, rect

# Dimensions are collision envelopes in Blender X, Y, Z order. Crowns, lamps,
# signs and other protrusions above head height are intentionally passable.
PROPS = {
    "lamp_arch": (.3, .3, 7), "lamp_ornate": (.32, .32, 4),
    "signal_mast": (.35, .35, 6), "signal_wire": (.25, .25, 6),
    "stop_sign": (.12, .12, 2.4), "street_sign": (.13, .13, 2.6),
    "hydrant": (.43, .36, .91), "bench": (1.85, .62, .87),
    "trash": (.6, .6, 1.04), "bike_rack": (1.09, .104, .85),
    "bollard": (.18, .18, .82), "bus_shelter": (3.72, 1.52, 2.54),
    "planter": (1.4, .76, .65), "barricade": (2, .52, 1.04),
    "billboard": (.55, .55, 7), "dumpster": (2, 1.26, 1.41),
    "ac_unit": (1.3, .95, .92), "fence": (3, .1, 1.84),
    "corn": (2.1, .42, 1.75), "parking_meter": (.18, .18, 1.32),
    "mailbox": (.59, .54, 1.17), "basketball": (.15, .15, 3.1),
    "picnic": (1.92, 1.65, .84), "picnic_umbrella": (1.92, 1.65, .84),
    "vending": (.97, .81, 1.93), "barrier": (2.93, .63, .9),
    "ramp": (3.72, 6, 1.19), "roadblock": (5, .74, 1.32),
    "tree_maple": (.46, .46, 4.16), "tree_oak": (.57, .57, 4.81),
    "tree_locust": (.38, .38, 4.13), "tree_pine": (.47, .47, 5.43),
}
EFFECTS = ("marker", "ring", "light_pool", "skid", "scorch", "particle")

IRON, BRASS, INK, CREAM, WOOD = "35454e", "d0994c", "19232e", "fff2cf", "a46838"
RED, TEAL, GREEN = "db412c", "1199a1", "2c7059"


def pole(m, x, y, top, radius=.067, color=IRON):
    m.lathe(x, y, [(0, radius*1.83), (.094, radius*1.8), (.122, radius*1.12),
                   (top, radius)], color, 12)


def disc(m, x, y, z, r, depth, color, n=16):
    """Facing +Y, for lamps, signs and other round insets."""
    m.loft([[(x+r*sin((i+.5)*tau/n), y+d, z+r*cos((i+.5)*tau/n))
             for i in range(n)] for d in (-depth/2, depth/2)], color)


def blob(m, x, y, z, rx, ry, rz, color, n=8):
    m.loft([[(x+rx*r*cos(tau*i/n+a), y+ry*r*sin(tau*i/n+a), z+rz*h)
             for i in range(n)] for h, r, a in
            [(-.94, .39, 0), (-.38, .94, .19), (.17, 1, 0), (.71, .68, .101), (.98, .23, 0)]],
           color)


def arch(m, radius, x, y, z, length, width=.065, color=IRON):
    m.loft([rect(x+r, y, z+h, w, width) for r, h, w in
            [(0, 0, width), (.13*radius, .3*radius, width),
             (.47*radius, .57*radius, width), (radius, .76*radius, width),
             (length, radius, .27)]], color)


def signal(m, x, y, z):
    m.box(x, y, z, .486, .28, 1.24, "e6a929", .032)
    m.box(x, y+.159, z, .418, .061, 1.16, INK, .018)
    for k, tint in enumerate(("49df95", "6b4324", "7b3e2b")):
        height = z+(k-1)*.38
        disc(m, x, y+.207, height, .151, .059, tint, 12)
        m.box(x, y+.22, height+.162, .329, .214, .047, IRON)


def lighting(m, name):
    if name == "lamp_arch":
        pole(m, 0, 0, 6.611, .092)
        arch(m, 1.298, 0, 0, 6.398, 2.32, .126)
        m.box(2.32, 0, 7.668, 1.024, .523, .203, IRON, .192)
        m.box(2.32, 0, 7.536, .938, .423, .097, "fff7da", .156)
    elif name == "lamp_ornate":
        pole(m, 0, 0, 3.779, .085, GREEN)
        m.lathe(0, 0, [(0, .216), (.76, .136), (.82, .163), (.95, .098)], GREEN, 16)
        m.lathe(0, 0, [(3.71, .111), (3.799, .271), (3.837, .216)], BRASS, 16)
        m.lathe(0, 0, [(3.813, .211), (4.345, .31)], CREAM, 8)
        m.lathe(0, 0, [(4.325, .374), (4.407, .343), (4.622, .055),
                        (4.806, .023)], GREEN, 16)
        for k in range(4):
            c, s = cos(k*pi/2), sin(k*pi/2)
            m.loft([rect(.211*c, .211*s, 3.81, .036, .036),
                    rect(.319*c, .319*s, 4.35, .036, .036)], GREEN)
    else:
        pole(m, 0, 0, 6.43, .112)
        if name == "signal_mast":
            m.box(3.267, 0, 6.317, 6.643, .146, .173, IRON)
            m.loft([rect(.056, 0, 4.971, .208, .11),
                    rect(1.689, 0, 6.307, .222, .11)], IRON)
            for x in (3.31, 6.144):
                signal(m, x, .016, 5.638)
        else:
            for s in (-1, 1):
                for i in range(3):
                    m.loft([rect(7.5+s*i*2.5, 0, 5.83+i*i*.061, .101, .054),
                            rect(7.5+s*(i+1)*2.5, 0, 5.83+(i+1)**2*.061, .101, .054)], INK)
                signal(m, 7.5+s*2.533, 0, 5.364)


def signage(m, name):
    if name == "parking_meter":
        pole(m, 0, 0, 1.226, .043)
        m.box(0, 0, 1.167, .21, .179, .369, IRON, .054)
        disc(m, 0, 0, 1.273, .139, .178, IRON)
        m.box(0, .094, 1.273, .161, .032, .086, TEAL)
        m.box(0, .097, 1.117, .116, .036, .028, INK)
    elif name == "street_sign":
        pole(m, 0, 0, 2.934, .044)
        for i in (0, 1):
            m.box(0, 0, 2.345+i*.319, 1.643, .071, .274, GREEN, angle=pi/2*i)
            for s in (-1, 1):
                m.box(0, 0, 2.345+i*.319+s*.122, 1.621, .082, .016, CREAM, angle=pi/2*i)
    elif name == "stop_sign":
        pole(m, 0, 0, 2.36, .045)
        disc(m, 0, .05, 2.193, .459, .053, CREAM, 8)
        disc(m, 0, .079, 2.193, .418, .021, "c72c2b", 8)
        letters = ("111100111001111", "111010010010010", "111101101101111", "111101111100100")
        for k, glyph in enumerate(letters):
            for i, char in enumerate(glyph):
                if char == "1":
                    m.box(.041*(6.9-k*4-i%3), .096, 2.193+.041*(2-i//3), .042, .012, .042, CREAM)
    elif name == "billboard":
        pole(m, 0, 0, 7.3, .278)
        m.box(0, 0, 7, 8.2, .489, 3.48, INK, .027)
        m.box(0, .26, 7, 7.88, .025, 3.21, "238798")
        disc(m, 1.824, .286, 7, 1.328, .054, "fca43b", 24)
        m.box(1.824, .33, 7, 1.153, .091, 1.916, CREAM, .033)
        m.box(1.824, .391, 7, 1.182, .073, 1.499, RED, .021)
        for j, width in enumerate((2.865, 2.146, 3.123)):
            m.box(-1.647, .315, 7.694-j*.692, width, .083, .305, CREAM)
        for x in (-3, 0, 3):
            m.box(x, .586, 5.353, .092, 1.01, .104, IRON)
            m.box(x, 1.014, 5.569, .574, .206, .411, IRON)
            m.box(x, .896, 5.614, .484, .053, .291, CREAM)


def furniture(m, name):
    if name == "hydrant":
        m.lathe(0, 0, [(0, .208), (.1, .21), (.12, .15), (.67, .149), (.712, .19),
                       (.79, .172), (.883, .091), (.918, .034)], RED, 16)
        m.lathe(0, 0, [(.651, .174), (.701, .174)], BRASS, 16)
        disc(m, 0, .172, .42, .123, .109, RED)
        disc(m, 0, .233, .42, .109, .059, BRASS)
        disc(m, 0, .27, .42, .05, .037, IRON, 6)
        for s in (-1, 1):
            m.box(s*.18, 0, .49, .13, .134, .124, BRASS, .046)
    elif name == "bench":
        for i in range(5):
            m.box(0, .253-.126*i, .42, 1.869, .096, .069, WOOD, .022)
        for i in range(3):
            m.box(0, -.267-.018*i, .569+.125*i, 1.869, .066, .11, WOOD, .017)
        for s in (-1, 1):
            m.box(s*.696, 0, .255, .108, .508, .294, IRON, .037)
            m.box(s*.696, -.291, .63, .065, .074, .493, IRON)
            m.box(s*.696, 0, .071, .181, .62, .142, IRON, .052)
    elif name == "trash":
        m.lathe(0, 0, [(0, .244), (.096, .303), (.927, .292),
                      (.97, .336), (1.054, .27)], GREEN, 18)
        m.lathe(0, 0, [(1.052, .203), (1.061, .203)], INK, 18)
        for j in range(14):
            a = j*tau/14
            m.box(.301*cos(a), .301*sin(a), .512, .023, .042, .766, IRON, angle=a)
    elif name == "bike_rack":
        for s in (-1, 1):
            pole(m, s*.49, 0, .78, .042, TEAL)
        m.loft([rect(0, 0, .755, 1.066, .089), rect(0, 0, .879, .966, .09)], TEAL)
    elif name == "bollard":
        m.lathe(0, 0, [(0, .12), (.126, .094), (.742, .086), (.865, .073)], TEAL, 12)
        m.lathe(0, 0, [(.681, .093), (.756, .09)], CREAM, 12)
    elif name == "bus_shelter":
        for s in (-1, 1):
            for k in (-1, 1):
                pole(m, s*1.77, k*.676, 2.36, .048)
            m.box(s*1.77, 0, 1.21, .064, 1.366, 1.891, "568392")
        m.box(0, -.668, 1.214, 3.54, .11, 1.834, "496675")
        m.box(0, -.603, 1.532, 3.54, .056, .079, CREAM)
        m.box(0, 0, 2.371, 3.88, 1.742, .191, IRON, .061)
        m.box(0, .874, 2.371, 3.79, .034, .118, TEAL)
        m.box(1.139, -.549, 1.415, .92, .093, 1.47, "e9cb7e")
        m.box(1.139, -.483, 1.579, .745, .045, .962, CREAM)
        for j in range(7):
            m.box(1.151, -.449, 1.229+.116*j, .65-.068*(j%3), .033, .035, TEAL)
        bench = build_mesh("bench")
        append(m, bench, (-.469, -.068, 0))
    elif name == "planter":
        m.loft([rect(0, 0, 0, 1.21, .661, .035), rect(0, 0, .55, 1.454, .793, .061)], "a78f74")
        m.box(0, 0, .554, 1.339, .702, .042, "644139", .048)
        for i in range(6):
            x = -.55+.215*i
            blob(m, x, 0, .678, .187, .273, .228, ("5e7e34", "6e9637")[i%2])
            blob(m, x, .12, .844, .058, .083, .065, ("d5893f", "b93267")[i%2], 5)


def append(m, submesh, offset):
    for face, color in zip(submesh.faces, submesh.colors):
        m.face([tuple(p+d for p, d in zip(submesh.verts[i], offset)) for i in face], color)


def construction(m, name):
    if name in ("roadblock", "barricade"):
        length, height = (5, 1.21) if name == "roadblock" else (2, .91)
        for s in (-1, 1):
            x = s*.381*length
            m.box(x, 0, .056, .179, .677, .112, INK)
            m.box(x, 0, height/2, .111, .119, height, IRON)
            if name == "roadblock":
                m.lathe(x, 0, [(1.354, .097), (1.514, .081)], "Orange", 8)
        for z in (height, height-.429):
            m.box(0, 0, z, length, .172, .274, CREAM, .031)
            for i in range(round(length/.4)):
                x = -length/2+.176+i*.4
                m.loft([rect(x-.056, 0, z-.136, .187, .181),
                        rect(x+.056, 0, z+.136, .187, .181)], "Orange")
    elif name == "barrier":
        m.loft([rect(0, 0, z, 2.927, depth, .021)
                for z, depth in [(0, .637), (.151, .637), (.47, .263), (.884, .182)]], "b4b1a5")
        for s in (-1, 1):
            m.box(s*1.19, 0, .739, .172, .259, .128, "Orange")
    elif name == "ramp":
        m.loft([[(-1.86, -3, z), (1.86, -3, z), (1.86, 3, h), (-1.86, 3, h)]
                for z, h in [(0, 0), (.042, 1.19)]], "515f64")
        for s in (-1, 1):
            for i in range(11):
                x, y = s*1.756, -2.76+i*.541
                z = .052+(y+3)*.19133
                m.loft([[(x+u, y+v, z+v*.19133+dz)
                         for u, v in [(-.096, -.25), (.096, -.25), (.096, .25), (-.096, .25)]]
                        for dz in (0, .035)], ("Orange", CREAM)[i%2])
    elif name == "dumpster":
        m.loft([rect(0, 0, .141, 1.809, 1.122, .039),
                rect(0, 0, 1.301, 2.076, 1.332, .048)], GREEN)
        m.box(0, 0, 1.349, 2.091, 1.359, .115, INK, .038)
        for s in (-1, 1):
            m.box(s*.741, 0, .112, .199, 1.119, .207, IRON)
            m.box(s*.741, .649, .856, .096, .131, .78, IRON)
        m.box(0, .661, .819, .632, .069, .292, CREAM, .027)
        for i in range(11):
            m.box(-.897+i*.181, 0, 1.42, .042, 1.248, .034, IRON)
    elif name == "fence":
        for x in (-1.48, 1.48):
            pole(m, x, 0, 1.891, .041, IRON)
        for z in (.116, 1.8):
            m.box(0, 0, z, 3, .05, .046, IRON)
        for i in range(-12, 13):
            for s in (-1, 1):
                x0 = i*.18
                bottom, top = max(-1.482, x0-.822), min(1.482, x0+.822)
                if top <= bottom:
                    continue
                m.loft([rect(x*s, 0, .94+x-x0, .018, .017)
                        for x in (bottom, top)], "76838a")
    elif name == "ac_unit":
        m.box(0, 0, .42, 1.298, .943, .84, "acac9e", .043)
        m.lathe(0, 0, [(.836, .393), (.927, .393)], INK, 14)
        for i in range(4):
            m.box(0, 0, .931+i*.003, .734, .032, .009, "Chrome", angle=pi*i/4)
        for i in range(8):
            m.box(0, .479, .097+i*.089, 1.101, .026, .037, IRON)
    elif name == "corn":
        for j in range(5):
            x, y = -.838+j*.414, .069*(-1)**j
            height = 1.664+.128*sin(j*71)
            m.lathe(x, y, [(0, .023), (height+.192, .013)], "899338", 5)
            for i in range(8):
                s = (-1)**i
                z = height*.379+i*.122
                m.loft([rect(x, y, z, .036, .053),
                        rect(x+s*.166, y, z+.139, .049, .17),
                        rect(x+s*.326, y, z+.198, .027, .025)], ("6a8a36", "799b3b")[i%2])
            blob(m, x+.063, y-.034, 1.027, .065, .055, .194, "edb638", 5)


def neighborhood(m, name):
    if name == "mailbox":
        for s in (-1, 1):
            m.box(s*.195, 0, .227, .092, .391, .443, IRON)
        m.box(0, 0, .719, .614, .55, .791, "236c92", .097)
        m.box(0, 0, 1.126, .616, .556, .122, "165476", .088)
        m.box(0, .284, .979, .431, .038, .057, INK)
        m.box(0, .281, .687, .21, .031, .142, CREAM)
    elif name == "vending":
        m.box(0, 0, .967, .99, .819, 1.931, RED, .051)
        m.box(-.139, .415, 1.207, .61, .057, 1.214, INK)
        for i in range(4):
            for k in range(4):
                m.lathe(-.355+k*.143, .461, [(.681+i*.278, .054), (.863+i*.278, .054)],
                        (TEAL, CREAM, RED, BRASS)[(i+k)%4], 8)
        m.box(.322, .421, 1.232, .207, .062, .61, IRON)
        m.box(.322, .462, 1.417, .161, .043, .091, TEAL)
        m.box(0, .419, .32, .58, .054, .214, INK)
    elif name == "basketball":
        pole(m, 0, 0, 3.44, .071)
        m.box(0, .121, 3.34, 1.789, .134, 1.08, CREAM, .033)
        m.box(0, .201, 3.261, .634, .036, .493, RED)
        m.box(0, .226, 3.261, .551, .029, .417, CREAM)
        m.box(0, .311, 3.063, .145, .261, .102, RED)
        ring(m, .227, 3.06, RED, .612)
        for i in range(10):
            a = tau*i/10
            m.loft([rect(r*cos(a), .612+r*sin(a), z, .011, .013)
                    for r, z in [(.129, 2.746), (.217, 3.06)]], CREAM)
    elif name in ("picnic", "picnic_umbrella"):
        for j in range(5):
            m.box(0, -.316+j*.158, .813, 1.927, .149, .074, WOOD)
        for s in (-1, 1):
            m.box(0, s*.693, .441, 1.909, .318, .074, WOOD)
            for k in (-1, 1):
                m.loft([rect(s*.699, k*.651, 0, .117, .128),
                        rect(s*.699, k*.214, .798, .117, .128)], IRON)
            m.box(s*.699, 0, .346, .105, 1.579, .126, IRON)
        if name == "picnic_umbrella":
            pole(m, 0, 0, 2.565, .029, WOOD)
            for j in range(12):
                a, b = j*tau/12, (j+1)*tau/12
                m.loft([[(r*cos(t), r*sin(t), z+dz)
                         for r, z, t in [(.012, 2.586, a), (1.441, 2.176, a), (1.441, 2.176, b)]]
                        for dz in (-.023, 0)], (RED, CREAM)[j%2])


def tree(m, name):
    seed, height, radius, colors = {
        "tree_maple": (0, 7.9, 2.79, ("74892f", "8b9b3f", "5a7829")),
        "tree_oak": (1, 9.1, 3.84, ("3e6a38", "607d32", "738b44")),
        "tree_locust": (2, 7.5, 2.99, ("a1aa45", "abb44c", "6c8b39")),
        "tree_pine": (3, 9.83, 2.32, ("305b46", "21483d", "38644c"))
    }[name]
    rng = Random(seed)
    r = PROPS[name][0]/2
    m.lathe(0, 0, [(0, r*1.52), (.59, r*1.03), (height*.298, .9*r),
                   (height*.711, .5*r), (height*.81, .25*r)], "584130", 10)
    if name == "tree_pine":
        for i in range(6):
            z, size = 2.126+i*.983, radius-.223*i
            m.lathe(0, 0, [(z, .817*size), (z+.223, size), (z+2.79, .123)], colors[i%3], 9)
        return
    for j in range(8):
        a = tau*j/8+.191
        x, y = radius*.613*cos(a), radius*.613*sin(a)
        z = height*(.61+rng.random()*.148)
        m.loft([rect(0, 0, height*.318+rng.random(), .221, .214),
                rect(.691*x, .691*y, z-.743, .147, .161),
                rect(x, y, z, .102, .112)], "5a4031")
        blob(m, x, y, z, radius*.549, radius*.498, height*(.134+rng.random()*.081),
             rng.choice(colors), 8)
        blob(m, x*.66, y*.66, z+.953, radius*.427, radius*.38, height*.149,
             rng.choice(colors), 7)
    blob(m, 0, 0, height*.818, radius*.626, radius*.691, height*.186, colors[1])


def ring(m, r, z, color, y=0):
    n = 32
    for j in range(n):
        m.loft([[(radius*cos(a), y+radius*sin(a), z+dz) for radius, a in
                 [(r*.918, j*tau/n), (r, j*tau/n), (r, (j+1)*tau/n), (r*.918, (j+1)*tau/n)]]
                for dz in (0, .027)], color)


def effect(m, name):
    if name == "marker":
        m.lathe(0, 0, [(0, .017), (.646, .403), (.771, .374), (.986, .016)], "Orange", 8)
        m.lathe(0, 0, [(.607, .388), (.644, .419)], CREAM, 8)
    elif name == "ring":
        ring(m, 1, 0, "fff2a1")
    elif name == "particle":
        blob(m, 0, 0, 0, .5, .5, .5, "ffffff")
    elif name == "skid":
        m.face(rect(0, 0, 0, .25, 1), "202124")
    elif name in ("light_pool", "scorch"):
        m.face([(cos(tau*j/28), sin(tau*j/28), 0) for j in range(28)],
               "fff2bf" if name == "light_pool" else "29272a")


def build_mesh(name):
    mesh = Mesh()
    if name.startswith("tree_"):
        tree(mesh, name)
    elif name.startswith(("lamp_", "signal_")):
        lighting(mesh, name)
    elif name in ("parking_meter", "street_sign", "stop_sign", "billboard"):
        signage(mesh, name)
    elif name in ("hydrant", "bench", "trash", "bike_rack", "bollard", "bus_shelter", "planter"):
        furniture(mesh, name)
    elif name in ("barricade", "roadblock", "barrier", "ramp", "dumpster", "fence", "ac_unit", "corn"):
        construction(mesh, name)
    elif name in EFFECTS:
        effect(mesh, name)
    else:
        neighborhood(mesh, name)
    if not mesh.verts:
        raise KeyError(name)
    return mesh


def build(name=None):
    for key in [name] if name else (*PROPS, *EFFECTS):
        build_mesh(key).finish(key, True)
        if key in PROPS:
            w, d, h = PROPS[key]
            proxy(key, 0, 0, h/2, w, d, h)
