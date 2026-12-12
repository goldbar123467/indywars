"""Meter-based mesh tools shared between MCP preview and the factory build."""
from math import cos, sin, tau
import bpy

PALETTE = {
    "Rubber": "151a23", "Tread": "272c36", "Graphite": "303743", "Chrome": "b0c1c9",
    "Glass": "1c3449", "Paint": "ff4814", "Stripe": "fff3d4", "Orange": "ff5812",
    "Reflector": "fff6dc", "EMIS_tail": "ff1d05", "EMIS_head": "ffeec3",
    "Metal": "455061", "Brass": "bb8642", "Bronze": "376666",
}


def linear(code: str) -> tuple:
    rgb = bytes.fromhex(PALETTE.get(code, code))
    return tuple(((c / 255 + 0.055) / 1.055) ** 2.4 if c > 10 else c / 3294.6 for c in rgb) + (1,)


def material(code: str, vertex=False):
    name = "CC_" + code if not code.startswith("EMIS_") else code
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = (1, 1, 1, 1) if vertex else linear(code)
    shader.inputs["Base Color"].default_value = color
    mat.diffuse_color = color
    shader.inputs["Roughness"].default_value = 0.23 if code in ("Glass", "Chrome", "Paint") else 0.77
    shader.inputs["Metallic"].default_value = 0.7 if code in ("Chrome", "Brass") else 0.05
    if code == "Paint":
        shader.inputs["Coat Weight"].default_value = 0.8
    if code.startswith("EMIS_"):
        shader.inputs["Emission Color"].default_value = color
        shader.inputs["Emission Strength"].default_value = 3.5
    return mat


class Mesh:
    def __init__(self):
        self.verts, self.faces, self.colors = [], [], []

    def face(self, points, color):
        start = len(self.verts)
        self.verts.extend(points)
        self.faces.append(tuple(range(start, len(self.verts))))
        self.colors.append(color)

    def loft(self, rings, color, caps=True):
        if caps:
            self.face(rings[0][::-1], color)
            self.face(rings[-1], color)
        for a, b in zip(rings, rings[1:]):
            for i in range(len(a)):
                self.face([a[i-1], a[i], b[i], b[i-1]], color)

    def box(self, x, y, z, w, d, h, color, bevel=0, angle=0):
        self.loft([rect(x, y, z + dz, w, d, bevel, angle) for dz in (-h/2, h/2)], color)

    def lathe(self, x, y, profile, color, n=24):
        self.loft([[(x + r*cos(tau*i/n), y + r*sin(tau*i/n), z)
                    for i in range(n)] for z, r in profile], color)

    def finish(self, name, vertex=False, at=(0, 0, 0)):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts, [], self.faces)
        data.update()
        if vertex:
            data.materials.append(material(name, True))
            colors = data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
            table = {c: linear(c) for c in set(self.colors)}
            colors.data.foreach_set("color", [v for c, face in zip(self.colors, self.faces)
                                               for _ in face for v in table[c]])
        else:
            indices = dict.fromkeys(self.colors)
            for i, color in enumerate(indices):
                indices[color] = i
                data.materials.append(material(color))
            data.polygons.foreach_set("material_index", [indices[c] for c in self.colors])
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = at
        if name.startswith("COL_"):
            obj.hide_render = True
            obj.display_type = "WIRE"
        return obj


def rect(x, y, z, w, d, b=0, angle=0):
    a, c = w/2, d/2
    corners = [(-a, -c), (a, -c), (a, c), (-a, c)] if not b else [
        (-a+b, -c), (a-b, -c), (a, -c+b), (a, c-b),
        (a-b, c), (-a+b, c), (-a, c-b), (-a, -c+b)]
    return [(x+u*cos(angle)-v*sin(angle), y+v*cos(angle)+u*sin(angle), z) for u, v in corners]


def proxy(name, x, y, z, w, d, h):
    mesh = Mesh()
    mesh.box(x, y, z, w, d, h, "Rubber")
    return mesh.finish("COL_" + name)
