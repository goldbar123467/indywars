"""Static vendor geometry. Local X points toward the cab, -Y toward the queue."""

import runpy
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

SHAPES = runpy.run_path(str(Path(__file__).resolve().parents[2] / "lib/shapes.py"))
Mesh = SHAPES["Mesh"]
Point = tuple[float, float, float]


class Vendor:
    def __init__(self, name: str):
        self.name = name
        self.paint, self.trim, self.glow, self.proxy = Mesh(), Mesh(), Mesh(), Mesh()
        self.glyphs = {}

    def layer(self, color: str):
        return {"!": self.glow, "#": self.trim}.get(color[0], self.paint)

    def box(self, x, y, z, w, d, h, color, bevel=0, angle=0):
        self.layer(color).box(x, y, z, w, d, h, color.lstrip("!#"), bevel, angle)

    def face(self, points, color):
        mesh = self.layer(color)
        mesh.face(points, color.lstrip("!#"))

    def prism(self, profile, y, width, color):
        """Extrude a counterclockwise side elevation along -Y."""
        rings = [[(x, y + shift, z) for x, z in profile] for shift in (width / 2, -width / 2)]
        self.layer(color).loft(rings, color.lstrip("!#"))

    def turned(self, x, y, profile, color, sides=12):
        self.layer(color).lathe(x, y, profile, color.lstrip("!#"), sides)

    def tube(self, a: Point, b: Point, radius: float, color: str, sides=6):
        axis = (Vector(b) - Vector(a)).normalized()
        right = axis.orthogonal().normalized()
        up = axis.cross(right)
        offsets = [
            radius * (cos(tau * i / sides) * right + sin(tau * i / sides) * up) for i in range(sides)
        ]
        rings = [[tuple(Vector(p) + off) for off in offsets] for p in (a, b)]
        self.layer(color).loft(rings, color.lstrip("!#"))

    def panel(self, x, y, z, w, h, color):
        self.face(
            [
                (x - w / 2, y, z - h / 2),
                (x + w / 2, y, z - h / 2),
                (x + w / 2, y, z + h / 2),
                (x - w / 2, y, z + h / 2),
            ],
            color,
        )

    def outline(self, text: str, bold: float):
        """Tessellate the bundled Blender font, retaining holes and only front faces."""
        curve = bpy.data.curves.new("CCVendorLetters", "FONT")
        obj = bpy.data.objects.new("CCVendorLetters", curve)
        bpy.context.scene.collection.objects.link(obj)
        try:
            curve.body = text
            curve.resolution_u = 3
            curve.offset = bold
            deps = bpy.context.evaluated_depsgraph_get()
            evaluated = obj.evaluated_get(deps)
            geo = evaluated.to_mesh()
            try:
                geo.calc_loop_triangles()
                verts = [(v.co.x, v.co.y) for v in geo.vertices]
                lo, bot = map(min, zip(*verts))
                hi, top = map(max, zip(*verts))
                uv = [((x - lo) / (hi - lo) - 0.5, (y - bot) / (top - bot) - 0.5) for x, y in verts]
                return [
                    [uv[i] for i in tri.vertices]
                    for tri in geo.loop_triangles
                    if tri.normal.z > 0.9 and tri.area > 1e-9
                ]
            finally:
                evaluated.to_mesh_clear()
        finally:
            bpy.data.objects.remove(obj, do_unlink=True)
            bpy.data.curves.remove(curve)

    def text(self, text, x, y, z, w, h, color, slant=0, bold=0.009, angle=0):
        key = text, bold
        if key not in self.glyphs:
            self.glyphs[key] = self.outline(text, bold)
        for tri in self.glyphs[key]:
            self.face(
                [
                    (
                        x + cos(angle) * (a * w + b * h * slant),
                        y + sin(angle) * (a * w + b * h * slant),
                        z + b * h,
                    )
                    for a, b in tri
                ],
                color,
            )

    def finish(self, origin: Point, angle: float, preview=False):
        """Ground pivot, transform shared by all vertex batches and the proxy."""
        batches = [
            ("Vendor_", self.paint, 0.58, 0.04),
            ("Metal_", self.trim, 0.28, 0.54),
            ("Neon_", self.glow, 0.32, 0.05),
            ("COL_", self.proxy, 0.9, 0),
        ]
        for prefix, part, rough, metal in batches:
            name = prefix + self.name
            if part is self.proxy and preview:
                continue
            obj = part.finish(name, vertex=True, at=origin)
            obj.rotation_euler.z = angle
            mat = obj.data.materials[0]
            shader = next(node for node in mat.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
            shader.inputs["Roughness"].default_value = rough
            shader.inputs["Metallic"].default_value = metal
            if part is self.glow:
                mat.name = "EMIS_" + self.name
            if part is self.proxy:
                obj.hide_render = True
            if preview:
                attr = mat.node_tree.nodes.new("ShaderNodeVertexColor")
                attr.layer_name = "Color"
                mat.node_tree.links.new(attr.outputs[0], shader.inputs["Base Color"])
                if part is self.glow:
                    mat.node_tree.links.new(attr.outputs[0], shader.inputs["Emission Color"])
                    shader.inputs["Emission Strength"].default_value = 1.6
            print(name, len(obj.data.vertices), "verts", len(obj.data.loop_triangles), "tris")
