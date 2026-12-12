"""Arching ninebark shoots for understory and verge plantings, in meters."""

from math import cos, sin, tau
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "blender"))
from lib.shapes import Mesh

PALETTE = ("233f29", "315433", "477134", "688b30", "8fac42", "bac960")


def shrub(low: bool) -> Mesh:
    """Both LODs follow the same 14 arched canes and alternate leaf pairs."""
    mesh = Mesh()
    up = Vector((0, 0, 1))
    for i in range(14):
        rng = Random(620 + i)
        angle = i * 2.39996 + rng.uniform(-0.2, 0.2)
        radial = Vector((cos(angle), sin(angle), 0))
        side = up.cross(radial)
        reach = rng.uniform(0.57, 0.81) if i < 9 else rng.uniform(0.16, 0.48)
        top = 1.11 - 0.77 * reach + rng.uniform(-0.07, 0.12)

        def stem(t: float) -> Vector:
            return radial * reach * (0.1 + 0.9 * t**1.4) + up * top * sin(t * 1.86)

        if low:
            mesh.face([stem(0), stem(0.58) + side * 0.07, stem(0.87)], "493724")
        else:
            rings = []
            for t in (0, 0.43, 0.75, 1):
                r = 0.017 - 0.014 * t
                rings.append([tuple(stem(t) + Vector((cos(a), sin(a), 0)) * r)
                              for a in (0, tau / 3, 2 * tau / 3)])
            mesh.loft(rings, "664531", caps=False)
        for j in range(6):
            if low and j % 2 == 0:
                continue
            t = 0.28 + j * 0.137
            p = stem(t)
            for s in (-1, 1):
                direction = radial * (0.52 + 0.038 * j) + side * (0.86 * s)
                cross = up.cross(direction)
                length = (0.32 if low else 0.219) * rng.uniform(0.9, 1.14)
                mid = p + length * (direction * 0.48 + up * 0.47)
                end = p + length * (direction + up * rng.uniform(-0.17, 0.66))
                span = cross * length * (0.57 if low else 0.35)
                tone = min(4, int(0.8 + t * 1.91 + top + rng.random()))
                if low:
                    mesh.face([p, mid - span, end, mid + span], PALETTE[tone])
                else:
                    for sign in (-1, 1):
                        rim = mid + span * sign - up * 0.04
                        lobe = end.lerp(rim, 0.67) + span * (0.29 * sign)
                        mesh.face([p, rim, lobe, end, mid], PALETTE[tone + (sign == 1)])
            if not low and j == 5 and i % 3 == 1:
                for k in range(7):
                    a = k * tau / 7
                    bud = p + up * 0.08 + Vector((cos(a), sin(a), 0)) * 0.054
                    mesh.face([p, bud - side * 0.022, bud + side * 0.022], "ac3f38")
                    mesh.face([bud + up * 0.031, bud - side * 0.022, bud + side * 0.022], "f49072")
    return mesh


def export() -> None:
    for level in (0, 1):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        name = f"ninebark_LOD{level}"
        shrub(bool(level)).finish(name, vertex=True)
        path = ROOT / ".cache" / "botany" / f"{name}.glb"
        result = bpy.ops.export_scene.gltf(
            filepath=str(path), export_yup=True, export_apply=True, export_format="GLB",
            export_animations=False, export_vertex_color="ACTIVE", export_extras=False,
        )
        if "FINISHED" not in result:
            raise RuntimeError(f"Failed to export {path}")


if __name__ == "__main__":
    export()
