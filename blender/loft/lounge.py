"""West lounge, built in local Three coordinates with metres as units."""

from math import copysign, cos, pi, sin, tau

from kit import ball, box, col, cyl, mat, mesh, rod


def _power(value, exponent):
    return copysign(abs(value) ** exponent, value)


def _soft(name, center, size, fabric, yaw=0, lean=0, curve=.34):
    """A stuffed cushion with rounded corners and a slightly domed centre."""
    x, y, z = center
    w, h, d = size
    c, s = cos(yaw), sin(yaw)

    def vertex(a, b, f):
        a *= w / 2
        b *= h / 2
        f = f * d / 2 - b * lean
        return (x + c * a + s * f, y + b, z + c * f - s * a)

    n = 24
    verts = [vertex(0, -1, 0)]
    faces = []
    for i in range(1, 12):
        t = (i / 12 - .5) * pi
        r = cos(t) ** curve
        for j in range(n):
            a = j * tau / n
            verts.append(vertex(r * _power(cos(a), curve), _power(sin(t), curve),
                                r * _power(sin(a), curve)))
            k = 1 + (i - 1) * n + j
            m = 1 + (i - 1) * n + (j + 1) % n
            if i == 1:
                faces.append((0, k, m))
            else:
                faces.append((k - n, k, m, m - n))
    top = len(verts)
    verts.append(vertex(0, 1, 0))
    for j in range(n):
        faces.append((top, top - n + (j + 1) % n, top - n + j))
    mesh(name, verts, faces, fabric, smooth=True)


def _sectional(cream, sand, rust, teal, wood):
    # A low continuous walnut plinth under six individually padded modules.
    box("SetteePlinth", (-3.72, .106, 2.77), (4.09, .16, 1.02), wood, .04)
    box("SetteeReturn", (-2.13, .106, 4.37), (.96, .16, 2.2), wood, .04)
    col("Settee", (-3.72, .32, 2.77), (4.2, .64, 1.16))
    col("SetteeReturn", (-2.13, .32, 4.43), (1.14, .64, 2.16))
    for i in range(4):
        x = -5.34 + i * 1.07
        _soft("CloudSeat", (x, .319, 2.78), (1.086, .377, 1.27), cream)
        _soft("CloudBack", (x, .615, 2.32), (1.085, .64, .37), cream, lean=.16)
    for z in (3.94, 5.01):
        _soft("CloudSeat", (-2.115, .319, z), (1.245, .377, 1.085), cream)
    for z in (2.995, 4.012):
        _soft("CloudBack", (-1.661, .615, z), (1.05, .64, .35), cream, -pi/2, .16)
    _soft("Bolster", (-5.736, .553, 2.895), (.36, .43, .971), cream)
    _soft("Pillow", (-5.29, .72, 2.665), (.554, .591, .238), teal, .31, .35, .55)
    _soft("Pillow", (-4.93, .66, 2.78), (.48, .46, .244), sand, -.19, .49, .55)
    _soft("Pillow", (-2.377, .714, 2.71), (.63, .584, .263), rust, -.63, .39, .57)
    _soft("Pillow", (-2.005, .695, 3.578), (.52, .535, .22), sand, -1.41, .42, .5)


def _carpet(sand, cream, teal, rust):
    box("Pile", (-4.32, .013, 4.58), (5.92, .026, 4.79), sand, .012)
    # Curving inlaid bands and a sunset disc woven into the southern border.
    cyl("Sun", (-5.201, .027, 6.149), .49, .002, rust, n=48)
    for i in range(10):
        width = .034 if i != 6 else .11
        radius = .69 + i * .091
        verts = []
        for j in range(33):
            a = pi * j / 32
            for r in (radius, radius + width):
                verts.append((-3.95 + cos(a) * r, .029 + i * .00015, 5.026 + sin(a) * r))
        faces = [(j, j + 2, j + 3, j + 1) for j in range(0, 64, 2)]
        mesh("WovenArc", verts, faces, teal if i == 6 else cream)
    for i in range(3):
        for side in (-1, 1):
            box("Selvedge", (-4.32, .027, 4.58 + side * (2.2 + i * .053)),
                (5.75, .002, .018), cream)
    for j in range(80):
        box("Fringe", (-7.19 + j * .0725, .007, 7.008), (.03, .014, .087), cream)


def _chair(rust, wood, gold):
    x, z, yaw = -6.33, 5.61, 2.05
    cyl("Swivel", (x, .063, z), .376, .071, wood, n=36)
    cyl("Swivel", (x, .156, z), .091, .129, gold)
    _soft("ClubSeat", (x, .347, z), (1.138, .344, 1.04), rust, yaw, curve=.69)
    # A continuous rolled back that dips into the armrests at each end.
    verts, faces = [], []
    for j in range(33):
        t = j / 32
        a = (t - .5) * 3.95
        h = .38 + .316 * sin(pi * t)
        for k in range(12):
            v = tau * k / 12
            r = .498 + .114 * _power(cos(v), .69)
            y = .284 + h * (.5 + .5 * _power(sin(v), .54))
            verts.append((x + r * sin(a - yaw), y, z - r * cos(a - yaw)))
            if j:
                p, q = j * 12 + k, j * 12 + (k + 1) % 12
                faces.append((p - 12, q - 12, q, p))
    faces.extend([tuple(range(11, -1, -1)), tuple(range(384, 396))])
    mesh("ClubShell", verts, faces, rust, smooth=True)
    col("ClubChair", (x, .37, z), (1.04, .74, 1.0), yaw)


def _tables(wood, stone, gold, teal, rust, cream):
    x, z = -4.179, 4.625
    cyl("FlutedDrum", (x, .183, z), .464, .307, wood, n=48)
    for i in range(40):
        a = tau * i / 40
        cyl("Reeding", (x + .464 * sin(a), .19, z + .464 * cos(a)), .031, .274, wood, n=8)
    cyl("UnderRim", (x, .33, z), .697, .02, gold, n=48)
    cyl("Travertine", (x, .38, z), .739, .084, stone, n=56)
    cyl("Bullnose", (x, .431, z), .739, .018, stone, n=56, top=.715)
    col("CocktailTable", (x, .222, z), (1.297, .444, 1.297))
    for i, color in enumerate((teal, rust)):
        y = .443 + i * .053
        for dy in (0, .047):
            box("Folio", (x + .22, y + dy, z + .139), (.326, .006, .412), color, yaw=.25 - i * .33)
        box("Leaves", (x + .22, y + .023, z + .139), (.313, .044, .404), cream, yaw=.25 - i * .33)
    # A pair of thrown vessels with dark recessed openings.
    for dx, dz, r, h, color in ((-.25, -.18, .146, .33, teal), (-.276, .109, .098, .21, rust)):
        ball("Vessel", (x + dx, .44 + h * .404, z + dz), (2*r, h * .87, 2*r), color)
        cyl("Neck", (x + dx, .44 + h * .88, z + dz), r * .397, .26 * h, color)
        cyl("Mouth", (x + dx, .442 + h * 1.01, z + dz), r * .306, .004, wood)
    cyl("SideFoot", (-5.93, .055, 4.305), .27, .052, wood, top=.24)
    cyl("Stem", (-5.93, .282, 4.305), .04, .44, gold)
    cyl("SideTop", (-5.93, .511, 4.305), .325, .055, wood, n=32)
    col("SideTable", (-5.93, .27, 4.305), (.517, .54, .517))


def _audio(wood, gold, black, cream, teal, rust, light):
    x, z = -.5, 6.55
    col("HiFi", (x, .36, z), (.61, .72, 2.67))
    box("RecordCabinet", (x, .39, z), (.61, .52, 2.66), wood, .024)
    box("ShadowReveal", (x - .309, .39, z), (.014, .416, 2.53), black)
    for side in (-1, 1):
        for dx in (-.19, .19):
            cyl("Ferrule", (x + dx, .077, z + side * 1.17), .029, .154, gold, n=8)
        for j in range(16):
            box("Tambour", (x - .332, .39, z + side * (.505 + j * .048)), (.041, .41, .035), wood, .006, segments=1)
        sz = z + side * .995
        box("Monitor", (x, .894, sz), (.365, .488, .334), black, .021)
        for y, r in ((.831, .119), (1.033, .049)):
            rod("SpeakerTrim", (x - .181, y, sz), (x - .194, y, sz), r, gold, n=24)
            rod("Driver", (x - .193, y, sz), (x - .202, y, sz), r * .9, black, n=24)
            ball("DriverCap", (x - .203, y, sz), (.03, r * .62, r * .62), wood)
    for j in range(20):
        box("VinylSleeve", (x - .32, .36, z - .427 + j * .044), (.036, .34, .035),
            (cream, wood, black, teal, rust, black, black)[j % 7])
    box("Deck", (x, .697, z), (.452, .094, .674), black, .017)
    cyl("Platter", (x, .753, z - .065), .197, .022, gold, n=32)
    cyl("LP", (x, .767, z - .065), .18, .008, black, n=32)
    cyl("Label", (x, .773, z - .065), .059, .006, rust)
    rod("Pickup", (x + .148, .81, z + .234), (x - .052, .794, z + .072), .009, gold)
    cyl("ToneArm", (x + .148, .78, z + .234), .032, .078, gold)
    box("Power", (x - .228, .699, z + .261), (.008, .015, .052), light)


def build():
    cream = mat("Boucle", "#f1e4cf", .92)
    sand = mat("Sisal", "#b69d82", .94)
    rust = mat("PaprikaVelvet", "#ba5532", .78)
    teal = mat("Petrol", "#184343", .66)
    wood = mat("SmokedOak", "#563526", .48)
    gold = mat("ChampagneBrass", "#d1a066", .31, .78)
    stone = mat("HonedStone", "#dbc7ae", .36)
    black = mat("CarbonHiFi", "#212127", .41, .22)
    light = mat("EMIS_OpaqueOpal", "#ffcf8b", glow=2.1)
    _carpet(sand, cream, teal, rust)
    _sectional(cream, sand, rust, teal, wood)
    _chair(rust, wood, gold)
    _tables(wood, stone, gold, teal, rust, cream)
    _audio(wood, gold, black, cream, teal, rust, light)
    cyl("ReadingFoot", (-6.53, .06, 2.85), .244, .065, stone)
    cyl("ReadingPole", (-6.53, .891, 2.85), .022, 1.64, gold)
    for dx, y, dz, r in ((.19, 1.68, .02, .33), (-.112, 1.343, .121, .274), (-.116, 1.892, -.066, .225)):
        rod("Branch", (-6.53, y - .19, 2.85), (-6.53 + dx, y, 2.85 + dz), .014, gold)
        ball("Opaline", (-6.53 + dx, y, 2.85 + dz), (r, r, r), light)
