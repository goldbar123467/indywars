"""Factory-only GLB exporter and optional studio preview for the festival vendors."""

import json
import runpy
import sys
from math import radians
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / ".cache/vendors"
Vendor = runpy.run_path(str(HERE / "kit.py"))["Vendor"]
build = runpy.run_path(str(HERE / "trucks.py"))["build"]


def render(name: str):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 6
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1100, 720
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("Backdrop")
    scene.world.color = (0.44, 0.48, 0.57)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.003))
    ground = bpy.data.materials.new("Ground")
    ground.diffuse_color = (0.28, 0.31, 0.34, 1)
    bpy.context.object.data.materials.append(ground)
    target = Vector((0, -0.4, 1.9))
    for pos, power in (((-3, -4, 9), 1000), ((5, 5, 6), 1100), ((6, -4, 4), 450)):
        bpy.ops.object.light_add(type="AREA", location=pos)
        lamp = bpy.context.object
        lamp.data.energy, lamp.data.size = power, 5
        lamp.rotation_euler = (target - lamp.location).to_track_quat("-Z", "Y").to_euler()
    bpy.ops.object.camera_add(
        location=(-2.55, -11.35, 2.49) if name == "meridian" else (5.2, -11.4, 4.25)
    )
    cam = bpy.context.object
    cam.data.lens = 53
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.filepath = str(OUT / (name + ".png"))
    bpy.ops.render.render(write_still=True)


def main():
    if not bpy.app.background or "--factory-startup" not in sys.argv:
        raise RuntimeError("Requires factory-startup background Blender")
    OUT.mkdir(exist_ok=True, parents=True)
    preview = "--preview" in sys.argv
    for key, (x, z, heading) in json.loads((HERE / "locations.json").read_text()).items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        van = Vendor(key)
        build(van, key)
        if preview:
            van.finish((0, 0, 0), 0, True)
            render(key)
            continue
        van.finish((x, -z, 0), radians(heading))
        path = OUT / f"{key}.glb"
        result = bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            export_yup=True,
            export_apply=True,
            export_vertex_color="ACTIVE",
            export_cameras=False,
            export_lights=False,
            export_extras=False,
            export_animations=False,
        )
        if "FINISHED" not in result or not path.is_file():
            raise RuntimeError(f"Export failed for {path}")


if __name__ == "__main__":
    main()
