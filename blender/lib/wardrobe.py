"""Costumes, hair and studio accessories for the story cast."""
from math import cos, sin, tau

from lib.shapes import rect

DARK, GOLD, PALE = "22212a", "d8a64b", "f5ecd6"
ROLES = ("kit", "mags", "nell", "bea", "victor", "cass")


def stripe(m, start, end, width, color, depth=.015):
    x, y, z = start
    u, v, w = end
    m.loft([rect(x, y, z, width, depth), rect(u, v, w, width, depth)], color)


def shoulder_panel(t, x, color):
    stripe(t.m, (x, .094, 1.153), (x*1.34, .075, 1.427), .066, color, .058)


def costume(t):
    look, m = t.look, t.m
    if look.style == "kit":
        for s in (-1, 1):
            m.box(s*.093, .132, 1.277, .106, .022, .122, "146365", angle=-s*.31)
            m.box(s*.095, .143, 1.324, .111, .026, .027, look.accent, angle=-s*.31)
            m.box(s*.14, .079, 1.013, .112, .104, .141, "683923", .024)
        for i, length in enumerate((.113, .162, .131)):
            m.lathe(.101+i*.031, .103, [(1.046, .011), (1.046+length, .012)],
                    ("a7b7bb", "dcac59", "bf682e")[i], 7)
        t.form(0, 0, [(.952, .191, .131), (1.04, .203, .14)], "854727", 18)
        m.box(0, .141, .997, .076, .022, .061, GOLD)
    elif look.style == "mags":
        for s in (-1, 1):
            shoulder_panel(t, s*.106, PALE)
            for i in range(6):
                m.box(s*.075, .138, 1.154+.03*i, .032, .022, .03, (PALE, DARK)[i%2])
        t.form(0, 0, [(1.472, .135, .125), (1.543, .117, .104)], DARK, 18)
        t.form(0, 0, [(1.513, .129, .114), (1.532, .128, .114)], look.accent, 18)
        m.box(.053, .15, 1.354, .081, .033, .045, "f1b72e")
        m.box(.073, .154, 1.402, .101, .019, .027, PALE)
    elif look.style == "nell":
        for s in (-1, 1):
            stripe(m, (s*.089, .133, 1.297), (s*.122, .078, 1.471), .038, "373446", .022)
            m.box(s*.091, .159, 1.332, .023, .013, .026, GOLD)
        m.loft([rect(0, .084, .938, .337, .127, .043),
                rect(0, .117, 1.331, .229, .086, .031)], "393550")
        m.box(0, .157, 1.068, .244, .035, .146, "665870", .015)
        m.box(0, .177, 1.127, .246, .012, .012, look.accent)
        for i in range(4):
            stripe(m, (-.107+i*.067, .148, 1.119), (-.127+i*.072, .158, 1.19+.019*(i%2)),
                   .025, ("e36b83", "ef9638", PALE, "539eb8")[i], .031)
    elif look.style == "bea":
        t.form(0, 0, [(1.396, .136, .14), (1.443, .178, .149), (1.53, .127, .097)],
               look.accent, 16)
        for i in range(3):
            stripe(m, (.088-i*.035, .167, 1.121+.036*i),
                   (.052-i*.018, .159, 1.44), .069, look.accent, .027)
        for s in (-1, 1):
            stripe(m, (s*.121, .13, 1.031), (s*.115, .108, 1.29), .034, GOLD)
    elif look.style == "victor":
        t.form(0, 0, [(1.413, .157, .159), (1.546, .183, .122)], "171d23", 12)
        for s in (-1, 1):
            stripe(m, (s*.025, .155, 1.226), (s*.11, .144, 1.497), .076, "4c4a46", .031)
            for j in range(4):
                m.box(s*(.042+j*.018), .169, 1.284+j*.054, .018, .014, .018, GOLD)
        m.box(.014, .171, 1.274, .041, .023, .068, "bfa260")
        m.box(.11, .145, 1.147, .097, .019, .047, "9f4343")
    elif look.style == "cass":
        for s in (-1, 1):
            shoulder_panel(t, .102*s, look.accent)
            m.box(.054*s, .003, 1.223, .065, .303, .183, "f4edca")
            m.box(.054*s, .005, 1.223, .027, .315, .126, look.coat)
        t.form(0, 0, [(1.017, .203, .138), (1.067, .2, .14)], look.accent, 16)


def headset(t, accent):
    m = t.m
    for s in (-1, 1):
        m.loft([rect(s*x, y, z, .032, .064) for x, y, z in
                [(.139, .024, 1.659), (.142, .022, 1.778), (.092, .016, 1.884),
                 (.003, .016, 1.907)]], DARK)
        t.form(s*.137, .033, [(1.58, .023, .032), (1.617, .044, .068),
                               (1.678, .043, .061), (1.713, .017, .042)], DARK, 12)
        t.form(s*.163, .033, [(1.602, .015, .029), (1.627, .026, .054),
                               (1.677, .022, .05), (1.686, .019, .027)], accent, 12)
    stripe(m, (-.057, .178, 1.604), (-.146, .061, 1.638), .009, DARK, .009)
    m.box(-.045, .18, 1.604, .053, .024, .025, "13171f", .011)


def hair(t):
    look, m = t.look, t.m
    if look.style == "kit":
        # Two tied coils and shop goggles resting above her eyes.
        for s in (-1, 1):
            t.form(s*.081, -.106, [(1.727, .062, .066), (1.81, .087, .099),
                                     (1.912, .071, .076), (1.937, .031, .036)], look.hair, 12)
            m.box(s*.062, .143, 1.781, .102, .048, .064, DARK, .015, -s*.37)
            m.box(s*.062, .16, 1.781, .083, .027, .041, "65b9cc", .009, -s*.37)
            for j in range(3):
                stripe(m, (s*(.105+j*.014), .076-j*.026, 1.567-.039*j),
                       (s*.102, .076-j*.027, 1.783), .029, look.hair, .027)
        t.form(0, .014, [(1.72, .131, .146), (1.754, .132, .147)], look.accent, 16)
    elif look.style == "mags":
        for s in (-1, 1):
            t.form(s*.085, -.057, [(1.612, .029, .052), (1.735, .062, .11),
                                    (1.824, .033, .092)], look.hair, 12)
        for i in range(5):
            m.loft([rect(-.107+i*.028, .125, 1.682+i*.015, .026, .033),
                    rect(-.032+i*.022, .151, 1.771+i*.009, .045, .031),
                    rect(.025+i*.014, .081, 1.851, .042, .03)], "deb57d")
        headset(t, look.coat)
    elif look.style == "nell":
        t.form(.013, -.124, [(1.734, .069, .064), (1.837, .117, .099),
                              (1.945, .069, .073), (1.963, .018, .021)], look.hair, 14)
        t.form(0, .013, [(1.721, .126, .151), (1.761, .127, .152)], look.accent, 16)
        for s in (-1, 1):
            stripe(m, (s*.091, .106, 1.545), (s*.107, .077, 1.743), .031, "3b1c37", .027)
            m.box(s*.125, .036, 1.59, .032, .029, .053, GOLD, .008)
    elif look.style == "bea":
        for j in range(14):
            # Lift front curls to leave the face and headphone cups exposed.
            front = sin(j*tau/14)
            x, y = .142*cos(j*tau/14), -.098+.103*front
            z = 1.755+.029*sin(j*2)+.099*max(0, front)
            t.form(x, y, [(z-.111, .047, .051), (z-.031, .091, .083),
                          (z+.114, .087, .09), (z+.163, .051, .051)],
                   (look.hair,"783f2c","663623")[j%3], 10)
        headset(t, look.accent)
    elif look.style == "victor":
        for s in (-1, 1):
            t.form(s*.089, -.011, [(1.663, .029, .056), (1.772, .039, .081),
                                    (1.802, .026, .051)], "999082", 12)
            m.box(s*.056, .157, 1.67, .083, .024, .052, "3c3331", .011, -s*.312)
            m.box(s*.056, .154, 1.698, .087, .018, .009, GOLD, .006, -s*.312)
            stripe(m, (s*.048, .111, 1.546), (s*.091, .077, 1.644),
                   .056, "514339", .056)
        m.box(0, .164, 1.685, .042, .017, .009, GOLD)
        t.form(0, .082, [(1.514, .052, .05), (1.562, .093, .073),
                         (1.598, .087, .051)], "514339", 12)
        m.loft([rect(0, .061, 1.731, .211, .194, .059), rect(0, .029, 1.839, .231, .236, .047),
                rect(0, -.038, 1.883, .181, .164, .044)], look.hair)
    elif look.style == "cass":
        t.form(0, .013, [(1.72, .136, .151), (1.761, .134, .149),
                         (1.84, .099, .119), (1.874, .062, .067)], look.coat, 16)
        m.box(0, -.168, 1.743, .228, .198, .019, look.coat, .071)
        m.box(0, .166, 1.743, .119, .018, .026, look.accent)
        t.form(0, .111, [(1.529, .022, .028), (1.565, .042, .034),
                         (1.588, .044, .027)], look.hair, 12)
        headset(t, "d8a64b")
