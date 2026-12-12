"""Static shop geometry. Arguments follow Three's Y-up coordinate system, in metres."""
from functools import lru_cache
from math import cos, pi, sin, tau

import bpy

from lib.shapes import Mesh, linear


surface = Mesh()
steel = Mesh()
lights = Mesh()


def _paint(color: str) -> tuple[Mesh, str]:
    code = color.lstrip("!+#").lower()
    if color.startswith("!"):
        return lights, "EMIS_" + code
    return (steel if color.startswith("+") else surface), code


def box(x, y, z, w, h, d, color, yaw=0, tilt=0, pitch=0):
    """Centered cuboid. Pitch around X, tilt around Z, then yaw around Y."""
    mesh, code = _paint(color)
    if not tilt and not pitch:
        mesh.box(x, -z, y, w, d, h, code, angle=yaw)
        return
    a, b, c, s, u, v = cos(yaw), sin(yaw), cos(tilt), sin(tilt), cos(pitch), sin(pitch)

    def vertex(i, j, k):
        j, k = u*j - v*k, v*j + u*k
        i, j = c*i - s*j, s*i + c*j
        return x+a*i+b*k, -z+b*i-a*k, y+j

    mesh.loft([[vertex(i*w/2, j*h/2, k*d/2) for i, k in
                ((-1, 1), (1, 1), (1, -1), (-1, -1))] for j in (-1, 1)], code)


def cyl(x, y, z, r, h, color, axis="y", n=16):
    mesh, code = _paint(color)
    if axis == "y":
        mesh.lathe(x, -z, [(y-h/2, r), (y+h/2, r)], code, n)
        return
    if axis not in ("x", "z"):
        raise ValueError(axis)
    ring = [(r*cos(i*tau/n), r*sin(i*tau/n)) for i in range(n)]
    mesh.loft([[(x+t, -z+u, y+v) if axis == "x" else (x+u, -z-t, y+v)
                for u, v in ring] for t in (-h/2, h/2)], code)


@lru_cache(maxsize=256)
def _type(label: str):
    """Bake Blender's built-in vector type once for each distinct inscription."""
    curve = bpy.data.curves.new("Lettering", "FONT")
    curve.body = label
    curve.resolution_u = 3
    curve.fill_mode = "FRONT"
    obj = bpy.data.objects.new("Lettering", curve)
    bpy.context.scene.collection.objects.link(obj)
    data = obj.to_mesh()
    try:
        points = [(v.co.x, v.co.y) for v in data.vertices]
        xs, ys = zip(*points)
        cx, cy = (min(xs)+max(xs))/2, (min(ys)+max(ys))/2
        coords = [(u-cx, v-cy) for u, v in points]
        faces = [tuple(p.vertices) for p in data.polygons]
        return coords, faces, max(xs)-min(xs), max(ys)-min(ys)
    finally:
        obj.to_mesh_clear()
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.curves.remove(curve)


def text(label, x, y, z, height, color, yaw=0, max_width=None):
    """Centered lettering facing local +Z. Constrain horizontal scale on narrow signs."""
    mesh, code = _paint(color)
    coords, faces, w, h = _type(label)
    sy = height / h
    sx = min(sy, max_width / w) if max_width else sy
    c, s = sx*cos(yaw), sx*sin(yaw)
    # Mesh.finish expects independent corners before glTF welding.
    verts = [(x+c*u, -z+s*u, y+sy*v) for u, v in coords]
    for face in faces:
        mesh.face([verts[i] for i in face], code)


def shell(floor, wall, ceiling, trim):
    """Front, rear, side walls, entry and diffusing street-facing window panels."""
    box(0, -.06, -5, 12, .12, 10, floor)
    box(0, 4.26, -5, 12, .12, 10, ceiling)
    box(0, 2.1, -10.06, 12, 4.2, .12, wall)
    frame = "+#647585"
    for sign in (-1, 1):
        box(6.06*sign, 2.1, -5, .12, 4.2, 10, wall)
        box(5.97*sign, .09, -5, .06, .18, 10, trim)
        x = sign*3.5
        box(x, .34, .06, 5, .68, .12, wall)
        box(x, 1.99, .05, 5, 2.62, .04, "!#bddcea")
        box(x, 2.84, .019, 5, .92, .02, "!#e0f4ff")
        for y in (.68, 2.38, 3.3):
            box(x, y, -.02, 5, .075, .145, trim)
        for i in range(5):
            box(sign*(1+i*1.25), 1.98, -.01, .075, 2.68, .14, trim)
        box(x, .645, -.06, 5, .09, .25, frame)
        box(sign*.5, 1.31, .05, 1, 2.62, .05, "!#bddcea")
        for y in (.12, 1.04, 2.55):
            box(sign*.5, y, -.008, 1, .14, .11, frame)
        box(sign*.045, 1.3, 0, .082, 2.6, .12, frame)
        box(sign*.5, 1.04, -.095, .84, .055, .085, trim)
    box(0, 2.96, .025, 2, .68, .08, wall)
    box(0, 3.75, .06, 12, .9, .12, wall)
    box(0, 2.9, -.04, .82, .32, .12, "#174844")
    text("EXIT", 0, 2.9, -.104, .2, "!#aaffcf", pi)
    box(0, .006, -.59, 2.3, .012, 1.18, trim)
    for i in range(12):
        box(0, .014, -.09-.09*i, 2.16, .005, .032, "#39454b")


def finish(kind: str):
    """Emit two vertex-colored meshes and one multi-material emissive mesh."""
    surface.finish(kind + "_interior", vertex=True)
    if steel.faces:
        metal = steel.finish(kind + "_metal", vertex=True)
        shader = metal.active_material.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Metallic"].default_value = .47
        shader.inputs["Roughness"].default_value = .28
    # The library resolves material colors before it constructs Principled nodes.
    from lib.shapes import PALETTE
    for name in sorted(set(lights.colors)):
        PALETTE[name] = name.removeprefix("EMIS_")
    lit = lights.finish(kind + "_lit")
    for mat in lit.data.materials:
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = linear("17181b")
        is_window = mat.name in {"EMIS_bddcea", "EMIS_e0f4ff"}
        shader.inputs["Emission Strength"].default_value = .9 if is_window else 1.8
