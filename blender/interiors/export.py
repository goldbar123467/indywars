"""Factory-startup entry point for the four static, doorway-relative shop interiors."""
from importlib import import_module, reload
import json
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / ".cache" / "interiors"
sys.path[:0] = [str(HERE), str(HERE.parent)]


def export(kind: str) -> dict:
    import room

    bpy.ops.wm.read_factory_settings(use_empty=True)
    reload(room)
    placement = import_module(kind).build()
    placement["obstacles"] = [[round(value, 4) for value in bounds]
                              for bounds in placement["obstacles"]]
    room.finish(kind)
    target = OUT / f"{kind}.glb"
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True,
        export_apply=True, export_cameras=False, export_lights=False,
        export_vertex_color="ACTIVE", export_animations=False, export_extras=False,
    )
    if "FINISHED" not in result or not target.is_file():
        raise RuntimeError(f"Export failed for {kind}")
    return {"kind": kind, **placement}


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    rooms = [export(kind) for kind in ("diner", "records", "apparel", "market")]
    (OUT / "rooms.json").write_text(json.dumps(rooms, allow_nan=False), encoding="utf-8")
