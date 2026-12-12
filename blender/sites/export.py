"""Build landmark batches in game coordinates from factory startup."""

import json
import runpy
import sys
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / ".cache/sites"
sys.path.insert(0, str(HERE.parent))
from lib.shapes import Mesh

Point = tuple[float, float, float]
Plan = tuple[float, float]


def xyz(point: Point) -> Point:
    """Three (east, up, south) to Blender (east, north, up)."""
    x, y, z = point
    return x, -z, y


class Site:
    def __init__(self):
        self.art, self.collision = Mesh(), Mesh()

    def proxy(self, center: Point, size: Point, yaw: float = 0):
        w, h, d = size
        self.collision.box(*xyz(center), w, d, h, "Rubber", angle=-yaw)

    def box(self, center: Point, size: Point, color: str, yaw: float = 0, solid: bool = False):
        """Positive yaw turns local +X toward world +Z."""
        w, h, d = size
        self.art.box(*xyz(center), w, d, h, color.lstrip("#"), angle=-yaw)
        if solid:
            self.proxy(center, size, yaw)

    def face(self, points: list[Point], color: str):
        # Reverse winding too for thin sheets. The runtime rebuilds single-sided materials.
        verts = [xyz(p) for p in points]
        self.art.face(verts, color.lstrip("#"))
        self.art.face(verts[::-1], color.lstrip("#"))

    def prism(self, points: list[Plan], bottom: float, top: float, color: str, solid: bool = False):
        outline = [(x, -z) for x, z in points]
        if outline[0] == outline[-1]:
            outline.pop()
        if sum(outline[i-1][0] * y - x * outline[i-1][1]
               for i, (x, y) in enumerate(outline)) < 0:
            outline.reverse()
        rings = [[(x, y, h) for x, y in outline] for h in (bottom, top)]
        self.art.loft(rings, color.lstrip("#"))
        if solid:
            self.collision.loft(rings, "Rubber")

    def cylinder(self, center: Point, radius: float, height: float, color: str,
                 sides: int = 16, top: float | None = None, solid: bool = False):
        x, y, z = xyz(center)
        # A small flat tip keeps cones free of zero-area triangles.
        profile = [(z - height / 2, max(.005, radius)),
                   (z + height / 2, radius if top is None else max(.005, top))]
        self.art.lathe(x, y, profile, color.lstrip("#"), sides)
        if solid:
            self.collision.lathe(x, y, profile, "Rubber", min(sides, 12))

    def beam(self, start: Point, end: Point, radius: float, color: str, sides: int = 8):
        # Construct perpendicular offsets about a local origin for millimeter details.
        a, b = xyz(start), xyz(end)
        axis = Vector(tuple(v - u for u, v in zip(a, b)))
        if axis.length < .001:
            raise ValueError(f"Degenerate beam at {start}")
        axis.normalize()
        right = axis.orthogonal().normalized()
        up = axis.cross(right)
        offsets = [radius * (right * cos(i*tau/sides) + up * sin(i*tau/sides))
                   for i in range(sides)]
        rings = [[(x+dx, y+dy, z+dz) for dx, dy, dz in offsets] for x, y, z in (a, b)]
        self.art.loft(rings, color.lstrip("#"))


def export(name: str):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    site = Site()
    runpy.run_path(str(HERE / f"{name}.py"))["build"](site)
    if not site.art.faces or not site.collision.faces:
        raise ValueError(f"Missing art or collision for {name}")
    site.art.finish(f"Site_{name}", vertex=True)
    site.collision.finish(f"COL_site_{name}")
    target = OUT / f"{name}.glb"
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True, export_apply=True,
        export_vertex_color="ACTIVE", export_cameras=False, export_lights=False,
        export_extras=False, export_animations=False,
    )
    if "FINISHED" not in result or not target.is_file():
        raise RuntimeError(f"Failed to export {target}")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    catalog = json.loads((ROOT / "data/osm/sites/landmarks.json").read_text(encoding="utf-8"))
    for name in catalog["sites"]:
        export(name)
