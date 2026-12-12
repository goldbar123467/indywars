"""Original street trees, seasonal flowerbeds and ironwork for Circle City.

Rebuild with node tools/greenery.mjs. Sites use game coordinates (east, south).
The meshes live in Blender (east, north, up) until glTF export.
"""
from collections import Counter
from json import loads
from math import atan2, cos, floor, hypot, pi, sin, tau
from pathlib import Path
from random import Random
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from lib.shapes import Mesh, rect

OUT = HERE.parent / ".cache" / "greenery"
# Trunk, deep shade, mid canopy, sunlit foliage, new growth.
SPECIES = (
    ("573831", "204932", "336637", "588235", "92ad43"),  # broad sugar maple
    ("694035", "435124", "6f852b", "adb431", "dac83d"),  # honey locust
    ("603433", "642640", "b83d58", "e3616d", "fd9a92"),  # flowering redbud
    ("633c2e", "483724", "974121", "ce5c21", "ef9227"),  # copper maple
    ("4e372d", "174032", "1d5c43", "337e54", "63a954"),  # upright hornbeam
)
FLOWERS = (("dc3159", "f46953", "ffbd38"), ("8f387e", "df4883", "f6d4aa"),
           ("d64619", "ffa316", "ffce44"), ("7036a2", "ab6fe8", "fff3d2"))
INK, TEAL, BRASS, CLAY = "233534", "186359", "cb8f39", "9e4729"


def beam(mesh, start, end, r0, r1, color, n=5):
    axis = (Vector(end)-Vector(start)).normalized()
    right = axis.orthogonal().normalized()
    up = axis.cross(right)
    directions = [right*cos(i*tau/n) + up*sin(i*tau/n) for i in range(n)]
    mesh.loft([[tuple(Vector(p) + r*v) for v in directions]
               for p, r in ((start, r0), (end, r1))], color, caps=False)


def tuft(mesh, x, y, h, r, color, n=6):
    """Folded two-sided leaves spill over a planter lip."""
    for j in range(n):
        a, length = tau*j/n, r*(.89+.13*cos(j*2))
        dx, dy = length*cos(a), length*sin(a)
        verts = [(x, y, h), (x+.5*dx-.16*dy, y+.5*dy+.16*dx, h+.61*r),
                 (x+dx, y+dy, h+r*(.21+.43*sin(j))),
                 (x+.55*dx+.15*dy, y+.55*dy-.15*dx, h+.53*r)]
        mesh.face(verts, color)
        mesh.face(verts[::-1], color)


def bloom(mesh, x, y, h, r, color, angle):
    # Tilt the flower toward the street. Five broad, scalloped petals and a gold center.
    dx, dy = cos(angle), sin(angle)

    def petal(a, distance, lift):
        u = r*distance*cos(a)
        v = r*distance*sin(a)
        return (x+u*dx-v*dy, y+u*dy+v*dx, h-.73*u+r*lift)

    center = [petal(k*tau/5, .38, .07) for k in range(5)]
    mesh.face(center, "f3b31d")
    for k in range(5):
        a = k*tau/5
        outer = (petal(a+.18, .92, .12), petal(a+.59, 1.18, .36),
                 petal(a+1.06, .92, .15))
        mesh.face([center[k], *outer, center[(k+1)%5]], color)


def crown(mesh, x, y, z, radius, height, palette, index, rng, sides=6):
    """Irregular convex lobes with dark undersides and golden upper planes."""
    rings = []
    phase = rng.random()*tau
    for level, size, offset in ((-.85, .41, 0), (-.24, .98, .29),
                                (.39, .91, .06), (.89, .46, .28)):
        ring = []
        for i in range(sides):
            a = phase + i*tau/sides + offset
            r = radius*size*rng.uniform(.86, 1.14)
            ring.append((x+r*cos(a), y+r*sin(a), z+height*(level+rng.uniform(-.08, .08))))
        rings.append(ring)
    mesh.face(rings[0][::-1], palette[1])
    mesh.face(rings[-1], palette[min(4, index+1)])
    for j, (bottom, top) in enumerate(zip(rings, rings[1:])):
        for k in range(sides):
            color = max(1, min(4, index+j-1+(1 if rng.random()<.18 else 0)))
            mesh.face([bottom[k-1], bottom[k], top[k], top[k-1]], palette[color])


class Garden:
    def __init__(self, name, seed):
        self.name, self.rng = name, Random(seed)
        self.meshes = {}
        self.count = Counter()

    def batch(self, x, y, kind="Garden"):
        name = f"{kind}_{self.name}_{floor((x+100)/200)}_{floor((y+100)/200)}"
        if name not in self.meshes:
            self.meshes[name] = Mesh()
        return self.meshes[name]

    def basket(self, x, z, j, island=False, banner_side=0):
        y = -z
        m = self.batch(x, y)
        self.count['baskets'] += 1
        # Banners project toward +X. A curved crook over the other side of
        # the fixture leaves both the banner and the walk below it clear.
        h = 3.72 if island else 3.09 if banner_side else 3.52
        side = banner_side or 1
        m.lathe(x, y, [(h+.37, .121), (h+.73, .121)], TEAL, 8)
        for dh in (.404, .681):
            m.lathe(x, y, [(h+dh, .136), (h+dh+.035, .136)], BRASS, 8)
        hook = [(x+u*side, y, h+v) for u, v in
                [(0, .52), (-.44, .92), (-.688, .99), (-.845, .91), (-.868, .781)]]
        for a, b in zip(hook, hook[1:]):
            beam(m, a, b, .029, .029, INK)
        beam(m, (x, y, h+.684), hook[2], .016, .019, BRASS)
        x -= .868*side
        for a in (0, tau/3, 2*tau/3):
            beam(m, (x+.394*cos(a), y+.394*sin(a), h), hook[-1], .012, .011, BRASS, 3)
        m.lathe(x, y, [(h-.34, .123), (h-.28, .267), (h-.038, .417), (h, .417)],
                CLAY if j%2 else TEAL, 10)
        m.lathe(x, y, [(h-.071, .433), (h-.033, .433)], BRASS, 10)
        tuft(m, x, y, h-.034, .552, "29643b", 9)
        bouquet = FLOWERS[j%4]
        for k in range(8):
            a = k*tau/8
            rx, ry = x+.331*cos(a), y+.331*sin(a)
            bloom(m, rx, ry, h+.267+.064*cos(k*3), .178, bouquet[k%3], a)
            if k%2 == 0:
                tuft(m, x+.449*cos(a), y+.449*sin(a), h-.091, .178, "457831", 4)
                bloom(m, x+.493*cos(a), y+.493*sin(a), h-.082, .129, bouquet[1], a)

    def bed(self, x, z, angle, j, island=False, long=False):
        """Raised gardens run along the curb, leaving a clear path behind."""
        self.count['beds'] += 1
        m, y, rng = self.batch(x, -z), -z, self.rng
        sx, sy = cos(angle), sin(angle)
        w, d = (5.4, 1.8) if island else (2.94, 1.34) if long else (1.76, 1.21)
        base = .186 if island else -.143
        rim = .574 if island else .493
        m.loft([rect(x, y, base, w-.188, d-.188, .158, angle),
                rect(x, y, rim-.08, w, d, .183, angle)],
               "aa7951" if island else TEAL)
        m.box(x, y, rim-.037, w+.06, d+.06, .11, "cfa679" if island else "b66e29", .193, angle)
        m.box(x, y, rim+.032, w-.15, d-.15, .051, "4b3422", .178, angle)
        if not island:
            self.batch(x, y, "COL").box(x, y, .225, w-.094, d-.084, .514, "Rubber", angle=angle)
        for k in range(12 if island else 6 if long else 4):
            u = (k+.5)*(w-.23)/(12 if island else 6 if long else 4)-(w-.23)/2
            v = (.29 if island else .191)*(-1)**k
            bx, by = x+u*sx-v*sy, y+u*sy+v*sx
            tuft(m, bx, by, rim+.05, .459, ("174e34", "536f2c")[k%2], 7)
            for side in (-1, 1):
                a = angle + side*pi/2
                bloom(m, bx+.199*cos(a), by+.199*sin(a), rim+rng.uniform(.25, .39),
                      rng.uniform(.123, .193), FLOWERS[j%4][(k+side)%3], a)

    def tree(self, x, z, height, species, hero=False, park=False):
        y, rng, colors = -z, self.rng, SPECIES[species]
        self.count['trees'] += 1
        m, leaves = self.batch(x, y, "Tree"), self.batch(x, y, "Foliage")
        radius = min(.281, height*.026)
        width = height*(.29 if species==1 else .19 if species==4 else .32)
        if not park:
            m.lathe(x, y, [(-.22, .683), (.033, .68)], "58402c", 10)
            m.lathe(x, y, [(.03, .682), (.052, .679)], "423127", 10)
        lean = rng.uniform(-.241, .241)
        split = 2.89 if height<8 else 3.33
        m.loft([[(x+r*cos(tau*i/7)+dx, y+r*sin(tau*i/7), h) for i in range(7)]
                for h, r, dx in [(-.24, radius*1.55, 0), (.82, radius, .016),
                                  (split, radius*.79, lean),
                                  (height*.728, radius*.338, lean*.62)]], colors[0])
        self.batch(x, y, "COL").box(x, y, 1.45, 1.5*radius, 1.5*radius, 3, "Rubber")
        lobes = 7 if hero else 5
        for k in range(lobes):
            a = k*2.39996+species*.217
            dx, dy = width*cos(a), width*sin(a)
            elevation = .595+.214*(k/lobes)
            origin = (x+lean, y, split+k*.105)
            joint = (x+dx*.381, y+dy*.381, height*elevation-.8)
            outer = (x+dx*.699, y+dy*.699, height*elevation+.075)
            beam(m, origin, joint, radius*.56, radius*.38, colors[0])
            beam(m, joint, outer, radius*.386, .046, colors[0])
            crown(leaves, *outer, width*rng.uniform(.484, .686),
                  height*rng.uniform(.132, .211), colors, 2+k%2, rng, 7 if hero else 5)
            if hero:
                fork = (x+dx*.83-dy*.24, y+dy*.83+dx*.24, height*elevation-.306)
                beam(m, joint, fork, .071, .032, colors[0])
                crown(leaves, *fork, width*.301, height*.114, colors, 2, rng, 5)
                for j in range(3):
                    u = .96+j*.06
                    tuft(leaves, x+dx*u, y+dy*u, height*elevation-.511+.211*j,
                         .44, colors[2+j%2], 4)
        crown(leaves, x+lean, y, height*.838, width*.771, height*.231, colors, 3, rng, 8)

    def export(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        for name, m in sorted(self.meshes.items()):
            m.finish(name, vertex=not name.startswith("COL_"))
        result = bpy.ops.export_scene.gltf(
            filepath=str(OUT / (self.name+".glb")), export_apply=True, export_format="GLB",
            export_cameras=False, export_lights=False, export_yup=True, export_animations=False,
            export_vertex_color="ACTIVE", export_extras=False,
        )
        if "FINISHED" not in result:
            raise RuntimeError(f"Failed to export {self.name}")
        print(self.name, dict(self.count))


def circle(g):
    # Island flowers fit between the stairways, original tree row and raised curb.
    for j in range(28):
        a = tau*j/28
        x, z = 46*cos(a), -46*sin(a)
        if abs(x)<10 or abs(z)<8:
            continue
        g.basket(x*1.08, z*1.08, j, True)
        g.bed(x*1.047, z*1.047, a+pi/2, j, island=True)
    for quadrant in range(4):
        for j, degrees in enumerate((25, 45, 65)):
            a = pi*quadrant/2 + pi*degrees/180
            x, z = 69.5*cos(a), -69.5*sin(a)
            g.tree(x, z, 7.8+.634*j, (quadrant+j)%5, True)
            g.bed(x-2.77*sin(a), z-2.77*cos(a), a+pi/2, quadrant+j, long=True)


def meridian(g):
    # Authored around the opening camera, clear of the Court Street crossing
    # and the merchants' pedestrian strip centred 7.2 m from the median.
    for side, row in [(-1, (79, 94, 113, 133)), (1, (73, 89, 119, 129, 142))]:
        for i, post in enumerate((74, 91, 116, 138)):
            g.basket(-2.82-(post-103)*.029+side*8.4, post, i+side, banner_side=side)
        for k, z in enumerate(row):
            x = -2.82-(z-103)*.029+side*9.4
            g.tree(x, z, [7.43, 8.17, 9.44, 7.95, 8.11][k],
                   ((1, 2, 0, 1, 4) if side<0 else (0, 1, 3, 0, 4))[k], True)
            # The east bench starts at 122.95 m. Keep a gap before its seat.
            dz = 2.12 if z==119 else -3 if z in (89, 133, 142) else 3
            g.bed(x-.029*dz, z+dz, pi/2-.029, k+side, long=True)


def parks(g):
    # Preserve a central promenade and clear edges for surrounding road junctions.
    for j, (cx, cz, w, d) in enumerate(((89, -386, 117, 114), (94, -541, 116, 115),
                                        (98, -701, 116, 114), (105, -913, 118, 237))):
        for side in (-1, 1):
            for i in range(5):
                z = cz+(i-2)*d*.193
                x = cx+side*w*.388-.029*(z-cz)
                g.tree(x, z, g.rng.uniform(8.4, 12.1), (0, 1, 4, 0, 3)[(i+j)%5], park=True)
                if i%2:
                    g.tree(x-side*9, z+6.5, 6.5, 2, park=True)
            for i in (-1, 1):
                g.bed(cx+i*w*.197, cz+side*d*.451, -.027, j+side, long=True)


def avenues(g, world, mass):
    # Sample both curbs on long, named OSM centerline segments. Reject other
    # streets and crosswalks before placing any new trunks or hardscape.
    name = "Massachusetts Avenue" if mass else "North Meridian Street"
    candidates, segments = [], []
    for road in world["roads"]:
        width = road["width"]
        points = road["points"]
        for (x0, z0), (x1, z1) in zip(points, points[1:]):
            length = hypot(x1-x0, z1-z0)
            if length < .05:
                continue
            dx, dz = (x1-x0)/length, (z1-z0)/length
            if road["name"]!=name:
                segments.append((x0, z0, dx, dz, length, width*.5))
                continue
            for k, u in enumerate(range(29, int(length)-19, 33 if mass else 37)):
                for side in (-1, 1):
                    distance = u+side*5
                    x = x0+distance*dx-dz*side*(width*.5+1.85)
                    z = z0+distance*dz+dx*side*(width*.5+1.85)
                    if (mass and 330<x<1350) or (not mass and -1010<z<301 and not -72<z<157):
                        candidates.append((x, z, atan2(-dz, dx), k, side))
    avoid = []
    for x, z, angle, k, side in candidates:
        if any(hypot(x-u, z-v)<7 for u, v in avoid):
            continue
        if any(hypot(x-u, z-v)<3.5 for u, v in world["lamps"]):
            continue
        for u, v, dx, dz, length, width in segments:
            t = min(length, max(0, (x-u)*dx+(z-v)*dz))
            if hypot(x-u-dx*t, z-v-dz*t)<width+3:
                break
        else:
            avoid.append((x, z))
            i = len(avoid)
            if i%4==0:
                g.bed(x, z, angle, i//4, long=True)
            else:
                g.tree(x, z, g.rng.uniform(6.69, 8.53), (0, 1, 4, 3, 2, 0)[i%6])
    for i, (x, z) in enumerate(world["lamps"]):
        if mass:
            selected = 330<x<1380 and abs(z+.934*x)<17
        else:
            selected = ((abs(x+.029*z)<13 and -810<z<321) or hypot(x, z)<139)
        if selected:
            g.basket(x, z, i)


def build():
    world = loads((OUT / "corridors.json").read_text(encoding="utf-8"))
    core = Garden("meridian", 286)
    meridian(core)
    circle(core)
    avenues(core, world, False)
    parks(core)
    core.export()
    arts = Garden("mass_ave", 540)
    avenues(arts, world, True)
    arts.export()


if __name__ == "__main__":
    build()
