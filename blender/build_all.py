"""Headless GLB export from factory startup. See node tools/blender.mjs --help."""
import argparse
import runpy
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / ".cache"
sys.path.insert(0, str(ROOT))
ASSETS = {p.stem: p for p in sorted((ROOT / "assets").glob("*/*.py"))
          if not p.name.startswith("_")}


def studio():
    """Neutral EEVEE rig. Only added to the scene after exporting."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (.38, .43, .52)
    if hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 8
    bpy.ops.object.camera_add()
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    scene.camera = cam
    for x, y, power in [(3, 4, 2.7), (-3, -3, 1.6)]:
        bpy.ops.object.light_add(type="SUN", location=(x, y, 5))
        light = bpy.context.object
        light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()
        light.data.energy = power
        light.data.angle = .24
    for obj in scene.objects:
        if obj.type != "MESH" or not obj.data.color_attributes:
            continue
        for mat in obj.data.materials:
            if mat.name == "CC_Paint":
                continue
            shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            vertex = mat.node_tree.nodes.new("ShaderNodeVertexColor")
            vertex.layer_name = "Color"
            mat.node_tree.links.new(vertex.outputs["Color"], shader.inputs["Base Color"])
    return cam


def thumbnail(cam, name, targets, actor=False):
    scene = bpy.context.scene
    direction = Vector((.45, 1, .21) if actor else (1, 1.3, .78))
    rotation = (-direction).to_track_quat("-Z", "Y")
    corners = [rotation.inverted() @ (obj.matrix_world @ Vector(p))
               for obj in targets for p in obj.bound_box]
    low = Vector([min(axis) for axis in zip(*corners)])
    high = Vector([max(axis) for axis in zip(*corners)])
    focus = rotation @ ((low + high) * .5)
    cam.location = focus + direction.normalized()*24
    cam.rotation_euler = rotation.to_euler()
    cam.data.ortho_scale = 1.15 * max((high-low).xy)
    scene.render.filepath = str(ROOT / "previews" / (name + ".png"))
    bpy.ops.render.render(write_still=True)


def render(name, actor):
    cam = studio()
    bpy.context.view_layer.update()
    targets = [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.hide_render]
    if name != "streets":
        thumbnail(cam, name, targets, actor)
        return
    for target in targets:
        target.hide_render = True
    for target in targets:
        target.hide_render = False
        thumbnail(cam, target.name, [target])
        target.hide_render = True


def build(name: str, previews: bool, lod: int):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    actor = ASSETS[name].parent.name == "characters"
    builder = runpy.run_path(str(ASSETS[name]))["build"]
    builder(lod=lod) if lod else builder()
    suffix = f"_lod{lod}" if lod else ""
    target = OUT / (name + suffix + ".glb")
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True,
        export_cameras=False, export_lights=False, export_apply=not actor,
        export_vertex_color="ACTIVE", export_extras=False, export_animations=actor,
        export_animation_mode="ACTIONS", export_force_sampling=True,
    )
    if "FINISHED" not in result or not target.is_file():
        raise RuntimeError(f"Failed to export {target}")
    if previews and not lod and ASSETS[name].parent.name != "city":
        render(name, actor)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=ASSETS)
    parser.add_argument("--cast-only", action="store_true")
    parser.add_argument("--city-only", action="store_true")
    parser.add_argument("--previews", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    OUT.mkdir(exist_ok=True)
    for asset in [args.only] if args.only else ASSETS:
        category = ASSETS[asset].parent.name
        if (args.cast_only and category == "city") or (args.city_only and category != "city"):
            continue
        road = category == "vehicles" and asset != "helicopter"
        levels = range(3) if road else (0, 2) if category == "characters" else (0,)
        for level in levels:
            build(asset, args.previews, level)
    if not args.only and not args.cast_only and (ROOT / "assets/city/lib/tiles.py").exists():
        from assets.city.lib.tiles import build_tiles
        build_tiles()
