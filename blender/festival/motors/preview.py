"""Optional studio proofs. Run via blender -b --factory-startup --python ..."""

import runpy
from pathlib import Path

import bpy
from mathutils import Vector


def proof(key, title, view, pivot, span):
    model = runpy.run_path(str(Path(__file__).with_name("motors.py")))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for obj in model["build"](scene, key):
        obj.location = (0, 0, 0)
        obj.rotation_euler.z = 0
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 6
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1200, 800
    scene.render.resolution_percentage = 100
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (.35, .398, .51)
    floor = model["Batch"]()
    floor.box(0, 0, -.414, 120, 120, .194, "49556a")
    floor.object(scene, "Slate", .89, .0)
    cam = bpy.data.cameras.new("Proof")
    cam.type = "ORTHO"
    cam.ortho_scale = span
    scene.camera = bpy.data.objects.new("Proof", cam)
    scene.collection.objects.link(scene.camera)
    scene.camera.location = Vector(pivot)+Vector(view)
    scene.camera.rotation_euler = (-Vector(view)).to_track_quat("-Z", "Y").to_euler()
    for location, watts, size, color in [
        ((-3, 4, 6), 1100, 4, (1., .91, .8)),
        ((4, 0, 4), 650, 3, (.7, .85, 1.)),
        ((1, -6, 5), 1300, 3, (1., .84, .64)),
    ]:
        light = bpy.data.lights.new("Softbox", "AREA")
        light.energy, light.size, light.color = watts, size, color
        obj = bpy.data.objects.new("Softbox", light)
        scene.collection.objects.link(obj)
        obj.location = location
        obj.rotation_euler = (-Vector(location)).to_track_quat("-Z", "Y").to_euler()
    model["OUT"].mkdir(exist_ok=True, parents=True)
    scene.render.filepath = str(model["OUT"] / (title + ".png"))
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    if not bpy.app.background:
        raise RuntimeError("Only render proofs from a factory background session")
    proof("oval", "paddock", (-4, 10, 4), (0, -.11, 1.47), 11.78)
    proof("kit", "coupe", (6, 5, 2.14), (0, 0, .706), 4.741)
    proof("oval", "racer", (6, 4, 2.72), (1.967, 0, .703), 5.021)
