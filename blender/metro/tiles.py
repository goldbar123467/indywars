"""Build the uncompressed metro tiles from projected outlines in factory Blender.

blender -b --factory-startup --python-exit-code 1 --python blender/metro/tiles.py \
    -- INPUT_DIR OUTPUT_DIR

World rings use [east, south] in meters. Authoring uses Blender's [east, north,
up] frame. The glTF exporter takes care of the final swap to Y up.
"""

import argparse
import json
import os
import sys
from collections import defaultdict
from functools import cache
from math import cos, floor, hypot, isfinite, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.shapes import linear, material

CHUNK_M = 400
BASE_Y = -0.28
PARK_Y = -0.19
SIDING = ("cbb598", "d9d3c3", "b4b49f", "88a1a2", "aebeae", "ad7963", "d6bb87", "96a9b6")
BRICK = ("a05841", "874936", "b97456", "9b6051", "b6937d", "d5c3a4")
STONE = ("b8b8b0", "dad1bc", "aba69c", "b4ad9d", "acb6b7", "d6c2a0")
GLASS = ("638294", "54778b", "7698a4", "496781")
SHINGLES = ("53535a", "685952", "605e60", "414a54", "746155", "565c64")
FLAT_ROOFS = ("9d9e9a", "878989", "aaa9a2", "b9b7b0")
GRASS = {
    "park": "8fac62", "wood": "557847", "grass": "93b564",
    "golf_course": "7fae57", "cemetery": "74935c", "pitch": "79a75b",
}
HOUSES = {"house", "detached", "semidetached_house", "terrace", "bungalow", "residential"}
SHEDS = {"garage", "garages", "shed", "hut", "barn", "outbuilding", "carport"}
UNKNOWN = {"", "yes", "unknown", "building"}
Point = tuple[float, float]
Ring = list[Point]


def cross(a: Point, b: Point, c: Point) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def footprint(points: list, hole=False) -> tuple[Ring, float]:
    """Keep the solid on the left of each directed Blender XY edge."""
    ring = [(x, -z) for x, z in points]
    if len(ring) < 3 or ring[0] == ring[-1]:
        raise ValueError("Expected an open list of at least three vertices")
    area = sum(a * d - b * c for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1])) * 0.5
    if not isfinite(area) or area == 0:
        raise ValueError("Invalid or zero-area ring")
    if (area < 0) != hole:
        ring.reverse()
    return ring, abs(area)


def center(ring: Ring) -> Point:
    return sum(x for x, _ in ring) / len(ring), sum(y for _, y in ring) / len(ring)


def chunk(point: Point) -> tuple[int, int]:
    return floor(point[0] / CHUNK_M), floor(-point[1] / CHUNK_M)


@cache
def tint(code: str, shade=False) -> tuple:
    r, g, b, a = linear(code)
    return (r * 0.58, g * 0.60, b * 0.63, a) if shade else (r, g, b, a)


class Surface:
    """Indexed geometry with one opaque color per point, or positions only for physics."""

    def __init__(self):
        self.vertices = []
        self.faces = []
        self.colors = []

    def level(self, ring: Ring, h: float, color: str | None, shade=False) -> int:
        index = len(self.vertices)
        self.vertices.extend((x, y, h) for x, y in ring)
        if color:
            self.colors.extend(tint(color, shade) * len(ring))
        return index

    def walls(self, ring: Ring, h: float, color: str | None):
        lo = self.level(ring, BASE_Y, color, True)
        hi = self.level(ring, h, color)
        prev = len(ring) - 1
        for i in range(len(ring)):
            self.faces.append((lo + prev, lo + i, hi + i, hi + prev))
            prev = i

    def link(self, name: str, paint=None):
        if not self.faces:
            return
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        if paint is not None:
            data.materials.append(paint)
            layer = data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
            layer.data.foreach_set("color", self.colors)
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        if paint is None:
            obj.hide_render = True
            obj.display_type = "WIRE"


def roof(mesh: Surface, ring: Ring, h: float, color: str, pitched: bool, mid: Point):
    """Hip roof on rectangles, shallow pyramid on star-shaped houses, flat elsewhere."""
    n = len(ring)
    base = mesh.level(ring, h, color)
    if pitched and n == 4 and all(cross(ring[i-2], ring[i-1], ring[i]) > 0 for i in range(n)):
        lengths = [hypot(x - u, y - v) for (x, y), (u, v) in zip(ring, ring[1:] + ring[:1])]
        start = int(lengths[0] + lengths[2] > lengths[1] + lengths[3])
        a, b, c, d = [base + (start + i) % n for i in range(n)]
        width = (lengths[start] + lengths[start + 2]) * 0.5
        rise = min(2.6, round(width * 0.2, 1))
        if rise >= 0.4:
            ends = [center([ring[i], ring[(i + 1) % n]]) for i in (start, start + 2)]
            ridge = [(x * 0.65 + mid[0] * 0.35, y * 0.65 + mid[1] * 0.35) for x, y in ends]
            p = mesh.level(ridge, h + rise, color)
            q = p + 1
            mesh.faces.extend(((a, b, p), (b, c, q, p), (c, d, q), (d, a, p, q)))
            return
    elif pitched and all(cross(ring[i-1], ring[i], mid) > 0.1 for i in range(n)):
        peak = mesh.level([mid], h + 1.55, color)
        mesh.faces.extend((base + (i-1) % n, base + i, peak) for i in range(n))
        return
    mesh.faces.append(tuple(range(base, base + n)))


def panels(mesh: Surface, ring: Ring, h: float, house: bool, bearing: int | None):
    """Sparse glazing offset 9 cm outside the wall, clear of the compression grid."""
    def panel(start, end, low, high, code):
        edge = [(x + u * t + v * 0.09, y + v * t - u * 0.09) for t in (start, end)]
        i = mesh.level(edge, low, code, True)
        mesh.level(edge, high, code)
        mesh.faces.append((i, i + 1, i + 3, i + 2))

    edges = []
    east, south = cos(radians(bearing or 0)), sin(radians(bearing or 0))
    for (x, y), (a, b) in zip(ring, ring[1:] + ring[:1]):
        length = hypot(a - x, b - y)
        if length < (4.8 if house else 8.0):
            continue
        # On the CCW Blender ring the outward normal is (dy, -dx).
        # Flip north to south before ranking its alignment with the street.
        score = length
        if bearing is not None:
            dot = ((b - y) * east + (a - x) * south) / length
            score = dot + min(length, 30) * 0.008
        edges.append((score, length, (x, y), (a, b)))
    for _, length, (x, y), (a, b) in sorted(edges, reverse=True)[:1 if house else 2]:
        u, v = (a - x) / length, (b - y) / length
        if house:
            panel(0.85, 1.95, -0.06, 2.18, "5e473a")
            panel(length * 0.62, min(length - 0.55, length * 0.62 + 2.3), 0.78, 2.18, "405766")
        else:
            panel(0.78, length - 0.78, 0.6, min(3.45, h - 0.6), "3f5769")


def building(mesh: Surface, proxy: Surface, ring: Ring, area: float, mid: Point,
             h: float, kind: str, detail: int, bearing: int | None):
    if not isfinite(h) or h <= 0:
        raise ValueError("Expected positive eave height")
    key = (round(mid[0] * 10) * 73856093 ^ round(mid[1] * 10) * 19349663) & 0xffffffff
    shed = kind in SHEDS or (kind in UNKNOWN and area < 55)
    house = (kind in HOUSES or kind in UNKNOWN) and not shed and area < 365 and h < 9.5
    pitched = (shed or house) and area < 365 and h < 9.5
    if pitched:
        palette = SIDING
    elif h >= 26:
        palette = GLASS
    elif kind in {"school", "apartments", "church", "commercial", "retail"} or key % 3 == 0:
        palette = BRICK
    else:
        palette = STONE
    roof_colors = SHINGLES if pitched else FLAT_ROOFS
    mesh.walls(ring, h, palette[key % len(palette)])
    roof(mesh, ring, h, roof_colors[(key >> 8) % len(roof_colors)], pitched, mid)
    if detail and h >= 2.7 and ((house and detail >= 2) or (not pitched and area >= 275)):
        panels(mesh, ring, h, house, bearing)
    # Separate open perimeter, clipped above player height. No roof, glazing or ground.
    proxy.walls(ring, min(h, 4.0), None)


def park(mesh: Surface, ring: Ring, holes: list, kind: str):
    loops = [ring] + [footprint(hole, hole=True)[0] for hole in holes]
    points = [p for loop in loops for p in loop]
    offset = mesh.level(points, PARK_Y, GRASS[kind])
    # Keep the scan-fill calculation close to zero for thin strips of park
    # between water masks and the clipping grid, even at the county edges.
    ox, oy = ring[0]
    tris = tessellate_polygon([
        [Vector((x - ox, y - oy, 0.0)) for x, y in loop] for loop in loops
    ])
    if not tris:
        raise ValueError("Unable to tessellate park")
    for i, j, k in tris:
        area = cross(points[i], points[j], points[k])
        if area < 0:
            j, k = k, j
        if area:
            mesh.faces.append((offset + i, offset + j, offset + k))


def build(source: Path, target: Path, paint, detail: int):
    tile = json.loads(source.read_text(encoding="utf-8"))
    visible = defaultdict(Surface)
    collision = defaultdict(Surface)
    for points, h, kind, bearing in tile["buildings"]:
        ring, area = footprint(points)
        mid = center(ring)
        cell = chunk(mid)
        building(visible[cell], collision[cell], ring, area, mid, h, kind, detail, bearing)
    for points, holes, kind in tile["parks"]:
        ring, _ = footprint(points)
        park(visible[chunk(center(ring))], ring, holes, kind)
    for (x, z), surface in sorted(visible.items()):
        surface.link(f"Metro_{x}_{z}", paint)
    for (x, z), walls in sorted(collision.items()):
        walls.link(f"COL_metro_{x}_{z}")
    # With no NORMAL attribute glTF clients derive face normals. Corners can share
    # a position without rounding masonry edges, even on pitched roofs.
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True, export_apply=False,
        export_normals=False, export_texcoords=False, export_vertex_color="MATERIAL",
        export_animations=False, export_cameras=False, export_lights=False,
    )
    if "FINISHED" not in result or not target.is_file():
        raise RuntimeError(f"Export failed: {target}")
    bpy.data.batch_remove(ids=tuple(bpy.data.objects) + tuple(bpy.data.meshes))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_dir", type=Path)
    parser.add_argument("output_dir", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    sources = sorted(args.input_dir.glob("*.json"))
    if not sources:
        raise FileNotFoundError(f"No metro tile sources in {args.input_dir}")
    args.output_dir.mkdir(parents=True, exist_ok=True)
    detail = int(os.environ.get("METRO_DETAIL", "2"))
    if detail not in (0, 1, 2):
        raise ValueError("METRO_DETAIL must be 0 (shells), 1 (+shopfronts) or 2 (+houses)")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    paint = material("Metro", vertex=True)
    paint.use_backface_culling = True
    nodes = paint.node_tree.nodes
    shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Color"
    paint.node_tree.links.new(attr.outputs["Color"], shader.inputs["Base Color"])
    for i, source in enumerate(sources, 1):
        print(f"Metro [{i}/{len(sources)}] {source.stem}", flush=True)
        build(source, args.output_dir / source.with_suffix(".glb").name, paint, detail)
        print(f"METRO_DONE {source.stem}", flush=True)


if __name__ == "__main__":
    main()
