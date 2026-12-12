"""Original street sets. Author facing -Y, then bake east/north/up before glTF export.

Run through node tools/festival/buskers/build.mjs. Live previews call make_set()
only, never the factory export path.
"""

from contextlib import contextmanager
from math import cos, sin, tau
from pathlib import Path
from runpy import run_path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / ".cache/buskers"
shapes = run_path(str(ROOT / "blender/lib/shapes.py"))
players = run_path(str(HERE / "players.py"))
instruments = run_path(str(HERE / "instruments.py"))
venue = run_path(str(HERE / "venue.py"))

# Three X/Z, rotation in Blender, deck height above game zero. The Circle
# lawn rises 19 cm. A solid skirt takes the other stages down to the terrain.
SITES = {
    "circle": (-23.94, 38.10, -5 * tau / 56, .27),
    "mass": (941.2, -895.85, .05, .065),
    "ripple": (1301.0, -11233.7, -2.54, .065),
}
Point = tuple[float, float, float]


class SetMesh(shapes["Mesh"]):
    """Collect flat-shaded parts into one vertex-colored draw per location."""

    def __init__(self, key):
        super().__init__()
        self.main, self.accent, self.trim = {
            "circle": ("00888c", "ff5537", "ffbd42"),
            "mass": ("b22f60", "30d6bc", "ffbd50"),
            "ripple": ("284fb9", "ff7e39", "e4ef69"),
        }[key]

    @contextmanager
    def place(self, x=0, y=0, z=0, angle=0):
        start = len(self.verts)
        yield
        c, s = cos(angle), sin(angle)
        self.verts[start:] = [(x+c*u-s*v, y+s*u+c*v, z+h) for u, v, h in self.verts[start:]]

    def rod(self, a: Point, b: Point, radius: float, color: str, sides=7, end=None):
        """Tapered tube with perpendicular end caps."""
        axis = Vector(b) - Vector(a)
        if axis.length < .0005:
            raise ValueError(f"Short rod at {a}")
        axis.normalize()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        ring = [u*cos(tau*i/sides)+v*sin(tau*i/sides) for i in range(sides)]
        self.loft([[tuple(Vector(p)+r*d) for d in ring]
                   for p, r in ((a, radius), (b, end if end is not None else radius))], color)

    def line(self, points, radius, color, sides=5):
        for a, b in zip(points, points[1:]):
            self.rod(a, b, radius, color, sides)

    def profile(self, rings, color, sides=12):
        """Horizontal ellipses defined by center and two radii."""
        self.loft([[(x+rx*cos(tau*i/sides), y+ry*sin(tau*i/sides), z)
                    for i in range(sides)] for x, y, z, rx, ry in rings], color)

    def oval(self, x, y, z, rx, ry, rz, color, sides=10, steps=5):
        # Small flat poles avoid stacked vertices at either end.
        levels = [(i/steps-.5)*2.8 for i in range(steps+1)]
        self.profile([(x, y, z+rz*sin(t), rx*cos(t), ry*cos(t)) for t in levels], color, sides)

    def disk(self, x, y, z, rx, rz, color, n=16):
        self.face([(x+rx*cos(tau*i/n), y, z+rz*sin(tau*i/n)) for i in range(n)], color)

    def patch(self, y, points, color):
        self.face([(x, y, z) for x, z in points], color)


def make_set(key: str, local=False) -> tuple[SetMesh, SetMesh]:
    x, z, angle, deck = SITES[key]
    if local:
        x = z = angle = 0
    art, col = SetMesh(key), SetMesh(key)
    duo = key == "circle"
    with art.place(x, -z, deck, angle), col.place(x, -z, deck, angle):
        venue["bandstand"](art, 2.36 if duo else 1.60, key)
        if key != "mass":
            dx = -.92 if duo else -.24
            with art.place(dx, .02, angle=.09 if duo else -.12):
                instruments["drums"](art)
                players["drummer"](art)
            col.box(dx, .09, .67, 1.46, 1.44, 1.34, "Rubber")
        if key != "ripple":
            dx = .86 if duo else .12
            with art.place(dx, .02, angle=-.09 if duo else .08):
                instruments["organ"](art)
                players["keys"](art)
            col.box(dx, .11, .80, 1.26, 1.12, 1.60, "Rubber")
        for side in ((-1, 1) if duo else (1,) if key == "ripple" else (-1,)):
            u = side*(1.985 if duo else 1.18)
            with art.place(u, -.19, angle=-side*.19):
                instruments["speaker"](art, side)
            col.box(u, -.19, .39, .52, .39, .78, "Rubber", angle=-side*.19)
        case_x = {"circle": .18, "mass": -.24, "ripple": .75}[key]
        with art.place(case_x, -1, angle=.09):
            instruments["case"](art)
            venue["tip_label"](art)
    return art, col


def export(key: str):
    if not bpy.app.background:
        raise RuntimeError("Export requires a separate factory Blender process")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    art, col = make_set(key)
    art.finish("Buskers_" + key, vertex=True)
    col.finish("COL_buskers_" + key)
    target = OUT / (key + ".glb")
    result = bpy.ops.export_scene.gltf(
        filepath=str(target), export_format="GLB", export_yup=True, export_apply=True,
        export_vertex_color="ACTIVE", export_extras=False, export_animations=False,
        export_cameras=False, export_lights=False,
    )
    if "FINISHED" not in result or not target.is_file():
        raise RuntimeError(f"Failed to export {target}")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    for site in SITES:
        export(site)
