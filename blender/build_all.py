"""Factory build. Run through npm run assets or pass -- --only cone."""
import argparse
import runpy
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / ".cache"
sys.path.insert(0, str(ROOT))
ASSETS = {p.stem: p for p in sorted((ROOT / "assets").glob("*/*.py"))}


def thumbnail(name: str):
    scene = bpy.context.scene
    scene.render.resolution_x = scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(ROOT / "previews" / (name + ".png"))
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (0.42, 0.46, 0.54)
    focus = Vector((0, 0, {"cone": 0.37, "barrel": 0.54, "coupe": 0.7}[name]))
    bpy.ops.object.camera_add(location=(4, -7, 4))
    cam = bpy.context.object
    cam.rotation_euler = (focus - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = {"cone": 1.05, "barrel": 1.65, "coupe": 5.4}[name]
    scene.camera = cam
    for x, y, power in [(3, -4, 700), (-3, 3, 500)]:
        bpy.ops.object.light_add(type="AREA", location=(x, y, 5))
        light = bpy.context.object
        light.rotation_euler = (focus - light.location).to_track_quat("-Z", "Y").to_euler()
        light.data.energy, light.data.size = power, 4
    bpy.ops.render.render(write_still=True)


def build(name: str, previews: bool):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    runpy.run_path(str(ASSETS[name]))["build"]()
    target = OUT / (name + ".glb")
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True,
        export_cameras=False, export_lights=False, export_apply=True,
        export_vertex_color="ACTIVE", export_extras=False, export_animations=False,
    )
    if "FINISHED" not in result or not target.is_file():
        raise RuntimeError(f"Failed to export {name}")
    if previews and name != "downtown":
        thumbnail(name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", choices=ASSETS)
    parser.add_argument("--previews", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    OUT.mkdir(exist_ok=True)
    for asset in [args.only] if args.only else ASSETS:
        build(asset, args.previews)
