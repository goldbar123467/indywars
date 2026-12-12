"""Factory-startup entry point for node tools/loft/build.mjs."""
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
sys.dont_write_bytecode = True


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import architecture
    import gallery
    import kitchen
    import kit
    import lounge
    import plants
    import suite
    import terrace
    for part in [architecture, gallery, kitchen, lounge, plants, suite, terrace]:
        part.build()
    kit.finish()
    target = HERE.parents[1] / ".cache/loft/loft.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True, export_apply=True,
        export_vertex_color="ACTIVE", export_cameras=False, export_lights=False,
        export_extras=False, export_animations=False,
    )


if __name__ == "__main__":
    main()
