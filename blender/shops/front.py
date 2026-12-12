"""Shared shop geometry. Local axes are Three's right, up and out, in metres."""
from functools import lru_cache
from math import cos, hypot, sin, tau

import bpy

from lib.shapes import Mesh


@lru_cache(maxsize=128)
def lettering(label: str):
    """Bake Blender's built-in type once per label, keeping counters and kerning."""
    curve = bpy.data.curves.new("Retail type", "FONT")
    curve.body = label.upper()
    curve.resolution_u = 3
    curve.offset = .012
    curve.space_character = 1.08
    obj = bpy.data.objects.new("Retail type", curve)
    bpy.context.scene.collection.objects.link(obj)
    try:
        model = obj.to_mesh()
        points = [(v.co.x, v.co.y) for v in model.vertices]
        low, bottom = map(min, zip(*points))
        high, top = map(max, zip(*points))
        center = (low + high) / 2, (top + bottom) / 2
        vertices = [((x - center[0]) / (high - low), (y - center[1]) / (top - bottom))
                    for x, y in points]
        faces = [tuple(vertices[i] for i in t.vertices) for t in model.loop_triangles
                 if t.normal.z > .9]
        if not faces:
            raise ValueError(f"Empty signage for {label}")
        return faces
    finally:
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(curve)


class Front:
    def __init__(self, solid: Mesh, neon: Mesh, shop: dict, yaw: float):
        self.solid, self.neon = solid, neon
        self.x, self.z = shop["x"], shop["z"]
        self.tx, self.nx = cos(yaw), sin(yaw)
        self.limit = shop["width"] / 2
        self.shop_id = shop["id"]

    def face(self, points, color: str) -> None:
        mesh = self.neon if color.startswith("!") else self.solid
        vertices = []
        for x, y, depth in points:
            if not (abs(x) <= self.limit + .001 and 0 <= y <= 4.5 and -.04 <= depth <= .5501):
                raise ValueError(f"{self.shop_id} exceeds facade limits at {(x,y,depth)}")
            # Local front normal transforms to (sin(yaw), 0, cos(yaw)) in Three.
            vertices.append((self.x + x*self.tx + depth*self.nx,
                             -self.z + x*self.nx - depth*self.tx, y))
        mesh.face(vertices, color[1:])

    def panel(self, x, y, z, width, height, color):
        a, b = width / 2, height / 2
        self.face([(x-a,y-b,z), (x+a,y-b,z), (x+a,y+b,z), (x-a,y+b,z)], color)

    def box(self, x, y, z, width, height, depth, color):
        a, b, c = width / 2, height / 2, depth / 2
        rings = [[(x-a,y-b,d), (x+a,y-b,d), (x+a,y+b,d), (x-a,y+b,d)]
                 for d in (z-c,z+c)]
        self.face(rings[1], color)
        self.face(rings[0][::-1], color)
        for i in range(4):
            self.face([rings[0][i-1], rings[0][i], rings[1][i], rings[1][i-1]], color)

    def disc(self, x, y, z, rx, ry, color, n=16):
        self.face([(x + rx*cos(i*tau/n), y + ry*sin(i*tau/n), z) for i in range(n)], color)

    def line(self, x1, y1, x2, y2, z, thickness, color):
        dx, dy = x2-x1, y2-y1
        scale = thickness / (2*hypot(dx,dy))
        a, b = -dy*scale, dx*scale
        self.face([(x1-a,y1-b,z), (x2-a,y2-b,z), (x2+a,y2+b,z), (x1+a,y1+b,z)], color)

    def text(self, label, x, y, z, max_width, height, color, *, slant=0.0):
        width = max_width - abs(slant) * height
        for face in lettering(label):
            self.face([(x + u*width + slant*v*height, y + v*height, z) for u, v in face], color)

    def blade(self, x, y, width, height, color, accent, label):
        """Two-sided vertical sign with rings, a cantilever and an illuminated spine."""
        tip, mid = .535, .535 - width / 2
        steel = "#242534"
        self.box(x, y + height/2 + .092, .36, .083, .047, .36, steel)
        for sign in (-1, 1):
            self.box(x, y + height/2 + .045, mid + sign*.28*width, .024, .095, .024, "#b19468")
        self.box(x, y, mid, .104, height, width, color)
        self.panel(x, y, tip+.006, .034, height-.038, accent)
        pitch = (height-.105)/len(label)
        for sign in (-1,1):
            def side(points, paint, offset=.062):
                self.face([(x+sign*offset, y+v, mid-sign*u) for u,v in points], paint)
            for end in (-1, 1):
                h = end*(height/2-.029)
                a = width*.47
                side([(-a,h-.01),(a,h-.01),(a,h+.01),(-a,h+.01)],accent)
            for i, char in enumerate(label):
                dy = (len(label)*.5-i-.5)*pitch
                for face in lettering(char):
                    side([(u*width*.64, dy + v*min(.252, pitch*.8)) for u, v in face],accent,.065)


def base(s: Front, w: float, palette: tuple[str, ...]) -> None:
    """Recessed cases, lit transom and a bronze-trimmed pair of pull doors."""
    paint, trim, frame, glass, accent = palette
    chrome, brass, shade = "#cabfaf", "#e4b775", "#121d25"
    s.box(0, 2.21, .08, w, 4.42, .2, frame)
    s.box(0, 3.68, .24, w-.035, 1.28, .14, paint)
    s.box(0, 4.34, .302, w, .055, .346, trim)
    s.box(0, 4.408, .333, w, .08, .424, frame)
    s.panel(0, 4.413, .549, w-.055, .016, accent)
    s.box(0, 2.948, .252, w-.06, .188, .2, frame)
    s.box(0, .058, .265, w, .116, .185, shade)
    span = w/2 - 1.28
    for d in (-1, 1):
        case = d*(1.02+span/2)
        s.box(case, 1.685, .18, span, 2.33, .04, glass)
        s.box(case, .278, .23, span, .356, .14, paint)
        s.box(case, .482, .308, span+.065, .081, .26, frame)
        s.panel(case, .49, .442, span, .015, trim)
        s.box(case, 2.887, .28, span, .08, .22, frame)
        s.panel(case, 2.89, .395, span-.04, .017, trim)
        # The corner post steps back beside the hanging sign.
        s.box(d*(w/2-.13), 1.536, .176, .253, 3.015, .072, paint)
        for x in (d*(w/2-.238), d*.947):
            width = .044 if abs(x)>1 else .14
            s.box(x, 1.55, .26, width, 2.89, .26, frame)
            s.panel(x, 1.55, .395, width*.5, 2.87, trim)
        for end in (.205, 2.9):
            s.box(d*(w/2-.135), end, .276, .242, .174, .21, frame)
            s.panel(d*(w/2-.135), end, .39, .206, .026, trim)

    # Alternating reflected bands and hardware add depth to the entrance.
    s.box(0, 1.46, .215, 1.75, 2.89, .13, shade)
    for side in (-1, 1):
        x = side*.416
        s.box(x, 1.286, .272, .821, 2.417, .075, paint)
        s.panel(x, 1.372, .314, .709, 2.093, "#263a45")
        for dx, thick in ((-.135,.157),(.026,.035)):
            s.line(x+dx-.136, .33, x+dx+.278, 2.406, .322, thick, "#354e59")
        s.box(x, .217, .314, .737, .17, .03, chrome)
        s.box(x, 1.108, .326, .756, .078, .05, trim)
        for y in (.33, 1.13, 2.255):
            s.box(side*.825, y, .331, .052, .134, .045, chrome)
        for y in (.884, 1.369):
            s.box(side*.158, y, .36, .085, .054, .102, brass)
        s.box(side*.158, 1.123, .418, .048, .564, .054, brass)
        s.panel(side*.158, 1.123, .448, .012, .55, "#fff0c6")
        s.disc(side*.063, 1.066, .361, .028, .028, brass, 10)
        s.panel(side*.063, 1.066, .365, .007, .022, shade)
    s.box(0, .127, .416, 1.75, .063, .263, chrome)
    s.panel(0, 2.666, .294, 1.602, .26, glass)
    for i in range(-4, 5):
        s.panel(i*.17, 2.667, .307, .141, .215, "!bd733d" if i%2 else "!e19e57")
    s.box(0, 2.487, .304, 1.713, .08, .13, trim)
    for side in (-1, 1):
        s.line(-.416, 2.281, -.416+side*.234, 2.032, .335, .014, brass)
    s.box(-.416, 1.887, .343, .641, .315, .031, accent)
    s.panel(-.416, 1.887, .364, .603, .28, shade)
    s.text("OPEN", -.416, 1.891, .374, .506, .152, "!ffb769")
    s.panel(.416, 1.796, .343, .437, .461, "#ffe9bb")
    s.text("HOURS", .416, 1.933, .35, .343, .09, frame)
    for i in range(4):
        s.panel(.414, 1.835-i*.067, .349, .32-(i%2)*.056, .016, frame)
