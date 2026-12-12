"""Original, meter-scale park and meadow plants. Run via node tools/tuft/build.mjs."""

import json
import runpy
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / ".cache" / "tuft"
KINDS = {"park": ("lawn", "clover"), "verge": ("oat", "rough"), "meadow": ("susan", "violet")}
linear = runpy.run_path(str(HERE.parent / "lib" / "shapes.py"))["linear"]
Point = tuple[float, float, float]


class Patch:
    """One two-sided mesh. Store gradients at blade bases, shoulders and tips."""

    def __init__(self):
        self.points: list[Point] = []
        self.faces: list[tuple[int, ...]] = []
        self.colors: list[str] = []

    def tri(self, a, b, c, ca, cb=None, cc=None):
        start = len(self.points)
        self.points.extend((a, b, c))
        self.faces.append((start, start + 1, start + 2))
        self.colors.extend((ca, cb or ca, cc or ca))

    def quad(self, a, b, c, d, ca, cb=None, cc=None, cd=None):
        start = len(self.points)
        self.points.extend((a, b, c, d))
        self.faces.append((start, start + 1, start + 2, start + 3))
        self.colors.extend((ca, cb or ca, cc or ca, cd or ca))

    def make_mesh(self, name: str, material: bpy.types.Material) -> bpy.types.Mesh:
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.points, [], self.faces)
        if data.validate():
            raise ValueError(f"Invalid source geometry in {name}")
        data.materials.append(material)
        colors = data.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
        palette = {c: linear(c.lstrip("#")) for c in set(self.colors)}
        colors.data.foreach_set("color", [value for c in self.colors for value in palette[c]])
        data.update()
        return data


def foliage() -> bpy.types.Material:
    mat = bpy.data.materials.new("CC_Meadow")
    if mat.node_tree is None:
        mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (1, 1, 1, 1)
    shader.inputs["Roughness"].default_value = .93
    mat.use_backface_culling = False
    return mat


def patches():
    for module, kinds in KINDS.items():
        build = runpy.run_path(str(HERE / f"{module}.py"))["build"]
        for variant, kind in enumerate(kinds):
            for low in (False, True):
                patch = Patch()
                build(patch, variant, low)
                yield f"tuft_{kind}", low, patch


def export():
    if not bpy.app.background:
        raise RuntimeError("Use a fresh background Blender to export")
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    mat = foliage()
    keys = []
    for key, low, patch in patches():
        if not low:
            keys.append(key)
        name = key + ("_low" if low else "")
        obj = bpy.data.objects.new(name, patch.make_mesh(name, mat))
        bpy.context.scene.collection.objects.link(obj)
        obj.select_set(True)
        path = OUT / f"{name}.glb"
        result = bpy.ops.export_scene.gltf(
            filepath=str(path), export_format="GLB", use_selection=True,
            export_apply=True, export_yup=True, export_vertex_color="ACTIVE",
            export_lights=False, export_cameras=False, export_animations=False,
        )
        if "FINISHED" not in result or not path.is_file():
            raise RuntimeError(f"Could not export {path}")
        obj.select_set(False)
    (OUT / "keys.json").write_text(json.dumps(keys), encoding="utf-8")


if __name__ == "__main__":
    export()
