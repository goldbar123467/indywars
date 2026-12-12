"""Batched Blender authoring primitives in the runtime's metre, Y-up frame."""
from functools import lru_cache
from math import cos, pi, sin, tau

import bmesh
import bpy
from mathutils import Vector
from lib.shapes import linear

Point = tuple[float, float, float]
Material = bpy.types.Material
Color = str | Material


@lru_cache(None)
def mat(name: str, hexcolor: str, rough: float = .55, metal: float = 0,
        glow: float = 0, alpha: float = 1) -> Material:
    prefix = "EMIS_" if glow and not name.startswith("EMIS_") else ""
    surface = bpy.data.materials.new(prefix + name)
    surface.use_nodes = True
    shader = next(n for n in surface.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = linear(hexcolor.lstrip("#"))
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Alpha"].default_value = alpha
    if glow:
        shader.inputs["Emission Color"].default_value = color
        shader.inputs["Emission Strength"].default_value = glow
    surface.diffuse_color = (*color[:3], alpha)
    surface.use_backface_culling = alpha == 1
    surface["finish"] = [float(rough), float(metal), float(glow), float(alpha)]
    return surface


class Batch:
    def __init__(self, material: Material):
        self.material = material
        self.verts = []
        self.faces = []
        self.colors = []
        self.smooth = []

    def emit(self, name: str) -> None:
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts, [], self.faces)
        data.polygons.foreach_set("use_smooth", self.smooth)
        data.materials.append(self.material)
        if self.colors:
            colors = data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
            colors.data.foreach_set("color", self.colors)
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)


_batches: dict[str, Batch] = {}


def finish() -> None:
    for name, batch in _batches.items():
        batch.emit(name)


def mesh(name: str, verts, faces, color: Color, smooth: bool = False) -> None:
    if isinstance(color, str):
        color = mat("Pigment_" + color.lstrip("#"), color)
    rough, metal, glow, alpha = color["finish"]
    proxy = name.startswith("COL_")
    vertex = not proxy and not glow and alpha == 1
    if proxy:
        key = "COL_loft"
    elif vertex:
        # Bucket finishes to retain PBR response without a draw for each pigment.
        r, m = round(rough * 6), round(metal * 4)
        key = f"Loft_R{r}_M{m}"
    else:
        key = color.name
    if key not in _batches:
        surface = mat(key, "ffffff", r/6, m/4) if vertex else color
        _batches[key] = Batch(surface)
    batch = _batches[key]
    start = len(batch.verts)
    batch.verts.extend((x, -z, y) for x, y, z in verts)
    if vertex:
        batch.colors.extend(list(color.diffuse_color) * (len(batch.verts) - start))
    count = len(batch.faces)
    batch.faces.extend(tuple(start+i for i in f) for f in faces)
    batch.smooth.extend([smooth] * (len(batch.faces) - count))


@lru_cache(None)
def _cube(size: Point, bevel: float, segments: int):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = tuple(a*b for a, b in zip(v.co, size))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, .49*min(size)),
                        segments=segments, affect="EDGES", profile=.5)
    bm.verts.index_update()
    verts = [tuple(v.co) for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return verts, faces


def _place(verts, pos: Point, yaw: float):
    x, y, z = pos
    c, s = cos(yaw), sin(yaw)
    return [(x+c*u+s*w, y+v, z+c*w-s*u) for u, v, w in verts]


def box(name: str, pos: Point, size: Point, color: Color, bevel: float = 0,
        yaw: float = 0, segments: int = 2) -> None:
    verts, faces = _cube(tuple(size), bevel, segments)
    mesh(name, _place(verts, pos, yaw), faces, color)


def col(name: str, pos: Point, size: Point, yaw: float = 0) -> None:
    box("COL_" + name, pos, size, "Rubber", yaw=yaw)


def _rings(n: int, rows: int):
    return [(i+j*n, (i+1)%n+j*n, (i+1)%n+(j+1)*n, i+(j+1)*n)
            for j in range(rows-1) for i in range(n)]


def _tube(name, verts, n, color):
    mesh(name, verts, _rings(n, 2), color, True)
    mesh(name, verts, [tuple(reversed(range(n))), tuple(range(n, n*2))], color)


def cyl(name: str, pos: Point, radius: float, height: float, color: Color,
        n: int = 24, top: float | None = None) -> None:
    x, y, z = pos
    upper = radius if top is None else max(.0001, top)
    verts = [(x+r*cos(i*tau/n), y+h, z-r*sin(i*tau/n))
             for h, r in ((-height/2, radius), (height/2, upper)) for i in range(n)]
    _tube(name, verts, n, color)


def rod(name: str, start: Point, end: Point, radius: float, color: Color, n: int = 10) -> None:
    a, b = Vector(start), Vector(end)
    direction = (b-a).normalized()
    u = direction.orthogonal().normalized()
    v = direction.cross(u)
    verts = [p+radius*(u*cos(i*tau/n)+v*sin(i*tau/n)) for p in (a, b) for i in range(n)]
    _tube(name, verts, n, color)


def ball(name: str, pos: Point, size: Point, color: Color, n: int = 16, yaw: float = 0) -> None:
    a, b, c = [d*.5 for d in size]
    steps = max(3, n//2)
    verts = []
    for j in range(1, steps):
        t = pi*j/steps
        verts.extend((a*sin(t)*cos(i*tau/n), -b*cos(t), -c*sin(t)*sin(i*tau/n)) for i in range(n))
    base = len(verts)
    verts.extend([(0, -b, 0), (0, b, 0)])
    faces = _rings(n, steps-1)
    for i in range(n):
        k = (i+1)%n
        faces.extend([(base, k, i), (base+1, base-n+i, base-n+k)])
    mesh(name, _place(verts, pos, yaw), faces, color, True)
