"""Sign shop steelwork. All dimensions in meters. Blender X right, -Y to street."""

from math import atan2, cos, hypot, sin
from pathlib import Path
import sys

import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "blender"))
from lib.shapes import Mesh


def blade() -> None:
    """Two wrought-iron wall arms, 880 mm in from the ends of the enamel blade."""
    mesh = Mesh()
    for height in (0.88, 3.52):
        mesh.box(0, -0.115, height, 0.43, 0.45, 0.74, "Graphite", 0.04)
        mesh.box(0, -0.36, height, 0.33, 0.08, 0.57, "Metal", 0.018)
        for x in (-0.11, 0.11):
            for dz in (-0.21, 0.21):
                mesh.box(x, -0.40, height + dz, 0.06, 0.04, 0.06, "Brass")
        mesh.box(0, -1.26, height, 0.115, 1.83, 0.13, "Graphite")
        mesh.box(0, -1.26, height + 0.04, 0.119, 1.83, 0.024, "Brass")
        for y in (-0.58, -0.86, -1.94):
            mesh.box(0, y, height, 0.145, 0.074, 0.158, "Brass", 0.012)
    mesh.box(0, -2.04, 2.2, 0.13, 0.145, 3.35, "Metal")
    mesh.finish("BladeArms", vertex=True)


def beam(mesh: Mesh, a: tuple[float, float], b: tuple[float, float], z: float) -> None:
    x, y = a
    u, v = b
    mesh.box((x + u) / 2, (y + v) / 2, z, hypot(x - u, y - v), 0.13, 0.15,
             "Metal", angle=atan2(v - y, u - x))


def cantilever(mesh: Mesh) -> None:
    """Triangulated wall mount for a display turned 0.52 radians off the masonry."""
    angle = 0.52
    for z in (0.67, 4.93):
        last = (0.16, 0.36)
        for x in (0.4, 3.3, 6.4, 9.4):
            y = (0.91 + sin(angle) * x) / cos(angle)
            mesh.box(x, y - 0.13, z, 0.52, 0.51, 0.64, "Graphite", 0.03, angle)
            mesh.box(x, y - 0.39, z, 0.35, 0.075, 0.46, "Brass", 0.01, angle)
            beam(mesh, (x, 0.33), (x, y - 0.31), z)
            beam(mesh, last, (x, y - 0.31), z)
            last = (x, 0.33)


def roof(mesh: Mesh) -> None:
    for x in (0.95, 5, 9.05):
        mesh.box(x, 1.25, 0.11, 0.65, 2.65, 0.22, "Metal", 0.045)
        mesh.box(x, 0.39, 2.89, 0.22, 0.20, 5.48, "Graphite")
        # Sloped rear strut joins the shoe to the top of the panel.
        mesh.loft([[(x + a, y + b, z) for a, b in
                    ((-0.09, -0.11), (0.09, -0.11), (0.09, 0.11), (-0.09, 0.11))]
                   for y, z in ((2.34, 0.16), (0.37, 5.4))], "Metal")


def display(rooftop: bool) -> None:
    mesh = Mesh()
    (roof if rooftop else cantilever)(mesh)
    # 10 x 5 m printable area, with a rolled lip and riveted, vented rear cabinet.
    mesh.box(5, 0.19, 2.8, 10.34, 0.40, 5.34, "Graphite", 0.06)
    for x in (-0.085, 10.085):
        mesh.box(x, -0.028, 2.8, 0.14, 0.08, 5.26, "Rubber", 0.016)
        mesh.box(x, -0.073, 2.8, 0.037, 0.025, 5.23, "Brass")
    for z in (0.21, 5.39):
        mesh.box(5, -0.045, z, 10.21, 0.084, 0.15, "Rubber")
        mesh.box(5, -0.092, z, 10.21, 0.015, 0.038, "Brass")
    for i in range(6):
        x = i * 1.87 + 0.32
        mesh.box(x, 0.4, 2.8, 0.12, 0.16, 5.12, "Metal")
        for z in (0.56, 5.05):
            mesh.box(x, 0.488, z, 0.075, 0.04, 0.075, "Chrome")
    for i in range(5):
        x = i * 1.87 + 1.255
        for z in (1.0, 1.14, 1.28):
            mesh.box(x, 0.41, z, 1.07, 0.063, 0.058, "Rubber")
    mesh.finish("RoofRack" if rooftop else "CourtRack", vertex=True)


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    blade()
    display(False)
    display(True)
    target = ROOT / ".cache/advertising/hardware.glb"
    target.parent.mkdir(exist_ok=True, parents=True)
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True,
        export_apply=True, export_vertex_color="ACTIVE", export_animations=False,
    )
    if "FINISHED" not in result:
        raise RuntimeError(f"Export failed: {target}")
