"""The Brass Lap paddock and a sister coupe at Kit's. Metres, local front +Y.

Each display is static scenery. The shell, running gear and markings share
vertex-colour batches. The two roadsters use different coachwork and wheels.
"""

from math import atan2, cos, pi, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[3] / ".cache/motors"
SITES = {"oval": (-6815, -2849, 1.24), "kit": (1339.9, 1583.25, -.72)}
INK, BLACK, RUBBER, TREAD = "102033", "10121b", "222735", "303544"
TIN, CHROME, BRASS, ALLOY = "69798c", "dbe8ee", "efb956", "acbcc8"
WHITE, GOLD, RED, TEAL = "fff1cf", "ffaf22", "df3929", "008587"
HIDE, SADDLE = "692e21", "bc6740"
SIDES = (-1, 1)
Point = tuple[float, float, float]


def linear(color: str) -> tuple[float, ...]:
    return tuple(((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 3294.6
                 for c in bytes.fromhex(color)) + (1.,)


class Batch:
    """Join strips at smooth seams. Keep hard edges on end caps and boxes."""

    def __init__(self):
        self.verts, self.faces, self.colors, self.smooth = [], [], [], []
        self.x = 0.

    def ring(self, points, color):
        start = len(self.verts)
        self.verts.extend((x + self.x, y, z) for x, y, z in points)
        self.colors.extend([color] * (len(self.verts) - start))
        return list(range(start, len(self.verts)))

    def polygon(self, ids, smooth=False):
        self.faces.append(ids)
        self.smooth.append(smooth)

    def face(self, points, color, both=False):
        ids = self.ring(points, color)
        self.polygon(ids)
        if both:
            self.polygon(self.ring(reversed(points), color))

    def loft(self, rings, color, caps=True, smooth=True, closed=False):
        rows = [self.ring(pts, color) for pts in rings]
        if caps:
            self.polygon(rows[0][::-1])
            self.polygon(rows[-1])
        if closed:
            rows.append(rows[0])
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a)):
                self.polygon((a[i-1], a[i], b[i], b[i-1]), smooth)

    def box(self, x, y, z, w, d, h, color, bevel=0, angle=0):
        a, b = w / 2, d / 2
        corners = [(-a, -b), (a, -b), (a, b), (-a, b)]
        if bevel:
            r = min(bevel, min(a, b) * .95)
            corners = [(-a+r, -b), (a-r, -b), (a, -b+r), (a, b-r),
                       (a-r, b), (-a+r, b), (-a, b-r), (-a, -b+r)]
        self.loft([[(x+u*cos(angle)-v*sin(angle), y+v*cos(angle)+u*sin(angle), height)
                    for u, v in corners] for height in (z-h/2, z+h/2)], color, smooth=False)

    def beam(self, a: Point, b: Point, r: float, color: str, n=8, end=None, cap=True):
        axis = (Vector(b)-Vector(a)).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        offsets = [u*cos(i*tau/n) + v*sin(i*tau/n) for i in range(n)]
        self.loft([[Vector(center)+offset*radius for offset in offsets]
                   for center, radius in ((a, r), (b, end or r))], color, cap)

    def pipe(self, points, r, color, n=8, loop=False):
        # Transport the local cross-section frame along bends without twisting.
        pts = [Vector(p) for p in points]
        rings = []
        for i, p in enumerate(pts):
            before = pts[i-1] if i or loop else p
            after = pts[(i+1) % len(pts)] if i+1 < len(pts) or loop else p
            axis = (after-before).normalized()
            u = axis.orthogonal().normalized() if not i else v.cross(axis).normalized()
            v = axis.cross(u)
            rings.append([p+r*(u*cos(j*tau/n)+v*sin(j*tau/n)) for j in range(n)])
        self.loft(rings, color, caps=not loop, closed=loop)

    def hub(self, x, y, z, side, profile, color, n=28, cap=True):
        self.loft([[(x+side*u, y+r*cos(i*tau/n), z+side*r*sin(i*tau/n))
                    for i in range(n)] for u, r in profile], color, cap)

    def shell(self, sections, color, exp=.58, n=24):
        """Cross sections progress aft to fore, with a superellipse profile."""
        def power(x):
            return (1 if x > 0 else -1) * abs(x)**exp

        self.loft([[(w*power(cos(i*tau/n)), y, low+(hi-low)*(.5-.5*power(sin(i*tau/n))))
                    for i in range(n)] for y, w, low, hi in sections], color)

    def object(self, scene, name, roughness, metallic, proxy=False):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts, [], self.faces)
        data.polygons.foreach_set("use_smooth", self.smooth)
        data.update()
        if data.validate():
            bpy.data.meshes.remove(data)
            raise ValueError(f"Invalid geometry in {name}")
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        if proxy:
            obj.hide_render = True
            obj.display_type = "WIRE"
        else:
            colors = data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
            table = {code: linear(code) for code in set(self.colors)}
            colors.data.foreach_set("color", [v for code in self.colors for v in table[code]])
            mat = bpy.data.materials.new(name)
            if mat.node_tree is None:
                mat.use_nodes = True
            nodes = mat.node_tree.nodes
            shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
            shader.inputs["Roughness"].default_value = roughness
            shader.inputs["Metallic"].default_value = metallic
            attr = nodes.new("ShaderNodeVertexColor")
            attr.layer_name = colors.name
            mat.node_tree.links.new(attr.outputs["Color"], shader.inputs["Base Color"])
            data.materials.append(mat)
        return obj


class Display:
    def __init__(self):
        self.paint, self.metal, self.trim, self.proxy = Batch(), Batch(), Batch(), Batch()

    def offset(self, x):
        for batch in vars(self).values():
            batch.x = x

    def install(self, scene, key):
        x, z, angle = SITES[key]
        objects = [
            self.paint.object(scene, "Motors_Enamel", .25, .16),
            self.metal.object(scene, "Motors_Polish", .22, .53),
            self.trim.object(scene, "Motors_Matte", .76, .03),
            self.proxy.object(scene, "COL_Motors", 1, 0, True),
        ]
        for obj in objects:
            obj.location = x, -z, 0
            obj.rotation_euler.z = angle
        return objects


def roundel(kit, side, x, y, z, r, number, color):
    """Hand-drawn race numbers. Side changes the reading order and surface normal."""
    paint = kit.paint
    paint.hub(x, y, z, side, [(0, r), (.005, r)], color, 32)
    paint.hub(x, y, z, side, [(.0055, .93*r), (.008, .93*r)], WHITE, 32)
    digits = {
        "1": [(-.8, .55), (.1, 1), (.45, 1), (.45, -1), (-.18, -1), (-.18, .52), (-.8, .22)],
        "6": [(-.75, .6), (-.33, 1), (.68, 1), (.53, .59), (-.1, .59), (-.23, .46),
              (-.23, .18), (.4, .18), (.7, -.06), (.7, -.72), (.36, -1),
              (-.43, -1), (-.75, -.7)],
        "2": [(-.78, .59), (-.36, 1), (.4, 1), (.74, .72), (.74, .15),
              (-.15, -.59), (.72, -.59), (.64, -1), (-.77, -1), (-.77, -.52),
              (.18, .24), (.18, .58)],
        "7": [(-.68, 1), (.8, 1), (.8, .62), (-.07, -1), (-.67, -1), (.21, .55), (-.74, .55)],
    }
    for i, char in enumerate(number):
        def point(u, v, depth=.011):
            return (x+side*depth, y+side*r*((i-.5)*.58+u*.313+.09*v), z+r*.52*v)
        paint.face([point(*p) for p in reversed(digits[char])], INK)
        if char == "6":
            paint.face([point(u, v, .014) for u, v in
                        [(-.23, -.59), (.17, -.59), (.17, -.19), (-.23, -.19)]], WHITE)


def wheels(kit: Display, roadster: bool):
    m, p, t = kit.metal, kit.paint, kit.trim
    for front in (True, False):
        y = (1 if front else -1) * (1.37 if roadster else 1.29)
        r = (.352 if front else .389) if roadster else (.326 if front else .43)
        width = (.186 if front else .223) if roadster else (.176 if front else .32)
        h = width / 2
        m.beam((-.82, y, r), (.82, y, r), .044, TIN, 10)
        for s in SIDES:
            x = s*((.815 if front else .84) if roadster else (.81 if front else .855))
            tread = [(-1, .75), (-.93, .9), (-.71, .985), (-.51, 1), (-.34, 1),
                     (-.27, .978), (-.21, 1), (.21, 1), (.27, .978), (.34, 1),
                     (.51, 1), (.71, .985), (.93, .9), (1, .77), (.98, .62)]
            t.hub(x, y, r, s, [(a*h, b*r) for a, b in tread], RUBBER, 32)
            if not roadster:
                t.hub(x, y, r, s, [(.95*h+.004, .875*r), (h+.005, .766*r),
                                    (h+.002, .62*r)], WHITE, 32, False)
            m.hub(x, y, r, s, [(h-.01, r*.61), (h+.014, r*.629), (h+.018, r*.56)],
                  CHROME, 32)
            if roadster:
                t.hub(x, y, r, s, [(h+.018, .553*r), (h+.021, .55*r)], INK)
                for i in range(10):
                    a = tau*i/10
                    m.beam((x+s*(h+.043), y+.052*cos(a), r+.052*sin(a)),
                           (x+s*(h+.017), y+r*.575*cos(a+.15), r+r*.575*sin(a+.15)),
                           .014, BRASS, 5, .01)
                m.hub(x, y, r, s, [(h+.015, .08), (h+.076, .054)], CHROME, 16)
                for i in range(3):
                    a = i*tau/3
                    m.beam((x+s*(h+.076), y, r),
                           (x+s*(h+.058), y+.124*cos(a), r+.124*sin(a)), .023, ALLOY, 6, .014)
            else:
                p.hub(x, y, r, s, [(h+.018, r*.56), (h+.021, r*.544)], RED)
                m.hub(x, y, r, s, [(h+.02, r*.462), (h+.035, r*.47), (h+.056, r*.39),
                                    (h+.07, r*.235), (h+.074, r*.14)], CHROME, 28)
                p.hub(x, y, r, s, [(h+.074, .046), (h+.078, .042)], INK, 12)
            # Wishbones with a polished tie rod, a spring sleeve and a joint.
            for j in SIDES:
                m.beam((.24*s, y+j*.38, .29), (x*.97, y, r-.027), .022, ALLOY)
            m.beam((.36*s, y, .54), (x*.85, y, r-.04), .023, CHROME)
            p.beam((.36*s, y, .54), (x*.68, y, r+.06), .04, RED)
            # A rubber wedge held just behind the contact patch.
            if not front:
                a, b = y-r*.91, y-r*.26
                t.loft([[(u, a, .002), (u, b, .002), (u, a+.046, .125)]
                        for u in (x-h*.85, x+h*.85)], GOLD, smooth=False)
                t.box(x, a+.013, .029, h, .023, .022, INK)


def hot_rod(kit: Display, body: str):
    """A chopped, fenderless three-window coupe with a bare V8 and lake pipes."""
    p, m, t = kit.paint, kit.metal, kit.trim
    wheels(kit, False)
    kit.proxy.box(0, -.735, .62, 1.39, 2.12, 1.24, BLACK, .16)
    kit.proxy.box(0, .963, .435, 1.1, 1.29, .87, BLACK, .09)
    for s in SIDES:
        kit.proxy.box(s*.84, -1.29, .34, .33, .76, .68, BLACK)
        kit.proxy.box(s*.812, 1.29, .27, .18, .53, .54, BLACK)
        p.box(.311*s, 0, .257, .118, 3.49, .142, body, .034)
    t.box(0, -.19, .281, .66, 2.99, .113, INK, .045)
    # Rounded bustle trunk, rolled deck lip and chopped greenhouse.
    p.shell([(-1.83, .443, .465, .734), (-1.765, .573, .372, .803),
             (-1.58, .644, .302, .905), (-1.34, .664, .298, .978),
             (-1.12, .669, .298, 1.029), (-.88, .669, .298, 1.032),
             (.12, .669, .298, 1.032), (.293, .628, .322, 1.026),
             (.403, .544, .36, .983)], body, .28, 28)
    p.shell([(-1.249, .471, .918, 1.24), (-1.127, .555, .896, 1.371),
             (-.881, .596, .91, 1.392), (.076, .596, .91, 1.387),
             (.249, .572, .915, 1.28), (.303, .546, .92, 1.035)], body, .19)
    p.shell([(-1.157, .521, 1.317, 1.353), (-1.031, .602, 1.328, 1.403),
             (-.83, .622, 1.34, 1.432), (-.24, .622, 1.34, 1.432),
             (.128, .612, 1.33, 1.409), (.302, .592, 1.313, 1.354),
             (.34, .578, 1.306, 1.325)], body, .42)
    # Inset glass, split windshield and two small rear lights.
    for s in SIDES:
        wind = [(s*x, y, z) for x, y, z in
                [(.012, .331, 1.037), (.545, .331, 1.037), (.515, .265, 1.317),
                 (.012, .265, 1.317)]]
        p.face(wind[::-s], "254660")
        m.pipe(wind, .014, CHROME, 6, loop=True)
        side_window = [(.602*s, y, z) for y, z in
                       [(-.99, 1.032), (.237, 1.032), (.112, 1.324), (-.835, 1.324),
                        (-.944, 1.285), (-.99, 1.207)]]
        p.face(side_window[::s], "1c344c")
        p.face([(.604*s, y, z) for y, z in [(-.935, 1.083), (.209, 1.083),
               (.112, 1.324), (-.835, 1.324), (-.944, 1.285)]][::s], "335677")
        p.face([(.606*s, y, z) for y, z in [(-.65, 1.084), (-.496, 1.084),
               (-.316, 1.32), (-.45, 1.32)]][::s], "567c97")
        m.pipe(side_window, .015, ALLOY, 6, loop=True)
        p.box(.606*s, -.025, 1.173, .032, .036, .295, body)
        # Door shutline, latch and cast wing mirror.
        m.pipe([(.647*s, -1.11, .965), (.661*s, -.907, .974),
                (.661*s, .099, .974), (.613*s, .286, .959)], .013, CHROME, 6)
        for y in (-.733, .12):
            t.beam((.671*s, y, .413), (.671*s, y, .926), .007, INK, 5)
        m.beam((.688*s, -.637, .88), (.688*s, -.461, .88), .016, CHROME)
        m.beam((.572*s, .11, 1.071), (.779*s, .125, 1.149), .014, ALLOY)
        m.beam((.777*s, .106, 1.155), (.777*s, .148, 1.155), .071, CHROME, 16, .042)
        roundel(kit, s, .674*s, -.289, .646, .231, "16", GOLD)
        # Long coachline scallops along the sill.
        for i in range(2):
            y0 = .102
            z0 = .429+i*.061
            p.face([(.668*s, y, z) for y, z in [(y0, z0), (y0, z0+.046),
                   (y0-.698+i*.374, z0-.029)]][::s], GOLD if i else WHITE)
        m.box(.656*s, -.136, .258, .257, 1.2, .067, ALLOY, .046)
        t.box(.678*s, -.136, .293, .138, 1.1, .027, TREAD, .039)
        for i in range(3):
            m.box((.638+i*.036)*s, -.137, .31, .009, 1.03, .012, TIN)
        # Custom scalloped fuel tank and shielded tail lamps.
        m.beam((.392*s, -1.79, .595), (.392*s, -1.881, .595), .084, CHROME, 16)
        p.beam((.392*s, -1.882, .595), (.392*s, -1.906, .595), .067, "f51618", 16, .052)
        m.beam((.261*s, -1.801, .297), (.261*s, -1.92, .297), .022, TIN)
        m.pipe([(.159*s, -1.254, .995), (.174*s, -1.34, .983),
                (.205*s, -1.58, .909), (.229*s, -1.765, .81),
                (.242*s, -1.837, .734), (.242*s, -1.837, .603)], .009, BRASS, 6)
    rear = [(-.4, -1.27, 1.029), (.4, -1.27, 1.029), (.39, -1.252, 1.274),
            (-.39, -1.252, 1.274)]
    p.face(rear, "243855")
    m.pipe(rear, .014, CHROME, 6, loop=True)
    m.box(0, -1.908, .314, 1.362, .073, .078, CHROME, .031)
    p.box(0, -1.839, .589, .284, .037, .131, INK, .012)
    m.box(0, -1.865, .589, .21, .018, .037, BRASS)
    # Cast engine block, twin polished valve covers, ignition leads and four
    # individual sweeping primaries feeding the collector on each side.
    t.box(0, .838, .521, .593, .826, .443, "333642", .052)
    p.box(0, .83, .676, .561, .78, .245, RED, .053)
    for s in SIDES:
        m.box(.297*s, .827, .775, .229, .73, .168, ALLOY, .06)
        for i in range(4):
            y = .553+.177*i
            m.box(.302*s, y, .863, .17, .036, .028, CHROME, .009)
            t.pipe([(.076*s, .52, .899), (.184*s, y, .913), (.259*s, y, .867)],
                   .011, "882014", 5)
            m.pipe([(.31*s, y, .646), (.445*s, y, .637), (.513*s, y-.023, .554),
                    (.537*s, y-.106, .45), (.557*s, y-.196, .394),
                    (.559*s, y-.31, .374)], .04, CHROME)
        m.beam((.559*s, .956, .376), (.559*s, -.822, .376), .069, ALLOY, 14, .084)
        m.beam((.559*s, -.77, .376), (.559*s, -.831, .376), .092, CHROME, 14)
        t.beam((.559*s, -.832, .376), (.559*s, -.838, .376), .071, BLACK, 14)
    m.box(0, .826, .918, .366, .575, .161, CHROME, .048)
    for i in range(7):
        t.box(0, .606+.068*i, .926, .375, .024, .088, TIN)
    m.shell([(.608, .124, .988, 1.104), (.78, .197, .967, 1.167),
             (1.081, .239, .974, 1.194), (1.14, .235, .978, 1.184)], CHROME, .56, 16)
    for i in (-1, 0, 1):
        t.beam((.135*i, 1.139, 1.078), (.135*i, 1.152, 1.078), .061, BLACK, 14)
        p.beam((.135*i, 1.151, 1.078), (.135*i, 1.154, 1.078), .044, RED, 14)
    # Thin grille ribs reveal a recessed dark core. Individual headlamp buckets.
    p.shell([(1.33, .299, .204, .99), (1.465, .337, .171, 1.015),
             (1.529, .31, .197, .98)], body, .42)
    m.shell([(1.527, .289, .215, .958), (1.556, .283, .224, .948)], CHROME, .44)
    t.shell([(1.555, .262, .247, .926), (1.565, .262, .247, .926)], INK, .45)
    for i in range(-8, 9):
        cut = .089*(abs(i)/8)**4
        m.box(i*.03, 1.572, .585, .011, .016, .637-2*cut, ALLOY)
    m.box(0, 1.576, .59, .026, .022, .709, CHROME)
    p.box(0, 1.594, .933, .075, .013, .042, RED)
    for s in SIDES:
        m.beam((s*.274, 1.412, .628), (s*.483, 1.43, .69), .026, CHROME)
        p.beam((s*.472, 1.296, .745), (s*.472, 1.456, .745), .046, body, 16, .121)
        m.beam((s*.472, 1.455, .745), (s*.472, 1.501, .745), .127, CHROME, 20)
        p.beam((s*.472, 1.502, .745), (s*.472, 1.526, .745), .104, "fff0b4", 20, .078)
        m.beam((s*.431, .366, .94), (s*.274, 1.378, .912), .012, ALLOY)
    m.box(0, 1.711, .217, 1.281, .088, .08, CHROME, .038)


def ribbon(kit, sections, theta, width, color):
    # Project the pinstripe onto the ellipse of each handmade body section.
    for a, b in zip(sections, sections[1:]):
        points = []
        for (y, w, low, high), t in ((a, theta-width), (a, theta+width),
                                     (b, theta+width), (b, theta-width)):
            points.append(((w+.005)*cos(t), y, (low+high)/2-((high-low)/2+.005)*sin(t)))
        kit.paint.face(points, color)


def racer(kit: Display):
    """Number 27. An open-cockpit oval special with a long inline engine."""
    p, m, t = kit.paint, kit.metal, kit.trim
    wheels(kit, True)
    kit.proxy.box(0, 0, .444, 1, 3.82, .888, BLACK, .24)
    for s in SIDES:
        for y in (-1.37, 1.37):
            kit.proxy.box(s*.815, y, .31, .218, .641, .62, BLACK)
    nose = [(-.16, .487, .181, .97), (.037, .488, .175, .958),
            (.45, .472, .167, .918), (.87, .449, .169, .861),
            (1.24, .413, .177, .818), (1.55, .385, .182, .774),
            (1.74, .359, .19, .734), (1.874, .305, .207, .682),
            (1.944, .247, .231, .627)]
    tail = [(-2.101, .048, .544, .653), (-2.012, .146, .417, .794),
            (-1.878, .247, .327, .896), (-1.675, .346, .254, .973),
            (-1.422, .408, .211, 1.001), (-1.15, .457, .182, .983),
            (-1.009, .465, .18, .947)]
    for end in (tail, nose):
        p.shell(end, TEAL, 1, 32)
        for s in SIDES:
            ribbon(kit, end, -pi/2+s*.238, .026, GOLD)
            for i in range(2):
                ribbon(kit, end, -pi/2+s*(.042+i*.081), .042, WHITE)
            ribbon(kit, end, (1-s)*pi/2+s*.249, .045, WHITE)
            ribbon(kit, end, (1-s)*pi/2+s*.331, .019, GOLD)
    p.shell([(-1.068, .43, .198, .712), (-.968, .471, .182, .72),
             (-.64, .49, .161, .736), (-.096, .487, .181, .728)], TEAL, .49)
    # Sculpted cockpit coaming with a leather seat, raised headrest, shoulder
    # belts, instrument binnacle, steering rim and drilled spokes.
    t.box(0, -.577, .725, .596, .85, .068, INK, .15)
    t.box(0, -.768, .76, .497, .379, .062, SADDLE, .061)
    t.shell([(-1.05, .262, .703, 1.017), (-.959, .294, .677, .997),
             (-.896, .247, .667, .964)], HIDE, .45, 16)
    for i in range(-3, 4):
        t.beam((.059*i, -.878, .762), (.059*i, -.913, .961), .033, SADDLE)
    p.shell([(-1.91, .092, .818, .932), (-1.56, .16, .856, 1.133),
             (-1.251, .176, .89, 1.245), (-1.029, .164, .937, 1.249)], TEAL, .84)
    t.box(0, -1.015, 1.105, .291, .092, .237, HIDE, .042)
    m.pipe([(-.304, -1.11, .683), (-.258, -1.11, 1.192), (-.199, -1.11, 1.292),
            (-.12, -1.11, 1.335), (.12, -1.11, 1.335), (.199, -1.11, 1.292),
            (.258, -1.11, 1.192), (.304, -1.11, .683)], .029, CHROME, 10)
    for s in SIDES:
        p.box(s*.372, -.589, .663, .174, .937, .257, TEAL, .056)
        t.pipe([(s*.34, -1.01, .899), (s*.369, -.92, .825), (s*.373, -.749, .795),
                (s*.377, -.397, .791), (s*.381, -.236, .821),
                (s*.345, -.123, .866)], .032, HIDE, 8)
        p.face([(s*.46, y, z) for y, z in [(-1.038, .471), (-.121, .447),
                (-.121, .48), (-1.038, .507)]][::s], WHITE)
        t.pipe([(s*.115, -.941, .996), (s*.138, -.866, .965),
                (s*.092, -.815, .785), (s*.053, -.611, .782)], .026, INK, 6)
        m.box(s*.046, -.626, .8, .067, .069, .028, ALLOY)
        roundel(kit, s, s*.49, -.448, .587, .252, "27", GOLD)
        # Twin stalk-mounted nacelles and slim sight mirrors.
        m.beam((s*.441, -.168, .727), (s*.586, -.163, .893), .014, CHROME)
        p.beam((s*.591, -.219, .912), (s*.591, -.087, .912), .077, TEAL, 16, .027)
        m.beam((s*.591, -.224, .912), (s*.591, -.214, .912), .072, CHROME, 16)
        # Angled engine vents and flush latches in the cowling.
        for i in range(9):
            y = .17+i*.074
            x = (.491-i*.0042)*s
            t.beam((x, y, .545), (x-.036*s, y-.053, .699), .016, INK, 6)
            m.beam((x+.007*s, y+.012, .545), (x-.027*s, y-.041, .699), .01, ALLOY, 5)
        for y, x in ((.064, .487), (.928, .445)):
            m.box(x*s, y, .579, .032, .043, .116, BRASS, .008)
    for x in (-.16, 0, .16):
        r = .072 if not x else .048
        m.beam((x, -.16, .835), (x, -.198, .835), r, CHROME, 14)
        t.beam((x, -.199, .835), (x, -.202, .835), r*.787, BLACK, 14)
        p.beam((x, -.205, .835), (x+.015, -.205, .835+r*.61), .004, WHITE, 5)
    m.beam((0, -.165, .798), (0, -.451, .899), .021, ALLOY)
    def wheel_point(a):
        return (.166*cos(a), -.445+.059*sin(a), .894+.165*sin(a))
    t.pipe([wheel_point(tau*i/24) for i in range(24)], .017, SADDLE, 7, True)
    for i in range(3):
        m.beam((0, -.445, .894), wheel_point(-pi/2+tau*i/3), .016, CHROME, 5, .01)
    m.beam((0, -.432, .894), (0, -.47, .894), .032, BRASS, 12)
    # A short wraparound blue aero screen and its rolled metal edge.
    base, lip = [], []
    for i in range(-6, 7):
        a = i*pi/12
        base.append((.343*sin(a), -.188+.187*cos(a), .847+.107*cos(a)))
        lip.append((.323*sin(a), -.244+.138*cos(a), .928+.196*cos(a)))
        if len(lip) > 1:
            p.face([base[-2], lip[-2], lip[-1], base[-1]],
                   "4b8195" if i not in (1, 5) else "88acb8", both=True)
    m.pipe(base, .012, ALLOY, 6)
    m.pipe(lip, .013, CHROME, 6)
    # Four tuned headers feed one external exhaust. Heat shield is perforated.
    for i in range(4):
        y = .428+.184*i
        m.pipe([(-.389, y, .508), (-.527, y, .517), (-.577, y-.064, .518),
                (-.604, y-.184, .472), (-.606, y-.279, .423)], .04, ALLOY)
    m.beam((-.604, .794, .417), (-.604, -1.284, .417), .063, TIN, 14)
    m.beam((-.604, .206, .417), (-.604, -.959, .417), .079, ALLOY, 14)
    for i in range(12):
        t.beam((-.676, .141-.09*i, .445), (-.686, .141-.09*i, .445), .021, INK, 8)
    m.beam((-.604, -1.261, .417), (-.604, -1.531, .491), .069, CHROME, 14)
    t.beam((-.604, -1.53, .491), (-.604, -1.541, .494), .057, BLACK, 14)
    # Drop-shaped radiator surround, mesh slats and brass nose badge.
    m.shell([(1.932, .241, .235, .621), (1.983, .209, .259, .608)], CHROME, .88)
    t.shell([(1.982, .188, .273, .585), (1.996, .178, .277, .58)], BLACK, .84)
    for i in range(-5, 6):
        span = .17*(1-(i/6)**2)**.5
        m.beam((-span, 1.998, .43+i*.025), (span, 1.998, .43+i*.025), .006, ALLOY, 5)
    m.beam((0, 2.003, .278), (0, 2.003, .585), .012, CHROME)
    m.beam((0, 2.008, .446), (0, 2.027, .446), .043, BRASS, 12)
    p.beam((0, 2.028, .446), (0, 2.03, .446), .028, RED, 12)


def wheel_rack(kit: Display, x: float, y: float):
    m, t, p = kit.metal, kit.trim, kit.paint
    kit.proxy.box(x, y, .625, 1.5, .709, 1.25, BLACK)
    for s in SIDES:
        for v in SIDES:
            p.box(x+s*.723, y+v*.264, .731, .063, .065, 1.421, TEAL)
            t.box(x+s*.723, y+v*.264, .041, .091, .089, .082, INK)
        m.box(x+s*.723, y, 1.387, .051, .651, .078, CHROME)
    for level in (.16, .844):
        for s in SIDES:
            p.box(x, y+.246*s, level, 1.49, .061, .076, TEAL)
            m.box(x, y+.278*s, level+.018, 1.471, .011, .018, BRASS)
        for i in range(5):
            u = x+(i-2)*.271
            h = level+.249
            t.hub(u, y, h, 1, [(-.113, .241), (-.085, .308), (.085, .308), (.113, .241)],
                  RUBBER, 16)
            t.hub(u, y, h, 1, [(-.044, .31), (-.026, .31)], GOLD if i == 4 else TIN, 16, False)
            if i in (0, 4):
                m.hub(u, y, h, -1 if i == 0 else 1, [(.111, .192), (.122, .149)], ALLOY, 16)
                t.hub(u, y, h, -1 if i == 0 else 1, [(.122, .141), (.125, .138)], INK, 16)


def tool_cart(kit: Display, x: float, y: float, color: str):
    p, m, t = kit.paint, kit.metal, kit.trim
    kit.proxy.box(x, y, .501, 1.028, .593, 1.002, BLACK)
    for s in SIDES:
        for v in SIDES:
            t.hub(x+s*.437, y+v*.22, .078, s, [(-.032, .078), (.032, .078)], RUBBER, 10)
            m.hub(x+s*.437, y+v*.22, .078, s, [(.032, .048), (.04, .044)], CHROME, 8)
    p.box(x, y, .569, 1.065, .564, .875, color, .037)
    t.box(x, y+.284, .567, .963, .012, .78, BLACK)
    for i in range(5):
        z = .275 if i == 0 else .354+.134*i
        h = .201 if i == 0 else .119
        pull = .145 if i == 3 else 0
        p.box(x, y+.29+pull/2, z, .941, .038+pull, h, color)
        if pull:
            t.box(x, y+.294+pull/2, z+.06, .889, pull, .013, INK)
            for j in range(5):
                m.beam((x-.251+j*.121, y+.31, z+.067), (x-.231+j*.121, y+.425, z+.071),
                       .015, CHROME, 6)
        m.box(x, y+.321+pull, z+h*.22, .81, .037, .024, CHROME)
        p.box(x+.316, y+.312+pull, z-.02, .097, .007, .034, WHITE)
    t.box(x, y, 1.013, 1.107, .624, .069, TREAD, .026)
    m.pipe([(x-.535, y-.208, .914), (x-.655, y-.208, .914),
            (x-.655, y+.209, .914), (x-.535, y+.209, .914)], .019, CHROME, 6)
    for i in range(3):
        a, b = x+.131+i*.128, y-.092
        p.beam((a, b, 1.044), (a, b, 1.274), .054, [RED, TEAL, GOLD][i], 10)
        t.beam((a, b, 1.104), (a, b, 1.174), .056, WHITE, 10)
        m.beam((a, b, 1.274), (a, b, 1.31), .054, ALLOY, 10, .018)
    p.box(x-.201, y-.047, 1.142, .419, .318, .189, GOLD, .026)
    t.box(x-.201, y-.047, 1.19, .427, .321, .024, INK, .026)
    m.pipe([(x-.286, y-.047, 1.224), (x-.286, y-.047, 1.29),
            (x-.116, y-.047, 1.29), (x-.116, y-.047, 1.224)], .016, TIN, 6)


def pennant(kit, x, y, side, color):
    p, t, m = kit.paint, kit.trim, kit.metal
    t.box(x, y, .096, .421, .419, .192, INK, .049)
    m.beam((x, y, .161), (x, y, 3.729), .049, ALLOY, 10, .026)
    m.beam((x, y, 3.708), (x, y, 3.792), .064, BRASS, 10, .04)
    # Double-sided, curved fabric. Gold selvage and a tapered checker pattern.
    def fabric(u, v):
        reach = 1.839 if abs(x) > 2 else 1.295
        return (x+side*(.023+u*reach), y+.159*sin(8*u)*u+.032*sin(4*v),
                3.653-.091*sin(pi*u)-.368*u-(1.124-.919*u)*v)
    for i in range(12):
        for j in range(7):
            paint = color if j in (0, 6) or i > 8 else (WHITE if (i+j)%2 else INK)
            if i in (0, 9):
                paint = GOLD
            p.face([fabric((i+a)/12, (j+b)/7) for a, b in
                    [(0, 0), (1, 0), (1, 1), (0, 1)]], paint, both=True)


def apron(kit, oval):
    t = kit.trim
    half = 4.366 if oval else 1.903
    # Ground is the suspension datum. Extend the apron down to the grass surface.
    t.box(0, -.356, -.162, half*2, 6.361, .324, "505865", .093)
    t.box(0, -.356, -.063, half*2+.007, 6.368, .056, "aeb1ab", .093)
    for s in SIDES:
        t.box((half-.101)*s, -.352, .003, .072, 5.984, .006, WHITE)
        t.box(0, -.352+s*3.047, .003, half*2-.18, .075, .006, GOLD)
        pennant(kit, (half-.355)*s, -3.172, -s, RED if s<0 else TEAL)
    for i in range(-24 if oval else -10, 24 if oval else 10):
        for j in range(2):
            x, y = .172*(i+.5), 2.317+.172*j
            t.face([(x+u*.086, y+v*.086, .005) for u, v in
                    [(-1, -1), (1, -1), (1, 1), (-1, 1)]], WHITE if (i+j)%2 else INK)
    lanes = [-1.967, 1.967] if oval else [0.]
    for pos in lanes:
        for s in SIDES:
            t.box(pos+1.266*s, 0, .004, .037, 4.371, .008, WHITE)
            t.box(pos+.57*s, 2.14, .004, 1.104, .041, .008, GOLD)
            for i in range(5):
                t.box(pos+1.406*s, 1.311-.216*i, .004, .172, .102, .008,
                      RED if pos<1 else TEAL, angle=s*.38)


def build(scene, key: str):
    kit = Display()
    oval = key == "oval"
    apron(kit, oval)
    if oval:
        wheel_rack(kit, 2.002, -2.928)
        tool_cart(kit, -2.119, -2.934, RED)
        tool_cart(kit, .002, -2.935, TEAL)
        kit.offset(1.967)
        racer(kit)
        kit.offset(-1.967)
    else:
        tool_cart(kit, -.32, -2.91, "ad232a")
    hot_rod(kit, "c52539" if oval else "263e79")
    return kit.install(scene, key)


def export():
    if not bpy.app.background:
        raise RuntimeError("Only export from a factory background session")
    OUT.mkdir(parents=True, exist_ok=True)
    for key in SITES:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        build(scene, key)
        target = OUT / (key + ".glb")
        result = bpy.ops.export_scene.gltf(
            filepath=str(target), export_format="GLB", export_yup=True, export_apply=True,
            export_vertex_color="ACTIVE", export_cameras=False, export_lights=False,
            export_extras=False, export_animations=False, use_active_scene=True)
        if "FINISHED" not in result or not target.is_file():
            raise RuntimeError(f"Failed to export {target}")


if __name__ == "__main__":
    export()
