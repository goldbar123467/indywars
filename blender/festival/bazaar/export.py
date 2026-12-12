"""Factory-startup exporter for the three independently streamed market tiles."""

import json
from pathlib import Path
from runpy import run_path

import bpy

if __name__ == "__main__":
    if not bpy.app.background:
        raise RuntimeError("Use node tools/festival/bazaar/build.mjs outside the live session")
    market = run_path(str(Path(__file__).with_name("market.py")))
    out = market["ROOT"] / ".cache/bazaar"
    out.mkdir(exist_ok=True, parents=True)
    for key in market["SITES"]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        art, bulbs, proxies = market["build"](key)
        art.finish(f"Bazaar_{key}", vertex=True)
        lights = bulbs.finish(f"Fixtures_bazaar_{key}", vertex=True)
        lights.data.materials[0].name = f"EMIS_bazaar_{key}"
        proxies.finish(f"COL_bazaar_{key}")
        target = out / f"{key}.glb"
        result = bpy.ops.export_scene.gltf(
            filepath=str(target),
            export_format="GLB",
            export_yup=True,
            export_apply=True,
            export_vertex_color="ACTIVE",
            export_cameras=False,
            export_lights=False,
            export_extras=False,
            export_animations=False,
        )
        if "FINISHED" not in result or not target.is_file():
            raise RuntimeError(f"Failed to export {target}")
    (out / "sites.json").write_text(json.dumps(market["SITES"]), encoding="utf-8")
