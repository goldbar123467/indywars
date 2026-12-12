"""Author in local metres, Y up. Rotate into Blender only as the meshes are linked."""

from collections import defaultdict
from functools import lru_cache
from math import cos, sin, tau

import bmesh
import bpy
from mathutils import Vector

Point = tuple[float, float, float]
Material = bpy.types.Material
_batches = defaultdict(lambda: ([], []))


def material(name: str, color: str, metallic=0.0, roughness=0.5, emission=0.0) -> Material:
    def linear(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    rgba = tuple(linear(v / 255) for v in bytes.fromhex(color.lstrip("#"))) + (1.0,)
    mat = bpy.data.materials.new(("EMIS_" if emission else "") + name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    mat.diffuse_color = rgba
    bsdf = mat.node_tree.nodes.get("Principled BSDF").inputs
    bsdf["Base Color"].default_value = rgba
    bsdf["Metallic"].default_value = metallic
    bsdf["Roughness"].default_value = roughness
    if emission:
        bsdf["Emission Color"].default_value = rgba
        bsdf["Emission Strength"].default_value = emission
    return mat


def _append(mat, vertices, faces):
    positions, polygons = _batches[mat]
    offset = len(positions)
    positions.extend((x, -z, y) for x, y, z in vertices)
    polygons.extend(tuple(i + offset for i in face) for face in faces)


@lru_cache(None)
def _block(size: Point, bevel: float):
    x, y, z = (d * 0.5 for d in size)
    verts = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
             (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
             (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
    if not bevel:
        return verts, faces
    mesh = bmesh.new()
    points = [mesh.verts.new(v) for v in verts]
    for face in faces:
        mesh.faces.new([points[i] for i in face])
    mesh.normal_update()
    bmesh.ops.bevel(mesh, geom=list(mesh.edges), offset=min(bevel, min(size) * 0.45),
                    segments=1, affect="EDGES")
    mesh.verts.index_update()
    verts = [tuple(v.co) for v in mesh.verts]
    faces = [tuple(v.index for v in f.verts) for f in mesh.faces]
    mesh.free()
    return verts, faces


def box(name: str, center: Point, size: Point, mat: Material, bevel=0.0, yaw=0.0):
    vertices, faces = _block(tuple(size), bevel)
    x, y, z = center
    c, s = cos(yaw), sin(yaw)
    _append(mat, ((x + c * a + s * d, y + b, z - s * a + c * d)
                  for a, b, d in vertices), faces)


def collision(name: str, center: Point, size: Point, yaw=0.0):
    # All solids share a single separate triangle mesh. Never hull the open entrance.
    box(name, center, size, None, yaw=yaw)


def beam(name: str, start: Point, end: Point, width: float, mat: Material, depth=None):
    a, b = Vector(start), Vector(end)
    delta = b - a
    orientation = Vector((0, 0, 1)).rotation_difference(delta.normalized())
    verts, faces = _block((width, depth or width, delta.length), 0)
    midpoint = (a + b) / 2
    _append(mat, (midpoint + orientation @ Vector(v) for v in verts), faces)


def cylinder(name: str, center: Point, radius: float, height: float, mat: Material,
             axis="y", sides=12):
    direction = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[axis.lower()]
    rotation = Vector((0, 0, 1)).rotation_difference(Vector(direction))
    origin = Vector(center)
    angles = [tau * i / sides for i in range(sides)]
    verts = [origin + rotation @ Vector((radius * cos(t), radius * sin(t), h))
             for h in (-height / 2, height / 2) for t in angles]
    faces = [tuple(reversed(range(sides))), tuple(range(sides, 2 * sides))]
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((i, j, j + sides, i + sides))
    _append(mat, verts, faces)


def link_batches():
    for mat, (vertices, faces) in _batches.items():
        name = "Tower_" + mat.name if mat else "COL_Tower_Garage"
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        if mat:
            mesh.materials.append(mat)
