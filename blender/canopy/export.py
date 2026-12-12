"""Build the street tree library from a clean Blender with node tools/canopy/build.mjs."""

import runpy
from collections.abc import Sequence
from math import cos, isfinite, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / ".cache" / "canopy"
# Species, artist script, seed. Use identical branch layouts for both levels.
TREES = (
    ("silver_maple", "maple", 173),
    ("honeylocust", "locust", 719),
    ("oak", "oak", 383),
)

Point = tuple[float, float, float] | Vector
RGB = tuple[float, float, float]


def linear(channel: float) -> float:
    if not isfinite(channel):
        raise ValueError("Non-finite color")
    c = max(0, min(channel / 255, 1))
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


class TreeMesh:
    """Single opaque, double-sided primitive. Author in meters with sRGB swatches."""

    def __init__(self):
        self.points = []
        self.faces = []
        self.colors = []
        self.tris = 0

    def face(self, points: Sequence[Point], color: RGB | Sequence[RGB]):
        start = len(self.points)
        if len(points) < 3:
            raise ValueError("Face needs at least three points")
        colors = [color] * len(points) if isinstance(color[0], (float, int)) else color
        for point, rgb in zip(points, colors, strict=True):
            x, y, z = point
            self.points.append((x, y, max(z, 0)))
            r, g, b = rgb
            self.colors.extend((linear(r), linear(g), linear(b), 1.0))
        self.faces.append(tuple(range(start, len(self.points))))
        self.tris += len(points) - 2

    def branch(self, points: Sequence[Point], radii: Sequence[float], color: RGB, sides: int = 5):
        """Transport the cross section along each fork without twisting its bark."""
        path = [Vector(p) for p in points]
        directions = [(b - a).normalized() for a, b in zip(path, path[1:])]
        axis = directions[0]
        right = axis.orthogonal().normalized()
        rings = []
        for j, (center, radius) in enumerate(zip(path, radii, strict=True)):
            tangent = (directions[max(j - 1, 0)] + directions[min(j, len(path) - 2)]).normalized()
            right = axis.rotation_difference(tangent) @ right
            axis = tangent
            up = axis.cross(right)
            ring = []
            for i in range(sides):
                angle = tau * i / sides
                flute = 1 + min(0.093, radius * 0.2) * sin(2.4 * i + 0.33 * j)
                point = center + (cos(angle) * right + sin(angle) * up) * radius * flute
                if center.z == 0:
                    point.z = 0
                ring.append(point)
            rings.append(ring)

        for j, (lower, upper) in enumerate(zip(rings, rings[1:])):
            for i in range(sides):
                # Split light and dark facets, fading to dark root collars.
                grain = 1 + 0.105 * sin(2.46 * i + 0.28 * j) + 0.042 * cos(j + 4.8 * i)
                face = [lower[i - 1], lower[i], upper[i], upper[i - 1]]
                colors = [
                    tuple(c * grain * (0.72 + 0.28 * min(1, max(0, p.z))) for c in color)
                    for p in face
                ]
                self.face(face, colors)

    def finish(self, name: str) -> bpy.types.Object:
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.points, [], self.faces)
        if data.validate():
            raise ValueError(f"Invalid topology in {name}")
        data.update()
        colors = data.color_attributes.new(name="Canopy", type="FLOAT_COLOR", domain="POINT")
        colors.data.foreach_set("color", self.colors)
        material = bpy.data.materials.new("CC_Canopy")
        material.use_backface_culling = False
        nodes = material.node_tree.nodes
        shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
        shader.inputs["Roughness"].default_value = 0.89
        attribute = nodes.new("ShaderNodeVertexColor")
        attribute.layer_name = colors.name
        material.node_tree.links.new(attribute.outputs["Color"], shader.inputs["Base Color"])
        data.materials.append(material)
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def build(script: str, seed: int, low: bool) -> TreeMesh:
    mesh = TreeMesh()
    runpy.run_path(str(HERE / f"{script}.py"))["build"](mesh, seed, low)
    return mesh


def export():
    if not bpy.app.background:
        raise RuntimeError("Run with background Blender only")
    OUT.mkdir(parents=True, exist_ok=True)
    for key, script, seed in TREES:
        for low in (False, True):
            bpy.ops.wm.read_factory_settings(use_empty=True)
            name = f"{key}_LOD{int(low)}"
            tree = build(script, seed, low)
            tree.finish(name)
            target = OUT / f"{name}.glb"
            result = bpy.ops.export_scene.gltf(
                filepath=str(target), export_format="GLB", export_yup=True, export_apply=True,
                export_vertex_color="ACTIVE", export_cameras=False, export_lights=False,
                export_extras=False, export_animations=False,
            )
            if "FINISHED" not in result or not target.is_file():
                raise RuntimeError(f"Failed to export {target}")
            print(name, tree.tris, "triangles")
    (OUT / "species.txt").write_text("\n".join(key for key, _, _ in TREES), encoding="utf-8")


if __name__ == "__main__":
    export()
