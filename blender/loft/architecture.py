"""Mass Avenue penthouse, including the perimeter of the walkable roof."""
from math import atan2, ceil, cos, hypot, pi, sin, tau
from random import Random

from kit import ball, box, col, cyl, mat, mesh, rod

bronze = mat("Champagne bronze", "c09252", .31, .73)
steel = mat("Powder coat", "202329", .38, .38)
plaster = mat("Travertine", "e5d6bd", .77)
walnut = mat("Smoked walnut", "614333", .43)
opal = mat("Opaline pendant", "ffe0ad", .33, glow=3.7)
cove = mat("Concealed ribbon", "ffbc68", .41, glow=2.2)
glass = mat("Glass_loft", "9ccbd5", .11, .03, alpha=.084)
balustrade = mat("Glass_terrace", "85bcc4", .13, .05, alpha=.19)


def solid(name, pos, size, color):
    box(name, pos, size, color)
    col(name, pos, size)


def segment(a, b, h, height, depth, surface, solid=False):
    dx, dz = b[0]-a[0], b[1]-a[1]
    center = ((a[0]+b[0])/2, h, (a[1]+b[1])/2)
    angle = -atan2(dz, dx)
    size = (hypot(dx, dz)+.005, height, depth)
    box("Rail", center, size, surface, yaw=angle)
    if solid:
        col("Rail", center, (size[0]+.02, 1.22, .11), angle)


def sheet(a, b, bottom, top, color):
    mesh("Pane", [(x, y, z) for (x, z), y in
                   [(a, bottom), (a, top), (b, top), (b, bottom)]], [(0, 1, 2, 3)], color)


def windows(a, b, bays):
    x, z = a
    dx, dz = b[0]-x, b[1]-z
    sheet(a, b, .025, 3.91, glass)
    col("Glazing", (x+dx/2, 1.97, z+dz/2),
        (hypot(dx, dz), 3.94, .065), -atan2(dz, dx))
    segment(a, b, .056, .098, .14, steel)
    segment(a, b, 3.85, .20, .17, steel)
    segment(a, b, 3.39, .039, .126, steel)
    for j in range(bays+1):
        p, q = x+dx*j/bays, z+dz*j/bays
        w = .119 if j in (0, bays) else .059
        box("Mullion", (p, 1.98, q), (w, 3.95, w), steel)
        box("Cap", (p, .17, q), (w+.008, .06, w+.008), bronze)


def terrace_edge():
    arc = [(7.55 + 3*cos(i*pi/24), 11.05 + 3*sin(i*pi/24)) for i in range(13)]
    outline = [(10.55, -13.98), *arc, *[(-x, z) for x, z in reversed(arc)], (-10.55, -13.98)]
    mesh("Roof paving", [(x, .004, z) for x, z in outline], [tuple(reversed(range(len(outline))))],
         "a99783")
    for a, b in zip(outline, outline[1:]+outline[:1]):
        steps = ceil(hypot(a[0]-b[0], a[1]-b[1]) / 1.85)
        segment(a, b, .09, .18, .155, steel)
        segment(a, b, 1.16, .051, .073, bronze, True)
        segment(a, b, .183, .012, .098, cove)
        sheet(a, b, .16, 1.15, balustrade)
        for i in range(steps):
            x = a[0]+(b[0]-a[0])*i/steps
            z = a[1]+(b[1]-a[1])*i/steps
            box("Stanchion", (x, .63, z), (.035, 1.08, .042), steel)
    for i in range(24):
        z = 9.51 + .185*i
        w = 7.55 + (9-max(0, z+.18-11.05)**2)**.5
        box("Ipe deck", (0, .007, z+.09), (w*2-.14, .009, .18),
            ["a67954", "936648", "aa805c", "996b49", "9e7557"][i%5])
    # A bar-height overlook with a brass foot rail and inset top.
    for x in [-7.42, -4.65]:
        solid("Overlook", (x, .52, 13.56), (.12, 1.04, .41), steel)
    solid("Overlook", (-6.04, 1.045, 13.56), (3.08, .082, .48), walnut)
    rod("Footrest", (-7.44, .23, 13.38), (-4.6, .23, 13.38), .025, bronze)


def floors():
    col("Roof slab", (0, -.11, 0), (21.45, .22, 28.8))
    terrace_edge()
    box("Shadow reveal", (0, .003, -1.25), (18.04, .008, 21.5), "5e4331")
    palette = ["b98d67", "bf9670", "c39870", "bc9067", "b48560", "c19b76",
               "b08766", "ba936d", "c49972", "b69170"]
    rng = Random(317)
    for i in range(72):
        start = -12
        while start < 9.5:
            end = min(9.5, start+rng.uniform(.65 if start == -12 else 2.65, 4.4))
            if 9.5-end < .45:
                end = 9.5
            x = -9 + i*.25
            tone = rng.choice(palette)
            pigment = mat("Oak " + tone, tone, .44)
            sheet_floor = [(x+.003, .011, start+.003), (x+.003, .011, end),
                           (x+.25, .011, end), (x+.25, .011, start+.003)]
            mesh("Sawn oak", sheet_floor, [(0, 1, 2, 3)], pigment)
            # Tapered streaks, each along the grain, vary with the board.
            for _ in range(2):
                u = x + rng.uniform(.012, .231)
                v = rng.uniform(start, start+(end-start)*.33)
                mesh("Oak ray", [(u, .0125, v), (u+.003, .0125, (end+v)/2),
                                  (u+.007, .0125, end-.03)], [(0, 1, 2)], "ad8260")
            start = end
    for x in (-8.74, 3.41):
        box("Inlay", (x, .013, -1.25), (.018, .002, 21.5), bronze)
    for z in (-11.65, 9.21):
        box("Inlay", (-2.66, .013, z), (12.15, .002, .018), bronze)


def envelope():
    solid("North facade", (0, 1.97, -12.095), (18.24, 3.96, .19), plaster)
    solid("East core", (9.09, 1.97, -8), (.18, 3.96, 8.12), walnut)
    solid("Bath", (6.35, 1.97, -4), (5.32, 3.96, .16), plaster)
    for z, d in [(-2, 4), (5.75, 7.5)]:
        solid("Gallery", (3.7, 1.97, z), (.16, 3.96, d), plaster)
        box("Shadow gap", (3.613, .067, z), (.022, .11, d), bronze)
    box("Door head", (3.7, 3.47, 1), (.19, .96, 2.01), walnut)
    for z in (0, 2):
        box("Door pocket", (3.7, 1.5, z), (.21, 3, .062), bronze)
    windows((-9, -12), (-9, 9.5), 10)
    windows((9, -4), (9, 9.5), 6)
    windows((-9, 9.5), (-3, 9.5), 3)
    windows((1, 9.5), (9, 9.5), 4)
    segment((-3, 9.5), (1, 9.5), 3.81, .29, .16, steel)
    segment((-3, 9.5), (1, 9.5), .016, .012, .14, bronze)
    for x in (-3.09, 1.09):
        rod("Slide pull", (x, .87, 9.38), (x, 1.84, 9.38), .019, bronze)
        for y in (.92, 1.79):
            rod("Spacer", (x, y, 9.38), (x, y, 9.51), .018, bronze)
    # Floating crown with a wood-lined overhang.
    box("Soffit", (0, 4.04, -1.1), (19.52, .18, 23.37), walnut)
    box("Fascia", (0, 4.22, -1.1), (19.6, .2, 23.44), steel)
    box("Ceiling", (0, 3.956, -1.25), (17.5, .022, 21), "f1e9da")
    for x in (-8.77, 8.77):
        box("Wall washer", (x, 3.926, -1.25), (.033, .03, 21.05), cove)
    for z in (-11.78, 9.28):
        box("Wall washer", (0, 3.926, z), (17.54, .03, .033), cove)
    for x in (1.9, -7.4, 7.52):
        for z in (-9.3, -5.8, -2.3, 1.2, 4.7, 8.2):
            cyl("Can", (x, 3.934, z), .107, .026, steel, 16)
            cyl("Downlight", (x, 3.916, z), .073, .018, opal, 16)


def pendant():
    x, z = -4.25, 4.6
    cyl("Canopy", (x, 3.916, z), .53, .064, steel, 40)
    for i in range(11):
        angle = i*2.4
        radius = .29+.118*i
        u, v = x + radius*cos(angle), z + .78*radius*sin(angle)
        y = 2.39+.089*i
        rod("Cord", (u, y, v), (u, 3.948, v), .007, steel, 6)
        cyl("Ferrule", (u, y+.177, v), .049, .176, bronze, 12)
        size = .27 + .049*(i%3)
        ball("Opaline", (u, y, v), (size, .31, size), opal)
        cyl("Finial", (u, y-.154, v), .037, .031, bronze, 10)
    for r, h in ((1.51, 3.25), (1.12, 2.92)):
        ring = [(x+r*cos(tau*i/52), h+.205*sin(tau*i/52), z+r*sin(tau*i/52)) for i in range(52)]
        for a, b in zip(ring, ring[1:]+ring[:1]):
            rod("Orbit", a, b, .018, bronze, 6)


def foyer():
    for i in range(60):
        x = -1.15 + .168*i
        box("Slat", (x, 1.97, -11.938), (.156, 3.94, .126),
            ["503527", "604233", "724932", "664434"][i%4])
    for i in range(8):
        z = -11.5+i
        box("Lift lining", (8.95, 1.97, z), (.1, 3.94, .99), plaster)
    lift = mat("Brushed titanium", "867862", .29, .67)
    solid("Lift alcove", (8.791, 1.54, -8), (.27, 3.08, 2.75), steel)
    for direction in (-1, 1):
        box("Door", (8.638, 1.34, -8+.5*direction), (.052, 2.68, .984), lift)
        for i in (1, 2):
            box("Door fluting", (8.602, 1.34, -8+direction*(.65+.04*i)),
                (.02, 2.68, .012), bronze)
        box("Lit reveal", (8.635, 1.34, -8+1.053*direction), (.043, 2.68, .024), cove)
    box("Lift panel", (8.61, 1.29, -6.82), (.1, .46, .206), bronze, .018)
    rod("Call", (8.54, 1.31, -6.82), (8.59, 1.31, -6.82), .043, opal, 18)
    for s in (-1, 1):
        rod("Chevron", (8.6, 2.93, -8+.137*s), (8.6, 2.799, -8), .016, opal)
    box("Entry rug", (5.69, .02, -8), (4.8, .016, 3.4), "314448")
    for s in (-1, 1):
        for f in (.07, .14):
            box("Woven border", (5.69, .03, -8+s*(1.7-f)), (4.66, .002, .019), "d0a772")
    # Diptych: a split sun in relief over a muted river.
    for panel in (0, 1):
        x = 2.92+panel*1.79
        box("Frame", (x, 2.12, -11.783), (1.72, 2.44, .11), bronze, .015)
        box("Gesso", (x, 2.12, -11.715), (1.66, 2.38, .04), ["e8d8b8","2b4548"][panel])
        coords = [(3.815+(.78*cos(i*pi/42+pi/2+panel*pi))+.053*(2*panel-1),
                   2.37+.78*sin(i*pi/42+pi/2+panel*pi), -11.68) for i in range(43)]
        mesh("Eclipse", coords, [tuple(range(43))], ["c95831", "e7b560"][panel])
        for j in range(9):
            box("River", (x, 1.12+j*.052, -11.673), (1.64, .021, .016), bronze)
    for i in range(34):
        x = .04+i*.102
        box("Timber ceiling", (x, 3.895, -6.86), (.063, .1, 9.95), walnut)
    solid("Entry credenza", (3.8, .45, -11.28), (3.9, .83, .65), walnut)
    box("Credenza cap", (3.8, .901, -11.28), (4, .073, .69), plaster, .016)
    for i in range(38):
        box("Fluted face", (1.92+i*.102, .45, -10.93), (.065, .79, .062), "916345")


def build():
    floors()
    envelope()
    pendant()
    foyer()
