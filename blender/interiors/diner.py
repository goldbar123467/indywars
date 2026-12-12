"""Pork Authority, a race-week tenderloin and sugar cream pie counter."""
from math import pi

from room import box, cyl, shell, steel, surface, text

RED = "#da3737"
BERRY = "#852433"
IVORY = "#fff1d1"
VANILLA = "!#ffdf99"
NEON = "!#ff5146"
MINT = "#52c6b4"
JADE = "#166e6f"
INK = "#182f39"
SILVER = "+#bad0d2"
BRASS = "+#f4b963"
GOLD = "#ffb527"


def lathe(x, z, profile, color, n=20):
    mesh = steel if color.startswith("+") else surface
    mesh.lathe(x, -z, profile, color.lstrip("+#"), n)


def sandwich(x, y, z):
    cyl(x, y+.012, z, .184, .025, IVORY, n=24)
    for j, (radius, c) in enumerate([
        (.098, "#d98742"), (.124, "#6aab43"), (.16, "#a14718"),
        (.156, "#d77625"), (.097, "#e4481d"), (.10, "#ffc663"),
    ]):
        cyl(x, y+.038+j*.022, z, radius, .024, c, n=12)
    cyl(x, y+.168, z, .076, .019, "#f5ab54")
    cyl(x, y+.204, z, .003, .074, "#bc7937", n=6)
    box(x+.021, y+.235, z, .048, .032, .004, RED)


def booth(side, z):
    x = side*4.77
    for facing in (-1, 1):
        seat = z+.904*facing
        back = z+1.155*facing
        box(x, .18, seat, 2.23, .36, .66, INK)
        box(x, .354, seat, 2.32, .045, .73, SILVER)
        box(x, .456, seat, 2.295, .16, .69, RED)
        box(x, .83, back, 2.325, 1.035, .21, BERRY)
        for i in range(11):
            center = x+(i-5)*.205
            box(center, .91, back-.112*facing, .19, .77, .092, RED)
            cyl(center, 1.289, back-.112*facing, .094, .09, RED, "z", 12)
        box(x, .965, back-.164*facing, 2.27, .047, .018, IVORY)
        box(x, 1.35, back, 2.32, .03, .14, SILVER)
    for dx in (-.58, .58):
        cyl(x+dx, .39, z, .056, .78, SILVER)
        cyl(x+dx, .04, z, .205, .08, INK)
    box(x, .77, z, 2.02, .09, .847, SILVER)
    box(x, .82, z, 2, .026, .832, IVORY)
    # Chrome napkin dispenser, condiment bottles and soda straw.
    box(x+.781*side, .947, z, .178, .222, .135, SILVER)
    box(x+.781*side, 1.064, z, .13, .062, .03, "#ffffff")
    for dz, color in [(-.122, RED), (.122, GOLD)]:
        lathe(x+.564*side, z+dz, [(.836, .046), (.975, .046), (1.024, .025),
                                 (1.046, .02), (1.08, .007)], color, 10)
    sandwich(x-.306*side, .836, z-.19)
    cyl(x-.687*side, .926, z+.133, .059, .18, RED)
    cyl(x-.687*side, 1.016, z+.133, .064, .016, IVORY)
    box(x-.673*side, 1.079, z+.133, .01, .142, .011, MINT, tilt=-.18*side)
    pendant(x, z, 2.47)


def pendant(x, z, base):
    cyl(x, (4.2+base+.3)/2, z, .019, 3.9-base, INK, n=8)
    lathe(x, z, [(base, .324), (base+.04, .324), (base+.14, .203),
                 (base+.244, .145), (base+.261, .065), (base+.324, .061)], RED)
    cyl(x, base-.006, z, .302, .023, VANILLA, n=24)
    cyl(x, base+.054, z, .31, .021, BRASS, n=24)


def marquee():
    # Enamel backplate and lit double pinstripe.
    box(0, 3.185, -9.794, 6.04, 1.62, .24, BERRY)
    box(0, 3.185, -9.648, 5.9, 1.482, .072, INK)
    for y in (2.475, 3.893):
        box(0, y, -9.597, 5.81, .024, .024, NEON)
    for x in (-2.9, 2.9):
        box(x, 3.18, -9.597, .024, 1.414, .024, NEON)
    for i in range(24):
        cyl((i-11.5)*.25, 2.381, -9.654, .032, .07, VANILLA, "z", 8)
    text("PORK", .672, 3.51, -9.581, .5, VANILLA, max_width=3.72)
    text("A U T H O R I T Y", .672, 2.982, -9.58, .296, IVORY, max_width=3.75)
    text("TENDERLOINS   /   CIRCLE CITY", .672, 2.66, -9.58, .111, MINT)
    # Circular pig crest with little triangular-angled ears and a gold crown.
    x = -2.047
    for j, (r, color) in enumerate([(.602, VANILLA), (.563, BERRY), (.446, "#ff9393")]):
        cyl(x, 3.152, -9.593+j*.035, r, .034, color, "z", 40)
    for s in (-1, 1):
        box(x+s*.33, 3.462, -9.537, .208, .218, .037, "#ff9393", tilt=s*.23)
        cyl(x+s*.189, 3.262, -9.491, .051, .03, INK, "z")
        cyl(x+s*.185, 3.28, -9.468, .014, .022, IVORY, "z", 8)
    cyl(x, 3.032, -9.48, .188, .065, RED, "z", 24)
    for s in (-1, 1):
        cyl(x+s*.069, 3.032, -9.44, .032, .03, BERRY, "z", 12)
    for i in (-1, 0, 1):
        box(x+i*.108, 3.604, -9.486, .095, .157, .033, GOLD, tilt=-i*.29)
    box(x, 3.546, -9.47, .333, .049, .04, GOLD)
    menus = [
        ("OFF THE GRILL", "TENDERLOIN     8", "SLAW DOG       6", "CURLY FRIES    3"),
        ("PIE & MALTS", "SUGAR CREAM    4", "CHERRY PIE     4", "THICK MALT     5"),
    ]
    for side, menu in zip((-1, 1), menus):
        x = side*4.477
        box(x, 3.029, -9.873, 2.644, 1.64, .155, BRASS)
        box(x, 3.029, -9.78, 2.537, 1.52, .049, JADE)
        for i, label in enumerate(menu):
            text(label, x, 3.548-i*.34, -9.747, .204 if i == 0 else .151,
                 VANILLA if i == 0 else IVORY, max_width=2.242)
        box(x, 3.378, -9.738, 2.35, .018, .023, MINT)


def service():
    # Back bar with warming shelf, griddle, stacked dishes and soda taps.
    box(0, .49, -9.585, 11.88, .98, .79, JADE)
    box(0, 1, -9.552, 11.921, .074, .88, SILVER)
    for i in range(16):
        x = (i-7.5)*.735
        box(x, .486, -9.163, .708, .846, .04, MINT)
        box(x, .826, -9.129, .23, .033, .035, SILVER)
    box(0, 1.165, -9.549, 4.04, .24, .766, INK)
    for i in range(10):
        cyl((i-4.5)*.38, 1.157, -9.143, .042, .066, RED, "z", 10)
    box(0, 2.044, -9.536, 4.295, .229, .922, SILVER)
    box(0, 1.913, -9.25, 4.122, .047, .216, VANILLA)
    for i in range(5):
        for j in range(5-i%2):
            cyl(-4.755+i*.446, 1.064+.048*j, -9.51, .181, .043, IVORY, n=16)
    box(4, 1.551, -9.578, 2.611, 1.024, .473, INK)
    box(4, 1.868, -9.278, 2.704, .35, .33, RED)
    text("FOUNTAIN", 4, 1.87, -9.098, .156, IVORY)
    for i, col in enumerate((RED, MINT, GOLD, RED, MINT, GOLD)):
        x = 3+i*.4
        box(x, 1.586, -9.218, .253, .175, .183, col)
        cyl(x, 1.429, -9.207, .048, .142, SILVER, n=10)
    # Ribbed counter, footrail and stools.
    z = -7.412
    box(0, .513, z, 9.115, 1.026, .832, JADE)
    for i in range(76):
        box((i-37.5)*.119, .517, z+.432, .094, .837, .035, MINT)
    box(0, .934, z+.453, 9.112, .033, .039, VANILLA)
    box(0, 1.031, z, 9.35, .118, .983, SILVER)
    box(0, 1.099, z, 9.313, .032, .968, IVORY)
    cyl(0, .226, -6.824, .036, 9.142, BRASS, "x")
    for x in (-4.1, -2.66, -1.3, 1.3, 2.66, 4.1):
        cyl(x, .226, -6.935, .029, .239, SILVER, "z", 8)
    for x in (-2.927, -1.872, 1.872, 2.927):
        lathe(x, -6.345, [(0, .235), (.06, .203), (.117, .088),
                          (.602, .055), (.646, .274)], SILVER)
        cyl(x, .691, -6.345, .271, .105, RED, n=24)
        cyl(x, .744, -6.345, .257, .025, BERRY, n=24)
    box(0, .596, -6.937, 1.78, .471, .115, BERRY)
    text("ORDER HERE", 0, .596, -6.866, .146, IVORY, max_width=1.593)
    box(.596, 1.19, -7.484, .53, .15, .443, INK)
    box(.596, 1.391, -7.42, .431, .257, .089, JADE)
    box(.596, 1.391, -7.365, .379, .181, .031, INK)
    text("OPEN", .596, 1.394, -7.343, .083, "!#81ffbd")
    for i in range(3):
        sandwich(1.75+i*.68, 1.12, -7.384)
    # Three-tier pastry case, open at the front.
    for x in (-3.718, -1.532):
        for dz in (-.334, .334):
            box(x, 1.514, z+dz, .051, .8, .051, SILVER)
    for j in range(3):
        y = 1.151+j*.355
        box(-2.625, y, z, 2.275, .051, .736, SILVER)
        box(-2.625, y-.031, z+.326, 2.183, .018, .04, VANILLA)
        if j < 2:
            for i in range(4):
                x = -3.439+i*.54
                cyl(x, y+.058, z, .224, .066, "#bc652b")
                cyl(x, y+.101, z, .208, .033, IVORY if (i+j)%2 else BERRY)
                cyl(x, y+.119, z, .08, .049, "#fff8e4")


def build() -> dict:
    shell(INK, IVORY, "#ffead3", JADE)
    # Inlaid two-tone floor, kept planar to avoid hidden tile walls.
    for row in range(20):
        for col in range(24):
            x, y = col*.5-6, row*.5
            color = "ecdcbf" if (row+col)%2 else "39565a"
            surface.face([(x+u, y+v, .003) for u, v in
                          ((.003,.003),(.497,.003),(.497,.497),(.003,.497))], color)
    obstacles = [[-4.68,-7.905,4.68,-6.788], [-5.97,-10,5.97,-9.093]]
    for side in (-1, 1):
        box(side*5.954, .821, -5, .093, 1.642, 10, JADE)
        for y, col in [(1.567,MINT), (1.677,RED), (3.55,JADE), (3.696,RED)]:
            box(side*5.913, y, -5, .112, .078, 10, col)
        for i, z in enumerate((-1.793, -4.546)):
            booth(side, z)
            lo, hi = (-6,-3.603) if side == -1 else (3.603,6)
            obstacles.append([lo, z-1.267, hi, z+1.267])
            box(side*5.949, 2.562, z, .09, 1.284, 1.826, INK)
            box(side*5.893, 2.562, z, .028, 1.184, 1.725, RED if i else JADE)
            label = ("HOT PIE", "ALL DAY") if i else ("BIG PORK", "TINY BUN")
            for j, line in enumerate(label):
                text(line, side*5.864, 2.771-.421*j, z, .235, IVORY if j else VANILLA,
                     -side*pi/2, 1.484)
        for x in (1.872, 2.927):
            cx = x*side
            obstacles.append([cx-.274,-6.619,cx+.274,-6.071])
        for z in (-1.95, -4.245, -6.534):
            box(side*2.328, 4.137, z, .387, .126, 1.812, SILVER)
            box(side*2.328, 4.056, z, .322, .042, 1.73, VANILLA)
        for x in (1.85, 3.976):
            # Keep the pendant diffusers above the sightline to the menu and crest.
            pendant(x*side, -6.69, 3.562)
    marquee()
    service()
    return dict(clerk=[0, -8.498, pi], till=[0, -6.134],
                guests=[[-2.292, -5.317, .153], [2.563, -3.039, -pi/2]],
                obstacles=obstacles)
