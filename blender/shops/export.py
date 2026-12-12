"""Headless factory Blender export of city-scale shop tiles."""
from collections import defaultdict
import json
from math import floor
from pathlib import Path
import sys

import bpy

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT.parent / ".cache/shops"
sys.path.insert(0, str(ROOT))
from lib.shapes import Mesh
from shops import apparel, diner, market, records
from shops.front import Front, base

DESIGN = {"apparel": apparel, "diner": diner, "market": market, "records": records}


def write_pack(key: str, locations: list[dict], wall_yaw: dict) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    layers = defaultdict(Mesh)
    for shop in locations:
        width = shop["width"]
        if not 6.2 <= width <= 16:
            raise ValueError(f"Invalid width at {shop['id']}")
        cell = f"{floor(shop['x']/200)}_{floor(shop['z']/200)}"
        front = Front(layers["Streetscape_"+cell], layers["Neon_"+cell], shop,
                      wall_yaw.get(shop["id"], shop["yaw"]))
        module = DESIGN[shop["kind"]]
        base(front, width, module.PALETTE)
        module.decorate(front, width)
    for name, layer in layers.items():
        obj = layer.finish("EMIS_ShopSigns" if name.startswith("Neon_") else "Shopfront", True)
        obj.name = obj.data.name = name
    path = CACHE / (key + ".glb")
    result = bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True,
                                       export_cameras=False, export_lights=False, export_apply=True,
                                       export_vertex_color="ACTIVE", export_animations=False,
                                       export_extras=False)
    if "FINISHED" not in result or not path.is_file():
        raise RuntimeError(f"Could not export {key}")


def main() -> None:
    data = json.loads((CACHE / "locations.json").read_text(encoding="utf8"))
    packs = defaultdict(list)
    for shop in data["shops"]:
        x, z = shop["x"], shop["z"]
        key = "meridian" if abs(x) < 20 and 75 <= z <= 141 else f"retail_{floor(x/600)}_{floor(z/600)}"
        packs[key].append(shop)
    for key, locations in packs.items():
        write_pack(key, locations, data["wallYaw"])
    (CACHE / "keys.json").write_text(json.dumps(list(packs)), encoding="utf8")


if __name__ == "__main__":
    main()
