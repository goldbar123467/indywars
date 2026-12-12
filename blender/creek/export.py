"""Build the park trees in meters, with one vertex-painted mesh per detail level."""

import runpy
import sys
from collections.abc import Sequence
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
CACHE = HERE.parents[1] / ".cache/creek"
Point = Sequence[float] | Vector
Color = str | tuple[float, float, float]
Paint = Color | list[Color]


def linear(color: Color) -> tuple[float, ...]:
    rgb = bytes.fromhex(color.lstrip("#")) if isinstance(color, str) else color
    if len(rgb) != 3 or not all(0 <= c <= 255 for c in rgb):
        raise ValueError(f"Expected sRGB, received {color}")
    return tuple(c / 3294.6 if c <= 10 else ((c / 255 + .055) / 1.055) ** 2.4 for c in rgb)


def ramp(color: Paint, count: int) -> list[Color]:
    if isinstance(color, str) or isinstance(color[0], (int, float)):
        return [color] * count
    if len(color) != count:
        raise ValueError(f"Need {count} colors, received {color}")
    return list(color)


class Tree:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.rgba = []

    def _face(self, points: Sequence[Point], colors: Paint):
        start = len(self.vertices)
        self.vertices.extend(tuple(p) for p in points)
        self.faces.append(tuple(range(start, len(self.vertices))))
        for color in ramp(colors, len(points)):
            self.rgba.extend((*linear(color), 1.0))

    def tri(self, a: Point, b: Point, c: Point, color: Paint):
        self._face((a, b, c), color)

    def quad(self, a: Point, b: Point, c: Point, d: Point, color: Paint):
        self._face((a, b, c, d), color)

    def tube(self, points: Sequence[Point], radii: Sequence[float], color: Paint,
             sides: int = 6, phase: float = 0.0, caps: bool = False):
        """Transport the bark profile along the bough without twisting at bends."""
        path = [Vector(p) for p in points]
        if len(path) < 2 or len(radii) != len(path) or sides < 3 or min(radii) <= 0:
            raise ValueError(f"Invalid branch {path}, radii {radii}")
        paint = ramp(color, len(path))
        rings = []
        for i, (point, radius) in enumerate(zip(path, radii)):
            axis = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if not axis.length:
                raise ValueError(f"Empty branch segment near {point}")
            if i == 0:
                right = axis.orthogonal().normalized()
            else:
                right = previous.rotation_difference(axis) @ right
            up = axis.cross(right)
            previous = axis
            ring = []
            for j in range(sides):
                angle = phase + tau * j / sides
                p = point + radius * (cos(angle) * right + sin(angle) * up)
                # Seat flared roots at grade, including the base of leaning trunks.
                p.z = 0 if point.z == 0 else max(0, p.z)
                ring.append(p)
            rings.append(ring)

        if caps:
            self._face(rings[0][::-1], paint[0])
            self._face(rings[-1], paint[-1])
        for j in range(sides):
            value = .972 + .067 * cos(2.4 * j + phase) + .036 * sin(4.2 * j)
            stripe = [tuple(min(255, v * value) for v in
                            (bytes.fromhex(c.lstrip("#")) if isinstance(c, str) else c))
                      for c in paint]
            for i, (a, b) in enumerate(zip(rings, rings[1:])):
                self.quad(a[j-1], a[j], b[j], b[j-1], [stripe[i]] * 2 + [stripe[i+1]] * 2)

    def finish(self, name: str, scene: bpy.types.Scene):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        data.update()
        if not self.faces or data.validate():
            raise ValueError(f"Invalid mesh {name}")
        colors = data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        colors.data.foreach_set("color", self.rgba)
        material = bpy.data.materials.new("CC_Creek")
        if material.node_tree is None:
            material.use_nodes = True
        nodes = material.node_tree.nodes
        shader = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
        shader.inputs["Base Color"].default_value = (1, 1, 1, 1)
        shader.inputs["Roughness"].default_value = .87
        data.materials.append(material)
        obj = bpy.data.objects.new(name, data)
        scene.collection.objects.link(obj)
        return obj


def plant(key: str, low: bool, scene: bpy.types.Scene):
    tree = Tree()
    runpy.run_path(str(HERE / f"{key}.py"))["build"](tree, low)
    return tree.finish(f"Creek_{key}_LOD{int(low)}", scene)


def export(key: str, low: bool):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj = plant(key, low, bpy.context.scene)
    target = CACHE / f"{obj.name}.glb"
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True, export_apply=True,
        export_vertex_color="ACTIVE", export_animations=False, export_extras=False,
        export_cameras=False, export_lights=False,
    )
    if "FINISHED" not in result or not target.is_file():
        raise RuntimeError(f"Failed to export {target}")


if __name__ == "__main__":
    if not bpy.app.background:
        raise RuntimeError("Use the factory background build for export")
    CACHE.mkdir(parents=True, exist_ok=True)
    for species in sys.argv[sys.argv.index("--") + 1:]:
        for lod in (False, True):
            export(species, lod)
