"""Modular character generator. One +Y-facing bind pose, in metres."""
from dataclasses import dataclass
from math import cos, sin, tau

import bpy

from lib.motion import animate
from lib.shapes import Mesh, proxy
from lib.wardrobe import ROLES, costume, hair


@dataclass(frozen=True)
class Look:
    skin: str
    hair: str
    coat: str
    pants: str
    accent: str
    style: str
    width: float = 1.


LOOKS = (
    Look("99543a", "201818", "e9471d", "1e3242", "fff2ce", "varsity"),
    Look("f2b88c", "6d3b23", "16938e", "304767", "fbbc49", "ponytail", .87),
    Look("a45b41", "322a27", "202f49", "212b3a", "e4b964", "uniform", 1.09),
    Look("c88a5a", "161718", "70435f", "d4c4a5", "fff9e2", "bob", .95),
    Look("814634", "311f18", "eeb03d", "403434", "2a2e38", "curls", 1.06),
    Look("efbc90", "be8338", "455965", "323039", "d8ec5e", "hi_vis", 1.15),
    Look("ba7857", "4a2b1c", "b84351", "32577a", "65d2d5", "beanie", .91),
    Look("a46042", "2c1819", "19868a", "1a6667", "f3c353", "kit", .92),
    Look("ebac80", "e9c498", "cf322b", "ae2927", "fff8e6", "mags", .94),
    Look("d89767", "713e5c", "86549a", "3b3555", "85d7c8", "nell", .89),
    Look("83442e", "562c21", "93405b", "353247", "f9aa31", "bea", .96),
    Look("bd805a", "473b36", "282e34", "292732", "deb362", "victor", 1.19),
    Look("8e4f32", "241716", "258158", "314762", "f0e7c9", "cass", 1.09),
)
SIDES = ((-1, "L"), (1, "R"))


class Tailor:
    def __init__(self, look: Look, simple: bool):
        self.m = Mesh()
        self.look = look
        self.simple = simple
        self.joints = {}
        self.weights = {}
        self.active = ""
        self.start = 0

    def joint(self, name, position, parent="hips"):
        self.bind(name)
        self.joints[name] = (position, parent)

    def bind(self, name):
        if self.active:
            self.weights[self.active] = list(range(self.start, len(self.m.verts)))
        self.start, self.active = len(self.m.verts), name

    def form(self, x, y, profile, color, n=24):
        if self.simple:
            n = 7
            if len(profile) > 3:
                profile = (profile[0], profile[len(profile)//2], profile[-1])
        self.m.loft([[(x+rx*cos(tau*i/n), y+ry*sin(tau*i/n), z)
                      for i in range(n)] for z, rx, ry in profile], color)

    def torso(self):
        m, look = self.m, self.look
        self.joint("hips", (0, 0, .95), "")
        self.form(0, 0, [(.837, .138, .094), (.892, .183, .119), (.974, .185, .122),
                         (1.018, .172, .106)], look.pants)
        self.joint("spine", (0, 0, .989))
        self.form(0, 0, [(.962, .184, .117), (1.016, .194, .126),
                         (1.074, .195, .134), (1.106, .181, .132),
                         (1.194, .176, .138), (1.294, .201, .146),
                         (1.379, .213, .139), (1.436, .222, .116),
                         (1.476, .161, .094), (1.494, .083, .071)], look.coat)
        if not self.simple:
            self.form(0, 0, [(.956, .182, .119), (.987, .193, .124),
                             (1.01, .194, .129)], "20262e")
            self.form(0, 0, [(.976, .194, .128), (.987, .196, .128)], look.accent)
            self.form(0, -.057, [(1.347, .048, .108), (1.412, .136, .149),
                                 (1.49, .133, .151), (1.521, .112, .117)],
                      look.coat if look.style != "uniform" else "212a38")
            self.form(0, 0, [(1.459, .123, .116), (1.489, .1, .102),
                             (1.51, .083, .086)], "252632")
            for z0, z1, y0, y1 in [(1, 1.124, .126, .136), (1.124, 1.362, .138, .145),
                                   (1.362, 1.496, .145, .102)]:
                m.loft([[(x, y+delta, z) for x, delta in
                         [(-.006, -.01), (.006, -.01), (.006, .008), (-.006, .008)]]
                        for z, y in [(z0, y0), (z1, y1)]], "202831")
            m.box(-.093, .128, 1.352, .054, .017, .074, look.accent, .007)
            m.box(-.093, .139, 1.368, .033, .01, .008, "202831")
            if look.style in ("varsity", "hi_vis", "uniform"):
                for s, h in SIDES:
                    m.box(s*.067, -.147, 1.252, .082, .027, .178, look.accent)
                    m.box(s*.067, -.164, 1.252, .026, .008, .118, look.coat)
            if look.style == "hi_vis":
                for z in (1.151, 1.336):
                    self.form(0, 0, [(z, .212, .15), (z+.032, .212, .15)], look.accent)
            if look.style in ROLES:
                costume(self)

    def head(self):
        m, look = self.m, self.look
        self.joint("head", (0, 0, 1.495), "spine")
        self.form(0, .012, [(1.464, .072, .064), (1.54, .063, .063),
                            (1.593, .071, .081)], look.skin)
        self.form(0, .03, [(1.551, .059, .071), (1.571, .085, .101),
                          (1.61, .106, .112), (1.65, .114, .123),
                          (1.691, .11, .122), (1.71, .111, .123), (1.764, .113, .116),
                          (1.819, .089, .083), (1.842, .046, .047)], look.skin)
        hat = look.style in ("varsity", "uniform", "beanie")
        color = ("202632" if look.style != "beanie" else look.accent) if hat else look.hair
        self.form(0, .012, [(1.716, .118, .142), (1.735, .124, .148),
                            (1.772, .118, .144), (1.815, .108, .131),
                            (1.851, .088, .107), (1.874, .043, .058)], color)
        if look.style in ("varsity", "uniform"):
            m.box(0, .139, 1.738, .231, .224, .021, color, .081)
            m.box(0, .151, 1.785, .044, .016, .036, look.accent)
            if not self.simple:
                self.form(0, .012, [(1.723, .124, .151), (1.734, .125, .153)], look.accent)
        if self.simple:
            return
        self.form(0, .144, [(1.636, .023, .018), (1.65, .021, .033),
                            (1.684, .013, .014)], look.skin, 10)
        for s, h in SIDES:
            self.form(s*.11, .027, [(1.607, .016, .012), (1.648, .018, .029),
                                    (1.68, .013, .016)], look.skin, 12)
            m.box(s*.05, .144, 1.671, .04, .014, .019, "f0e4d3", angle=-s*.35)
            m.box(s*.048, .151, 1.671, .018, .009, .021, "221d21", angle=-s*.35)
            m.box(s*.052, .149, 1.695, .054, .013, .012, look.hair, angle=-s*.35)
            m.box(s*.101, .065, 1.697, .02, .034, .078, look.hair)
        if look.style == "curls":
            for i in range(11):
                self.form(.083*cos(tau*i/11), .115*sin(tau*i/11),
                          [(1.69, .033, .032), (1.774, .065, .069),
                           (1.847, .038, .041)], look.hair, 10)
        if look.style in ("bob", "ponytail"):
            self.form(0, -.114, [(1.523, .084, .047), (1.651, .124, .089),
                                 (1.778, .113, .073)], look.hair, 16)
            if look.style == "ponytail":
                self.form(0, -.201, [(1.441, .035, .033), (1.551, .058, .06),
                                     (1.716, .064, .067)], look.hair, 16)
        if look.style == "beanie":
            self.form(0, .011, [(1.716, .123, .152), (1.765, .126, .154)], look.coat)
        if look.style in ROLES:
            hair(self)
        self.joint("jaw", (0, .017, 1.604), "head")
        m.box(0, .142, 1.603, .069, .011, .011, "612e24")
        m.box(0, .143, 1.607, .056, .011, .004, "ecdfcd")

    def arm(self, s, h):
        m, look = self.m, self.look
        self.joint("arm_"+h, (s*.209, 0, 1.405), "spine")
        base = look.accent if look.style in ("varsity", "hi_vis", "cass") else look.coat
        self.form(s*.238, 0, [(1.096, .052, .063), (1.13, .069, .071),
                             (1.2, .068, .073), (1.333, .079, .091),
                             (1.402, .073, .085), (1.449, .055, .068),
                             (1.466, .037, .048)], base, 20)
        if not self.simple:
            for z in (1.296, 1.338):
                self.form(s*.238, 0, [(z, .079, .094), (z+.019, .081, .094)],
                          look.coat if base != look.coat else look.accent, 18)
        self.joint("forearm_"+h, (s*.249, 0, 1.12), "arm_"+h)
        self.form(s*.253, 0, [(.829, .049, .045), (.883, .06, .062),
                             (.968, .07, .068), (1.05, .065, .069),
                             (1.119, .068, .071), (1.144, .052, .057)], base, 20)
        if not self.simple:
            self.form(s*.253, 0, [(.817, .05, .048), (.862, .056, .061),
                                 (.879, .061, .062)], "202632", 20)
            self.form(s*.253, 0, [(.831, .054, .055), (.841, .056, .058)], look.accent, 20)
        self.form(s*.254, .007, [(.679, .022, .031), (.697, .043, .054),
                                  (.739, .047, .061), (.795, .046, .058),
                                  (.828, .038, .041), (.846, .031, .036)], look.skin, 18)
        if not self.simple:
            self.form(s*.22, .047, [(.722, .014, .013), (.757, .021, .025),
                                     (.792, .022, .019)], look.skin, 12)
            if s < 0:
                m.box(-.312, 0, .846, .018, .063, .059, "Chrome", .007)
                m.box(-.322, 0, .846, .005, .042, .041, "Glass")

    def leg(self, s, h):
        m, look, x = self.m, self.look, s*.103
        self.joint("leg_"+h, (x, 0, .946))
        self.form(x, 0, [(.479, .067, .082), (.512, .081, .091), (.62, .085, .095),
                         (.705, .092, .113), (.797, .099, .119),
                         (.883, .091, .114), (.939, .073, .095)], look.pants)
        self.joint("shin_"+h, (x, 0, .512), "leg_"+h)
        self.form(x, 0, [(.106, .062, .055), (.147, .077, .078),
                         (.202, .063, .07), (.265, .068, .078),
                         (.406, .086, .089), (.478, .077, .089),
                         (.514, .079, .086), (.529, .072, .076)], look.pants, 22)
        if not self.simple:
            self.form(x, 0, [(.118, .07, .068), (.147, .081, .083),
                             (.16, .078, .081)], "242935", 20)
        self.joint("shoe_"+h, (x, 0, .113), "shin_"+h)
        self.form(x, .054, [(0, .077, .149), (.013, .082, .164),
                            (.038, .082, .17), (.05, .08, .159)], "efe6c9", 22)
        self.form(x, .051, [(.044, .078, .161), (.067, .077, .159),
                            (.084, .071, .134), (.118, .061, .1)],
                  look.coat if look.style != "varsity" else "28252c", 22)
        if not self.simple:
            for i in range(3):
                m.box(x, .103+.023*i, .121-i*.008, .076, .013, .014, "efe6c9")
            m.box(x+s*.071, .046, .072, .016, .131, .026, look.accent)

    def build(self):
        self.torso()
        self.head()
        for s, h in SIDES:
            self.arm(s, h)
            self.leg(s, h)
        self.bind("")
        width = self.look.width
        self.m.verts = [(x*width, y, z) for x, y, z in self.m.verts]
        actor = self.m.finish("actor", True)
        if self.simple:
            return
        armature = bpy.data.armatures.new("CityRig")
        rig = bpy.data.objects.new("rig", armature)
        bpy.context.scene.collection.objects.link(rig)
        rig.select_set(True)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        for name, ((x, y, z), parent) in self.joints.items():
            bone = armature.edit_bones.new(name)
            # All local Y axes point up, X bends limbs, Y turns and Z abducts.
            bone.head, bone.tail = (x*width, y, z), (x*width, y, z+.1)
            if parent:
                bone.parent = armature.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        for name, indices in self.weights.items():
            actor.vertex_groups.new(name=name).add(indices, 1., "REPLACE")
        actor.parent = rig
        actor.modifiers.new("Skin", "ARMATURE").object = rig
        proxy("actor", 0, 0, .911, .53*width, .393, 1.822)
        animate(rig)


def build_actor(index, lod=0):
    Tailor(LOOKS[index], lod == 2).build()
