"""Gridwear on Meridian. All coordinates in metres, +Z towards the entrance."""

from math import cos, pi, sin, tau

from room import box, cyl, shell, surface, text

INK = "#121527"
SLATE = "#2d3452"
STEEL = "#778399"
ICE = "#eaf3ef"
TANGERINE = "#ff5415"
SUN = "#ffbb23"
POOL = "#26dbcd"
VIOLET = "#825dff"
CHROME = "+#bac9da"
LIGHT = "!#ecffff"
AMBER = "!#ff621b"
KITS = ((TANGERINE, INK, ICE), (ICE, SLATE, TANGERINE), (INK, POOL, ICE),
        (POOL, INK, SUN), (SLATE, SUN, ICE), (VIOLET, ICE, INK))


class Display:
    """Place clothing and its fittings in a common frame facing the shopper."""

    def __init__(self, x: float, y: float, z: float, yaw: float):
        self.x, self.y, self.z, self.yaw = x, y, z, yaw
        self.c, self.s = cos(yaw), sin(yaw)

    def point(self, u, v, w):
        return self.x + self.c*u + self.s*w, self.y + v, self.z - self.s*u + self.c*w

    def block(self, u, v, w, width, height, depth, color, tilt=0):
        box(*self.point(u, v, w), width, height, depth, color, self.yaw, tilt)

    def form(self, profile, color, sides=12):
        """Each section gives elevation, horizontal center, depth center and two radii."""
        rings = []
        for v, u, w, rx, rz in profile:
            ring = []
            for i in range(sides):
                angle = i * tau / sides
                x, y, z = self.point(u + rx*cos(angle), v, w - rz*sin(angle))
                ring.append((x, -z, y))
            rings.append(ring)
        surface.loft(rings, color.lstrip("#"))

    def jacket(self, kit):
        main, contrast, piping = kit
        self.form([(0, 0, 0, .212, .112), (.06, 0, 0, .231, .131),
                   (.22, 0, 0, .206, .124), (.45, 0, 0, .258, .145),
                   (.545, 0, 0, .242, .129), (.618, 0, 0, .103, .089)], main)
        self.form([(.59, 0, 0, .124, .103), (.656, 0, 0, .108, .09)], contrast)
        self.form([(.653, 0, 0, .088, .077), (.659, 0, 0, .09, .078)], INK)
        self.form([(.005, 0, 0, .218, .12), (.044, 0, 0, .232, .132)], contrast)
        self.form([(.368, 0, 0, .246, .142), (.423, 0, 0, .259, .147)], contrast)
        self.form([(.428, 0, 0, .26, .148), (.445, 0, 0, .26, .148)], piping)
        for s in (-1, 1):
            # Relaxed sleeves with colored armbands and ribbed cuffs.
            self.form([(-.022, s*.335, .029, .058, .06),
                       (.114, s*.324, .018, .081, .077),
                       (.27, s*.306, -.018, .078, .086),
                       (.46, s*.25, 0, .095, .101),
                       (.535, s*.225, 0, .078, .082),
                       (.574, s*.187, 0, .04, .04)], main, 8)
            self.form([(-.045, s*.34, .032, .055, .058),
                       (.02, s*.334, .026, .069, .069)], contrast, 8)
            self.form([(.307, s*.296, -.014, .088, .096),
                       (.383, s*.274, -.009, .094, .101)], contrast, 8)
            self.form([(.39, s*.272, -.008, .094, .101),
                       (.411, s*.265, -.006, .096, .102)], piping, 8)
            self.block(s*.117, .166, .103, .018, .123, .031, contrast, -.6*s)
        self.block(0, .316, .126, .012, .56, .052, INK)
        self.block(0, .559, .155, .018, .043, .008, ICE)
        self.block(-.103, .497, .123, .096, .056, .033, contrast)
        for i in (-1, 0, 1):
            self.block(-.103 + .021*i, .497, .142, .012, .03, .006, piping, -.38)

    def helmet(self, kit):
        main, contrast, piping = kit
        self.form([(0, 0, 0, .135, .145), (.03, 0, .018, .16, .183),
                   (.108, 0, .013, .164, .191), (.224, 0, -.004, .158, .169),
                   (.291, 0, -.016, .12, .124), (.325, 0, -.02, .056, .06)], main, 16)
        self.form([(.101, 0, .013, .17, .198), (.124, 0, .012, .17, .193),
                   (.2, 0, .013, .166, .176), (.217, 0, .007, .161, .171)], INK, 16)
        self.form([(.198, 0, .014, .167, .179), (.208, 0, .012, .166, .178)], POOL, 16)
        self.form([(.032, 0, .018, .163, .187), (.061, 0, .016, .166, .191)], contrast)
        self.form([(.245, 0, -.007, .155, .165), (.26, 0, -.009, .145, .155)], piping)
        for i in (-1, 0, 1):
            self.block(.022*i, .079, .202, .01, .025, .009, INK, -.35)

    def cap(self, kit):
        main, contrast, piping = kit
        self.form([(0, 0, 0, .111, .115), (.068, 0, 0, .107, .109),
                   (.111, 0, -.01, .075, .08), (.128, 0, -.015, .022, .024)], main)
        self.form([(.01, 0, .114, .099, .092), (.023, 0, .114, .101, .094)], contrast)
        self.block(0, .063, .107, .055, .036, .012, piping)
        self.block(0, .063, .115, .033, .012, .006, contrast, -.3)


def folded(x, y, z, yaw, column, count):
    for i in range(count):
        main, contrast, _ = KITS[(column + i // 2) % len(KITS)]
        layer = Display(x, y + .066*i, z, yaw + .023*((i+column) % 3 - 1))
        layer.block(0, .033, 0, .355, .064, .314, main)
        layer.block(.104, .033, .157, .046, .059, .006, contrast)
        layer.block(-.123, .034, .158, .055, .023, .008, ICE)


def wall(side: int):
    yaw = -side*pi/2
    categories = ("CLUB", "TRACK", "TOUR", "NIGHT") if side < 0 else (
        "SPRINT", "ENDURO", "OVAL", "PIT CREW")
    for bay, name in enumerate(categories):
        z = -1.55 - 2.3*bay
        unit = Display(side*5.91, 0, z, yaw)
        unit.block(0, 1.61, 0, 2.25, 3.22, .15, SLATE)
        for i in range(11):
            unit.block(0, .35+i*.25, .078, 2.21, .015, .014, INK)
        for s in (-1, 1):
            unit.block(s*1.067, 1.58, .21, .045, 3.16, .35, INK)
            unit.block(s*1.067, 1.68, .391, .016, 2.96, .012, STEEL)
        unit.block(0, .106, .31, 2.19, .212, .62, INK)
        for height in (.23, .72, 2.23, 2.67):
            unit.block(0, height, .32, 2.13, .048, .59, STEEL)
            unit.block(0, height-.02, .55, 2.02, .012, .046, LIGHT)
        unit.block(0, 2.93, .263, 2.14, .462, .4, INK)
        text(name, *unit.point(0, 2.93, .477), .21, ICE, yaw, 1.9)
        unit.block(0, 3.19, .28, 2.21, .045, .49, AMBER)
        unit.block(0, 2.04, .328, 2.1, .036, .036, CHROME)
        for i in (-1, 1):
            offset = .496*i
            unit.block(offset, 1.978, .328, .02, .165, .022, CHROME)
            garment = Display(*unit.point(offset, 1.29, .328), yaw)
            garment.jacket(KITS[(bay + (2 if i > 0 else 0) + side) % len(KITS)])
        for i in range(4):
            k = i + bay + side
            Display(*unit.point((i-1.5)*.49, 2.255, .32), yaw).cap(KITS[k % len(KITS)])
            folded(*unit.point((i-1.5)*.49, .255, .34), yaw, k, 4 + k % 3)
            # Lidded boxes with printed size labels.
            unit.block((i-1.5)*.49, .862, .33, .407, .223, .423, INK)
            unit.block((i-1.5)*.49, .983, .33, .421, .047, .434, TANGERINE)
            unit.block((i-1.5)*.49, .864, .546, .126, .062, .012, ICE)
    box(5.54*side, 3.61, -5, .53, .68, 9.94, INK)
    box(5.266*side, 3.53, -5, .028, .081, 9.96, TANGERINE)


def podium(side: int):
    """Full-length race suit on a raised, numbered podium."""
    x = side*4
    kit = KITS[0 if side < 0 else 3]
    main, contrast, piping = kit
    box(x, 1.98, -9.87, 2.4, 3.96, .2, main)
    for i in range(4):
        box(x+.51+i*.163, 2, -9.755, .076, 3.99, .019, contrast, tilt=-.169)
    text("07" if side < 0 else "46", x-.22, 3.159, -9.725, 1.027, INK)
    cyl(x, .139, -9, .778, .278, INK, n=32)
    cyl(x, .257, -9, .785, .049, AMBER, n=32)
    cyl(x, .363, -9, .762, .168, SLATE, n=32)
    cyl(x, .456, -9, .744, .02, STEEL, n=32)
    suit = Display(x, 1.41, -9, -.28*side)
    suit.jacket(kit)
    for s in (-1, 1):
        suit.form([(-.84, s*.147, .015, .077, .078), (-.659, s*.137, 0, .088, .098),
                   (-.49, s*.128, .031, .091, .115), (-.17, s*.109, 0, .112, .126),
                   (.016, s*.098, 0, .114, .111)], contrast)
        suit.form([(-.942, s*.147, .061, .083, .15), (-.883, s*.147, .057, .088, .154),
                   (-.765, s*.144, .005, .08, .09)], INK)
        suit.form([(-.623, s*.135, .012, .092, .107),
                   (-.582, s*.132, .016, .094, .111)], main)
        suit.block(.19*s, -.225, .057, .031, .468, .064, piping, .069*s)
        suit.form([(-.185, s*.352, .044, .036, .031), (-.113, s*.345, .046, .052, .062),
                   (-.036, s*.34, .032, .05, .047)], INK, 8)
    Display(x, 2.063, -9, -.28*side).helmet(kit)


def island(side: int):
    x = 2.86*side
    z = -4.25
    box(x, .12, z, 1.22, .24, 2.87, INK)
    box(x, .23, z, 1.25, .052, 2.9, AMBER)
    box(x, .298, z, 1.33, .089, 2.97, SLATE)
    box(x, .6, z, .128, .53, 2.89, SLATE)
    for end in (-1, 1):
        box(x, .601, z+end*1.393, 1.289, .532, .104, TANGERINE)
        text("GRIDWEAR", x, .602, z+end*1.46, .165, INK, 0 if end > 0 else pi, 1.12)
    box(x, .912, z, 1.34, .115, 2.99, ICE)
    for s in (-1, 1):
        for i in range(5):
            folded(x+s*.364, .345, z+(i-2)*.507, s*pi/2, i+side+s, 4+i % 3)
    for i in (-1, 0, 1):
        center = z + .9*i
        base = 1.318 - .147*abs(i)
        cyl(x, (.97+base)/2, center, .277, base-.97, INK, n=24)
        cyl(x, base, center, .284, .036, CHROME, n=24)
        Display(x, base+.019, center, side*(i-1)*.68).helmet(KITS[(2*side+i) % len(KITS)])
        for s in (-1, 1):
            Display(x+s*.454, .97, center, s*1.1).cap(KITS[(i+s+side) % len(KITS)])


def checkout():
    box(0, 2, -9.91, 5.39, 4, .157, INK)
    for i in range(28):
        box((i-13.5)*.19, 1.172, -9.805, .076, 2.344, .05, SLATE)
    box(0, 2.36, -9.77, 5.394, .041, .073, AMBER)
    for i in range(3):
        box(-2.193 + .197*i, 3.271, -9.757, .129, .7, .092,
            AMBER if i == 2 else TANGERINE, tilt=-.35)
    text("GRIDWEAR", .46, 3.275, -9.736, .766, LIGHT, max_width=3.9)
    text("C I R C L E   C I T Y    /    R A C E   D I V I S I O N", 0, 2.663, -9.74,
         .147, ICE, max_width=4.64)
    box(0, .49, -7.87, 3.36, .98, .818, SLATE)
    box(0, .509, -7.442, 3.31, .829, .053, INK)
    box(0, .148, -7.405, 3.311, .048, .03, AMBER)
    box(0, 1, -7.87, 3.47, .107, .944, ICE)
    for s in (-1, 1):
        for row in range(4):
            for col in range(4):
                if (row+col) % 2 == 0:
                    box(s*(1.066+col*.16), .294+row*.16, -7.403, .16, .16, .025, ICE)
    text("CHECKOUT", 0, .545, -7.389, .251, AMBER, max_width=1.75)
    box(.52, 1.09, -7.82, .47, .074, .339, INK)
    box(.52, 1.203, -7.82, .077, .219, .09, STEEL)
    box(.52, 1.346, -7.804, .489, .29, .076, INK, pitch=-.15)
    box(.52, 1.344, -7.762, .353, .114, .015, SLATE, pitch=-.15)
    box(.81, 1.105, -7.53, .153, .112, .17, INK)
    box(.81, 1.163, -7.53, .109, .007, .107, POOL)
    for i in range(3):
        x = -1.311+i*.34
        box(x, 1.244, -7.899, .288, .38, .131, (TANGERINE, POOL, INK)[i])
        for s in (-1, 1):
            box(x+s*.057, 1.479, -7.91, .011, .105, .013, INK)
        box(x, 1.529, -7.91, .126, .012, .013, INK)
        for k in (-1, 0, 1):
            box(x+.041*k, 1.25, -7.83, .026, .092, .012, ICE, tilt=-.35)


def build() -> dict:
    shell("#747d90", SLATE, INK, TANGERINE)
    # Matte pit lane, painted grid boxes and a tiled start line.
    box(0, .004, -4.05, 2.71, .008, 6.61, SLATE)
    for side in (-1, 1):
        box(side*1.303, .012, -4.05, .083, .01, 6.61, TANGERINE)
        for row in range(4):
            z = -2.39-row*1.089+side*.2
            box(side*1.052, .013, z, .413, .009, .041, ICE)
            box(side*.86, .013, z+.135, .039, .009, .248, ICE)
        wall(side)
        podium(side)
        island(side)
        for x in (1.29, 4.52):
            box(x*side, 4.03, -5, .194, .335, 9.86, SLATE)
            box(x*side, 3.856, -5, .079, .026, 9.64, LIGHT)
        for i in range(5):
            box(side*2.93, 3.893, -1.28-i*1.83, 3.15, .134, .238, SLATE)
            box(side*2.93, 3.806, -1.28-i*1.83, 2.99, .044, .134, LIGHT)
    for row in range(3):
        for col in range(12):
            box((col-5.5)*.21, .013, -1.16+.21*(row-1), .21, .009, .21,
                ICE if (row+col) % 2 else INK)
    checkout()
    return dict(
        clerk=[0, -8.91, pi],
        till=[0, -6.66],
        guests=[[-4.52, -3.71, pi/2], [2.91, -2.03, 0]],
        obstacles=[
            [-6, -9.67, -5.29, -.43], [5.29, -9.67, 6, -.43],
            [-4.79, -9.79, -3.21, -8.21], [3.21, -9.79, 4.79, -8.21],
            [-3.53, -5.745, -2.19, -2.755], [2.19, -5.745, 3.53, -2.755],
            [-1.735, -8.342, 1.735, -7.398],
        ],
    )
