"""Circle City transport kit. Local front +Y, axle midpoint below center of mass."""
from dataclasses import dataclass
from math import cos, pi, sin, tau

import bpy

from lib.shapes import Mesh, PALETTE, material, proxy, rect

PALETTE.update({
    "EMIS_reverse": "fffaeb", "EMIS_siren_B": "1695ff", "EMIS_siren_R": "ff1026",
    "Emergency": "17243b", "Taxi": "fdb528", "Transit": "0c7890", "Livery": "f1e6d3",
    "Hub": "464b53", "Leather": "28222a", "Brake": "a7321d", "Mesh": "191f27",
    "Silk": "dbded3", "Carbon": "20252d", "Tint": "253e52", "Detail": "516174",
})


@dataclass(frozen=True)
class Design:
    length: float
    width: float
    height: float
    wheelbase: float
    radius: float
    paint: str


FLEET = {
    "coupe": Design(4.5, 1.98, 1.42, 2.78, .352, "ff4a14"),
    "sedan": Design(4.55, 1.84, 1.50, 2.72, .33, "4c91b3"),
    "ccpd": Design(4.98, 2.0, 1.59, 2.98, .37, "17243b"),
    "taxi": Design(4.65, 1.87, 1.54, 2.8, .34, "fdb528"),
    "pickup": Design(5.22, 2.03, 1.90, 3.3, .424, "a5443a"),
    "suv": Design(4.88, 2.0, 1.83, 2.87, .407, "5f7650"),
    "truck": Design(6.96, 2.39, 3.15, 4.2, .477, "f0dcbf"),
    "bus": Design(10.5, 2.48, 3.11, 6.4, .493, "0c7890"),
    "racer": Design(4.78, 1.99, 1.04, 3.02, .357, "e45119"),
}


def merge(dst: Mesh, src: Mesh, at=(0, 0, 0)):
    start = len(dst.verts)
    dst.verts.extend((x+at[0], y+at[1], z+at[2]) for x, y, z in src.verts)
    dst.faces.extend(tuple(v+start for v in f) for f in src.faces)
    dst.colors.extend(src.colors)


def hub(m, x, y, z, profile, color, sides):
    m.loft([[(x+u, y+r*cos(i*tau/sides), z+r*sin(i*tau/sides))
             for i in range(sides)] for u, r in profile], color)


def wheel(radius, side, lod):
    m = Mesh()
    n = [64, 40, 16][lod]
    tread = [(-.42, .79), (-.4, .91), (-.34, .98), (-.28, 1),
             (-.18, 1), (-.168, .974), (-.155, 1), (.155, 1), (.168, .974),
             (.18, 1), (.28, 1), (.34, .98), (.4, .91), (.42, .79)]
    if lod == 1:
        tread = [(-.42, .79), (-.38, .95), (-.29, 1), (-.155, 1), (-.13, .98),
                 (.13, .98), (.155, 1), (.29, 1), (.38, .95), (.42, .79)]
    if lod == 2:
        tread = [(-.42, .78), (-.34, 1), (.34, 1), (.42, .78)]
    hub(m, 0, 0, 0, tread, "Rubber", n)
    hub(m, 0, 0, 0, [(-.425, .72), (.425, .72)], "Chrome", n)
    hub(m, 0, 0, 0, [(-.431, .65), (.431, .65)], "Hub", n)
    if lod < 2:
        hub(m, 0, 0, 0, [(-.435, .547), (.435, .547)], "Metal", n)
        hub(m, 0, 0, 0, [(-.477, .186), (.477, .186)], "Chrome", n//2)
        m.box(.445*side, .453, 0, .017, .147, .41, "Brake")
        for i in range(10 if not lod else 5):
            angle = tau*i/(10 if not lod else 5)
            m.loft([[(side*.465+dx, rad*cos(angle+a), rad*sin(angle+a))
                     for rad, a in [(.11, -.29), (.675, -.145), (.692, .005), (.107, .29)]]
                    for dx in (-.014, .014)], "Chrome")
    if lod == 0:
        hub(m, 0, 0, 0, [(-.489, .108), (.489, .108)], "Carbon", 16)
        for i in range(5):
            a = tau*i/5
            hub(m, side*.489, .142*cos(a), .142*sin(a), [(-.023, .027), (.023, .027)], "Hub", 6)
        for i in range(24):
            a = tau*i/24
            hub(m, side*.437, .448*cos(a), .448*sin(a), [(-.005, .026), (.005, .026)], "Carbon", 5)
        for i in range(55):
            a = tau*i/55
            for s in (-1, 1):
                m.loft([[(u*s, r*cos(a+v), r*sin(a+v))
                         for u, v in [(.022, 0), (.29, .033), (.29, .082), (.022, .052)]][::s]
                        for r in (.995, 1.008)], "Tread")
    m.verts = [(x*radius, y*radius, z*radius) for x, y, z in m.verts]
    return m


class Model:
    def __init__(self, key, lod):
        self.key, self.lod = key, lod
        self.design = FLEET[key]
        PALETTE["Paint"] = self.design.paint
        self.merged = Mesh()
        self.body = Mesh()

    def part(self, name, mesh, pivot=(0, 0, 0)):
        if self.lod == 2:
            merge(self.merged, mesh, pivot)
        elif name.startswith("light_") or name == "glass":
            mesh.finish(name, at=pivot)
        else:
            # One detail draw per articulated part, plus a tintable clearcoat.
            paint = [int(color == "Paint") for color in mesh.colors]
            mesh.colors = ["ffffff" if painted else color
                           for color, painted in zip(mesh.colors, paint)]
            obj = mesh.finish(name, True, pivot)
            if any(paint):
                obj.data.materials.append(material("Paint"))
                obj.data.polygons.foreach_set("material_index", paint)

    def anchor(self, name, pos):
        if self.lod == 2:
            return
        anchor = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(anchor)
        anchor.location = pos
        anchor.empty_display_size = .1

    def wheel_wells(self):
        d, m = self.design, self.body
        for axle, y in (("F", d.wheelbase/2), ("R", -d.wheelbase/2)):
            for s, side in ((-1, "L"), (1, "R")):
                x = s*(d.width/2-d.radius*.222)
                self.part("wheel_"+axle+side, wheel(d.radius, s, self.lod), (x, y, d.radius))
                if self.lod == 2 or self.key == "racer":
                    continue
                for width, r, color in ((.055, 1.06, "Carbon"), (.031, 1.147, "Paint")):
                    sections = 28 if not self.lod else 10
                    indices = range(sections+1)
                    m.loft([[(x+s*u*d.radius, y+d.radius*rad*cos(a), d.radius*(1+rad*sin(a)))
                             for u, rad in [(.11, r), (.48, r), (.48, r+width/d.radius),
                                            (.11, r+width/d.radius)]][::s]
                            for a in [pi*i/sections for i in indices]], color)
        if not self.lod:
            for y in (-d.wheelbase/2, d.wheelbase/2):
                hub(m, 0, y, d.radius, [(-d.width*.43, .066), (d.width*.43, .066)], "Hub", 16)

    def lights(self, belt):
        m, d = self.body, self.design
        rear = -d.length/2
        brake, reverse = Mesh(), Mesh()
        for s, suffix in ((-1, "L"), (1, "R")):
            lead = Mesh()
            x = d.width*s*.33
            m.box(x, rear, belt-.16, .613, .047, .19, "Carbon", .019)
            strip = self.key == "coupe" and self.lod != 2
            if strip:
                for j in range(-1, 2):
                    brake.box(x+j*.175, rear-.035, belt-.157, .139, .033, .128, "EMIS_tail", .008)
            else:
                brake.box(x, rear-.035, belt-.154, .5, .033, .129, "EMIS_tail")
            reverse.box(x*.68, rear-.038, belt-.284, .14, .034, .047, "EMIS_reverse")
            lead.box(x, -rear+.048, belt-.126, .45, .046, .089, "EMIS_head")
            if self.lod != 2:
                lead.box(x, -rear+.055, belt-.213, .31, .033, .026, "EMIS_head")
                m.box(x, -rear+.02, belt-.16, .55, .072, .206, "Carbon", .021)
                m.box(x+s*.235, -rear+.044, belt-.147, .042, .046, .127, "Orange")
                m.box(x, -rear-.012, belt-.448, .372, .076, .121, "Carbon", .03)
            self.part("light_head_"+suffix, lead)
        self.part("light_brake", brake)
        self.part("light_reverse", reverse)
        if self.lod != 2:
            m.box(0, rear-.015, belt-.25, .504, .04, .165, "Stripe")
            for j in range(7):
                m.box((j-3)*.053, rear-.04, belt-.25, .027, .015, .079, "Metal")
            m.box(0, -rear+.006, belt-.297, .776, .036, .392, "Mesh", .016)
            for j in range(6):
                m.box(0, -rear+.031, belt-.453+j*.063, .752, .018, .022, "Metal")
            m.box(0, -rear+.049, belt-.214, .116, .025, .124, "Chrome", .012)
            m.box(0, -rear+.065, belt-.201, .061, .012, .057, "Paint")
        if self.lod == 0:
            for s in (-1, 1):
                for offset in (.58, .707):
                    for radius, front, color in ((.061, .127, "Chrome"), (.049, .13, "Carbon")):
                        m.loft([[(s*offset+radius*cos(i*pi/12), rear+a, .276+radius*sin(i*pi/12))
                                 for i in range(24)] for a in (.169, -front)], color)
            for j in range(-4, 5):
                m.box(j*.098, rear+.05, .238, .02, .259, .119, "Tread")

    def cabin(self, z, y, length, taper, height):
        m, w, lod = self.body, self.design.width, self.lod
        glass, interior = Mesh(), Mesh()
        slope = min(.18, taper*.24)
        roof = length-taper
        glass.loft([rect(0, y, z, w*.927, length, .129),
                    rect(0, y-.063, height-.06, w*.80, roof, .14)], "Glass")
        m.loft([rect(0, y-.063, height-.079, w*.818, roof+.02, .129),
                rect(0, y-.063, height, w*.743, roof-.049, .16)], "Paint")
        for s, suffix in ((-1, "L"), (1, "R")):
            for i in (0, 1):
                p = (-1 if i==0 else 1)
                m.loft([rect(s*w*.436, y+p*(length/2-.088), z-.013, .089, .23, .016),
                        rect(s*w*.383, y-.063+p*(roof/2-.065), height-.052, .086, .135, .016)], "Paint")
            if lod == 2:
                continue
            hinge = y+min(.957, length/2-.134)
            door = Mesh()
            door.box(0, -.617, -.24, .054, 1.28, .546,
                     "Livery" if self.key == "ccpd" else "Paint", .014)
            door.box(s*.042, -1.052, -.092, .047, .187, .039, "Chrome", .015)
            door.loft([rect(-s*.057, -1.177, -.009, .054, .119),
                       rect(-s*.145, -1.177+slope, height-z-.055, .053, .102)], "Graphite")
            door.box(s*.087, -.099, .126, .25, .175, .106, "Paint", .043)
            door.box(s*.089, -.192, .126, .197, .016, .082, "Glass")
            if self.key == "taxi":
                for j in range(13):
                    door.box(s*.03, -.067-j*.093, -.23+.086*(j%2), .01, .092, .084, "Carbon")
            if self.key == "ccpd":
                door.box(s*.03, -.643, -.41, .013, 1.246, .087, "Emergency")
                door.box(s*.032, -.542, -.209, .018, .21, .194, "Brass", .006)
            self.part("door_"+suffix, door, (s*w*.499, hinge, z-.04))
            self.anchor("exit_"+suffix, (s*(w*.5+.84), hinge-.72, 0))
            interior.box(s*.41, y+.12, z-.316, .49, .569, .153, "Leather", .07)
            interior.box(s*.41, y-.12, z-.126, .49, .142, .652, "Leather", .061)
            interior.box(s*.41, y-.12, z+.22, .278, .136, .192, "Carbon", .051)
        self.part("glass", glass)
        if lod<2:
            glass_mat = material("Glass")
            glass_mat.surface_render_method = "BLENDED"
            shader = next(n for n in glass_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            shader.inputs["Alpha"].default_value = .60
            interior.box(0, y+.706, z-.071, 1.51, .338, .18, "Graphite", .065)
            self.part("interior", interior)
            self.anchor("seat_driver", (-.41, y+.151, z-.413))
        return roof

    def standard(self):
        m, d, key = self.body, self.design, self.key
        w, length, h = d.width, d.length, d.height
        belt = .93 if key in ("coupe", "sedan", "taxi", "ccpd") else 1.11
        y, cabin, taper = -.20, length*.686, 1.08
        if key == "coupe":
            taper = 1.42
        if key == "suv":
            y, cabin, taper = -.51, length*.748, .635
        if key == "pickup":
            y, cabin, taper = .537, 2.14, .532
        if key in ("truck", "bus"):
            y, cabin, taper = (length/2-1.22, 2.18, .313) if key=="truck" else (0, length-.139, .095)
        m.loft([rect(0, 0, .211, w*.913, length-.15, .165),
                rect(0, 0, .373, w*.987, length, .116),
                rect(0, 0, .443, w, length, .122)], "Rubber")
        m.loft([rect(0, 0, .367, w*.966, length-.039, .161),
                rect(0, 0, .541, w, length, .13),
                rect(0, 0, belt-.087, w, length, .112),
                rect(0, 0, belt, w*.919, length-.138, .128)], "Paint")
        roof = self.cabin(belt, y, cabin, taper, h if key!="truck" else 2.32)
        self.lights(belt)
        hood, trunk = Mesh(), Mesh()
        hood_len = max(.083, length/2-y-cabin/2-.087)
        trunk_len = max(.083, length/2+y-cabin/2-.087)
        hood.box(0, hood_len/2, .003, w*.78, hood_len, .019, "Paint", .022)
        trunk.box(0, -trunk_len/2, .003, w*.78, trunk_len, .019, "Paint", .022)
        if key == "coupe":
            for s in (-1, 1):
                for mesh, offset, size in [(hood, hood_len/2, hood_len), (trunk, -trunk_len/2, trunk_len)]:
                    mesh.box(s*.173, offset, .015, .25, size, .007, "Stripe")
                m.box(s*.173, y-.063, h+.004, .25, roof-.059, .006, "Stripe")
                m.box(s*.72, -length/2+.225, belt+.09, .059, .147, .168, "Graphite")
            m.box(0, -length/2+.225, belt+.189, 1.93, .239, .054, "Carbon", .051)
            if self.lod != 2:
                for i in range(5):
                    for s in (-1, 1):
                        hood.box(s*.511, hood_len*.23+.055*i, .016, .245, .027, .016, "Graphite")
        self.part("hood", hood, (0, y+cabin/2, belt))
        self.part("trunk", trunk, (0, y-cabin/2, belt))
        if key == "ccpd":
            m.box(0, y, h+.034, 1.23, .294, .062, "Carbon", .026)
            for s, suffix in [(-1, "R"), (1, "B")]:
                light = Mesh()
                light.box(s*.364, y, h+.12, .50, .266, .118, "EMIS_siren_"+suffix, .05)
                self.part("light_siren_"+suffix, light)
            for s in (-1, 1):
                m.box(s*.444, length/2+.097, .708, .083, .109, .687, "Carbon")
            m.box(0, length/2+.174, .702, .982, .087, .086, "Chrome")
        if key == "taxi":
            m.box(0, 0, h+.098, .68, .26, .198, "Stripe", .065)
            m.box(0, -.138, h+.095, .38, .017, .068, "Carbon")
        if key in ("suv", "pickup"):
            for s in (-1, 1):
                m.box(s*.624, y, h+.042, .056, roof-.24, .09, "Graphite")
                m.box(s*w/2, 0, .307, .218, d.wheelbase-.821, .08, "Metal")
        if key == "pickup":
            m.box(0, -1.56, belt+.028, 1.785, 1.82, .026, "Rubber")
            for s in (-1, 1):
                m.box(s*.89, -1.56, belt+.109, .094, 1.869, .211, "Paint")
            m.box(0, -2.478, belt+.112, 1.79, .08, .221, "Paint")
        if key == "truck":
            m.box(0, -1.086, 2.09, 2.36, 4.74, 2.108, "Silk", .069)
            for s in (-1, 1):
                m.box(s*1.187, -1.09, 1.39, .023, 4.55, .456, "Transit")
                m.box(.552*s, -3.467, 2.098, 1.063, .041, 1.946, "Chrome")
                m.box(.231*s, -3.499, 2.098, .032, .029, 1.958, "Metal")
        if key == "bus":
            m.box(0, 0, 1.39, 2.41, length-.05, .651, "Livery", .041)
            m.box(0, 0, 2.848, 2.389, length-.09, .431, "Paint", .039)
            for s in (-1, 1):
                for j in range(8):
                    m.box(s*1.12, -4.55+1.27*j, 2.059, .176, .078, 1.285, "Carbon")

    def racer(self):
        m = self.body
        m.loft([rect(0, -1.48, .204, 1.346, 1.054, .143),
                rect(0, -.164, .283, 1.165, 2.438, .129),
                rect(0, .507, .466, .59, 3.392, .177),
                rect(0, -.085, .744, .691, 1.368, .112)], "Paint")
        m.box(0, -.927, .633, .577, .824, .479, "Carbon", .166)
        m.box(0, -1.923, .588, .18, .136, .798, "Carbon")
        m.box(0, 2.16, .173, 1.947, .444, .091, "Carbon", .046)
        m.box(0, -1.99, .944, 1.54, .452, .096, "Paint", .04)
        m.box(0, -.006, .762, .596, .551, .076, "Glass", .094)
        if self.lod == 2:
            m.lathe(0, -.041, [(.763, .16), (.896, .174), (1.037, .097)], "Stripe", 14)
        for s in (-1, 1):
            m.box(s*.419, -.27, .391, .621, 1.703, .329, "Paint", .166)
            m.box(s*.79, -1.99, .827, .048, .497, .418, "Carbon")
            if self.lod < 2:
                m.box(s*.812, 2.164, .299, .101, .434, .249, "Paint", .036)
                m.box(s*.373, 2.198, .251, .729, .162, .038, "Stripe", .014)
                for z in (.36, .48):
                    for y in (-1.51, 1.51):
                        hub(m, s*.564, y, z, [(-.288, .025), (.288, .025)], "Carbon", 16)
                for i in range(7):
                    m.box(s*.681, -.597+i*.101, .556, .081, .044, .021, "Carbon")
                m.box(s*.345, -.18, .637, .054, .898, .105, "Stripe", .014)
                m.box(s*.268, .218, .78, .02, .071, .126, "Metal")
                m.box(s*.334, .218, .856, .198, .094, .074, "Carbon", .028)
                for j in range(8):
                    m.box(s*.401, -1.781, .918-j*.04, .676, .214, .021, "Carbon", .009)
                self.part("light_head_"+("L" if s < 0 else "R"), self.race_lamp(s, 2.35, "EMIS_head"))
            for y in (-1.51, 1.51):
                m.box(s*.61, y, .352, .605, .127, .058, "Carbon")
            self.anchor("exit_"+("L" if s<0 else "R"), (s*1.43, 0, 0))
        self.part("light_brake", self.race_lamp(0, -2.036, "EMIS_tail"))
        self.part("light_reverse", self.race_lamp(0, -2.035, "EMIS_reverse", .379))
        self.anchor("seat_driver", (0, 0, .349))

    def bumpers(self):
        d = self.design
        if self.lod == 2:
            return
        for direction, end in [(1, "F"), (-1, "R")]:
            piece = Mesh()
            width = d.width*.937
            piece.box(0, 0, .029, width, .198, .107, "Carbon", .062)
            piece.box(0, .031*direction, -.023, width+.032, .159, .039, "Metal", .037)
            for s in (-1, 1):
                piece.box(s*width*.414, direction*.096, .031, .152, .026, .056,
                          "Chrome" if end == "F" else "Brake")
            self.part("bumper_"+end, piece, (0, direction*(d.length/2-.018), .355))

    @staticmethod
    def race_lamp(side, y, color, z=.509):
        light = Mesh()
        light.box(side*.812, y, .338 if side else z, .111, .047, .059, color)
        return light

    def build(self):
        self.wheel_wells()
        if self.key == "racer":
            self.racer()
        else:
            self.standard()
            self.bumpers()
        self.part("body", self.body)
        if self.lod == 2:
            self.merged.finish("body", True)
        else:
            d = self.design
            tall = max(.864, d.height-.69)
            proxy("chassis", 0, 0, .254+tall/2, d.width, d.length-.09, tall)


def build_vehicle(name, lod=0):
    Model(name, lod).build()
