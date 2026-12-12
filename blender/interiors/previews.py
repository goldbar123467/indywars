"""Render doorway views of the four room designs without starting the game."""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from export import OUT, export


def render(kind: str):
    # Export before adding any preview-only nodes, camera or light sources.
    export(kind)
    scene = bpy.context.scene
    for obj in scene.objects:
        if not obj.data.color_attributes:
            continue
        nodes = obj.active_material.node_tree
        color = nodes.nodes.new("ShaderNodeVertexColor")
        color.layer_name = "Color"
        shader = nodes.nodes.get("Principled BSDF")
        nodes.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    bpy.ops.object.camera_add(location=(0, .28, 1.75))
    cam = bpy.context.object
    cam.rotation_euler = Vector((0, 1, -.032)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 16
    scene.camera = cam
    for x in (-2.7, 2.7):
        for y in (2.85, 7.35):
            bpy.ops.object.light_add(type="AREA", location=(x, y, 3.77))
            lamp = bpy.context.object.data
            lamp.shape = "DISK"
            lamp.size = 3.3
            lamp.energy = 360
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 4
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1024
    scene.render.resolution_y = 576
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(OUT / (kind + ".png"))
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    kinds = ("diner", "records", "apparel", "market")
    selected = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else kinds
    for name in selected:
        if name not in kinds:
            raise ValueError(f"Unknown room {name!r}")
        render(name)
