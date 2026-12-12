"""Switchyard Savings. A fictional railway-themed lobby and matching branch fronts."""
from importlib import reload
from json import dumps, loads
from math import cos, pi, sin, tau
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / ".cache" / "bank"
sys.path[:0] = [str(HERE), str(HERE / "interiors"), str(HERE / "shops")]
import room
from front import Front, base
from lib.shapes import Mesh
from room import box, cyl, text

INK, TEAL, JADE = "142d32", "11504e", "278878"
GOLD, BRASS, WOOD, BARK = "db9f40", "+c99445", "995333", "502927"
CREAM, PAPER, RED, LIGHT = "efe0bd", "fff5e3", "c55633", "!ffd697"


def clock():
    for r, z, color in ((.706, -9.72, BRASS), (.634, -9.656, INK), (.558, -9.602, CREAM)):
        cyl(0, 2.81, z, r, .085, color, "z", 48)
    for i in range(12):
        a = i*tau/12
        box(.468*sin(a), 2.81+.468*cos(a), -9.546, .036, .132, .018, INK, tilt=-a)
    for a, length in ((-.98, .314), (.67, .414)):
        box(.5*length*sin(a), 2.81+.5*length*cos(a), -9.518, .047, length, .027, INK, tilt=-a)
    cyl(0, 2.81, -9.464, .074, .066, RED, "z")
    for side in (-1, 1):
        for i in range(3):
            box(side*(.95-.055*i), 2.732+.099*i, -9.688, .59-.114*i, .051, .038, BRASS)


def architecture():
    room.shell("b39c79", "e6d5ae", TEAL, INK)
    for j in range(12):
        for k in range(10):
            if 5<=j<=6 and k<=1:
                continue
            box(j-5.5, .003, -.5-k, .988, .006, .986,
                ("e2cfaa", "efdfc1", "ddc69d")[(j*31+k*3+j*k)%3])
    for s in (-1, 1):
        box(s*1.49, .01, -4, .13, .012, 5.996, TEAL)
        box(s*1.604, .01, -4, .041, .012, 5.99, BRASS)
        for i in range(19):
            box(s*1.49, .02, -1.27-i*.284, .238, .008, .058, BRASS)
        for h, height, color in ((.561, 1.04, TEAL), (1.13, .102, BRASS),
                                 (3.79, .28, INK), (3.588, .081, GOLD)):
            box(s*5.92, h, -5, .144, height, 9.98, color)
        for i in range(27):
            box(s*5.819, .58, -.19-i*.366, .054, .854, .048, JADE)
        for x in (1.87, 4.76):
            box(s*x, 4.089, -5, .19, .219, 10, WOOD)
            box(s*x, 3.978, -5, .083, .028, 10, BRASS)
    for i in range(6):
        box(0, 4.114, -.97-1.6*i, 12, .14, .111, BARK)
    box(0, 2.1, -9.914, 11.98, 4.2, .166, INK)
    for i in range(47):
        box((i-23)*.248, 2.018, -9.773, .119, 3.933, .104, TEAL)
    for x in (-5.47, -1.31, 1.31, 5.47):
        box(x, 2.1, -9.708, .12, 4.2, .143, BRASS)
    for h in (.264, 1.433, 3.871):
        box(0, h, -9.692, 11.97, .06, .089, BRASS)
    for i, label in enumerate(("SWITCHYARD", "SAVINGS")):
        x = -3.337 if not i else 3.337
        box(x, 2.797, -9.671, 3.974, 1.239, .093, TEAL)
        text(label, x, 2.889, -9.619, .423, LIGHT, max_width=3.646)
        text(("UNION TERMINAL", "SINCE 1909")[i], x, 2.392, -9.613, .133, GOLD)
    clock()
    # A compass of metal, enamel and inset tile.
    for i, (r, color) in enumerate(((1.259, TEAL), (1.189, BRASS), (1.133, INK),
                                     (.978, CREAM), (.866, JADE), (.745, TEAL))):
        cyl(0, .012+i*.003, -3.86, r, .004, color, n=48)
    for i in range(12):
        a = i*tau/12
        box(1.056*cos(a), .023, -3.86+1.056*sin(a), .079, .004, .045, GOLD, yaw=-a)
    for s in (-1, 1):
        box(.278*s, .034, -3.86, .104, .009, 1.26, GOLD, yaw=-s*.39)
    for i in range(4):
        box(0, .041, -4.248+i*.257, .609+i*.158, .008, .069, CREAM)
    for x in (-3.27, 0, 3.27):
        for z in (-2.289, -5.661, -8.826):
            cyl(x, 3.938, z, .029, .476, BRASS, n=8)
            for y, r, depth, color in ((4.159, .15, .083, BRASS), (3.789, .242, .079, BRASS),
                                        (3.718, .49, .062, INK), (3.637, .43, .132, LIGHT),
                                        (3.556, .37, .047, BRASS)):
                cyl(x, y, z, r, depth, color, n=24)


def desk():
    box(0, .527, -7.284, 9.22, 1.054, .953, BARK)
    for i in range(18):
        x = i*.5-4.25
        box(x, .533, -6.798, .461, .79, .054, WOOD)
        box(x, .537, -6.761, .355, .67, .024, "78452f")
    for h in (.108, .973):
        box(0, h, -6.766, 9.289, .068, .132, BRASS)
    box(0, 1.074, -7.298, 9.376, .124, 1.221, "e4c997")
    box(0, 1.143, -7.284, 9.43, .048, 1.257, TEAL)
    for i, x in enumerate((-3.02, 0, 3.02)):
        box(x, .627, -6.727, 1.983, .462, .098, GOLD)
        box(x, .628, -6.663, 1.931, .413, .052, INK)
        text(("QUESTIONS", "WELCOME", "MEMBERS")[i], x, .638, -6.629, .183, CREAM)
        for j in range(5):
            box(x-.668, 1.18+j*.019, -7.33, .332, .019, .447,
                PAPER if j%2 else "c8b998", yaw=j*.055)
        box(x+.305, 1.184, -7.054, .397, .038, .305, WOOD)
        box(x+.305, 1.205, -7.054, .348, .014, .245, PAPER)
        for j in range(4):
            box(x+.308, 1.214, -7.13+j*.044, .231, .005, .013, "6a817d")
        cyl(x+.739, 1.211, -7.145, .142, .082, BRASS)
        cyl(x+.739, 1.443, -7.145, .023, .491, BRASS)
        cyl(x+.739, 1.665, -7.111, .087, .401, TEAL, "x")
        box(x+.739, 1.618, -7.075, .397, .036, .185, LIGHT)
        box(x, 3.683, -7.282, .019, .853, .02, GOLD)
        cyl(x, 3.129, -7.28, .255, .057, BRASS, "z", 24)
        cyl(x, 3.129, -7.239, .215, .034, TEAL, "z", 24)
        text(str(i+1), x, 3.131, -7.217, .214, LIGHT)
    for x in (-4.493, -1.512, 1.512, 4.493):
        for h, r, length, color in ((1.27, .149, .213, BRASS), (1.557, .09, .481, INK),
                                     (1.816, .112, .068, BRASS), (1.921, .093, .161, LIGHT)):
            cyl(x, h, -7.168, r, length, color)
    for s in (-1, 1):
        box(s*3.436, .535, -9.377, 3.962, 1.065, .759, BARK)
        for i in range(7):
            x=s*(1.81+i*.538)
            box(x, .543, -8.985, .49, .888, .054, WOOD)
            box(x, .856, -8.954, .164, .036, .049, BRASS)
            for j in range(3):
                box(x+.085*j, 1.241, -9.213, .082, .324, .261,
                    ("bd9a6a", "834a2c", JADE)[j])


def palm(x, z):
    for y, r, h, color in ((.064, .371, .129, INK), (.364, .356, .567, TEAL),
                            (.632, .41, .083, BRASS), (.68, .39, .014, BARK)):
        cyl(x, y, z, r, h, color)
    for j in range(16):
        a = j*2.4
        h, r = 1.226+.321*cos(a*3), .482+.188*sin(a*5)
        stem = (x, -z, .67)
        mid = (x+r*.49*cos(a), -z+r*.49*sin(a), h+.161)
        tip = (x+r*cos(a), -z+r*sin(a), h-.171)
        for s in (-1, 1):
            side=(mid[0]+s*.12*sin(a), mid[1]-s*.12*cos(a), mid[2]-.187)
            for tri in ((stem, mid, side), (mid, tip, side)):
                tint = ("407937", "81a23b", "275638")[(j+s)%3]
                room.surface.face(tri, tint)
                room.surface.face(tri[::-1], tint)


def lounge():
    for s in (-1, 1):
        x = 5.247*s
        box(x, .24, -3.68, .911, .381, 3.452, WOOD)
        box(x+s*.394, .754, -3.68, .172, .966, 3.455, BARK)
        for i in range(4):
            z = -2.45-i*.82
            box(x, .469, z, .84, .158, .796, RED)
            box(x+s*.28, .847, z, .179, .595, .787, "bd4d2e")
        for z in (-5.355, -2.014):
            box(x, .532, z, .939, .607, .117, BARK)
            box(x, .871, z, .916, .067, .126, BRASS)
        for z in (-1.191, -6.171):
            palm(x, z)
        for i in range(3):
            z = -2.04-i*1.724
            box(s*5.878, 2.308, z, .091, 1.977, 1.484, BRASS)
            box(s*5.825, 2.308, z, .048, 1.882, 1.374, INK)
            box(s*5.797, 2.33, z, .033, 1.767, 1.278, (RED, TEAL, "266a7b")[i])
            angle = -s*pi/2
            text(("ALL ABOARD", "THE LOCAL", "CHOO-CHOOSE")[i], s*5.774, 2.953, z,
                 .134, CREAM, yaw=angle, max_width=1.207)
            text(("for the weekend", "Since 1909", "your next stop")[i], s*5.77, 1.625, z,
                 .104, CREAM, yaw=angle, max_width=1.119)
            cyl(s*5.756, 2.38, z, .422, .019, GOLD, "x", 28)
            # Travel-poster locomotive silhouette.
            box(s*5.725, 2.24, z, .036, .318, .898, INK)
            box(s*5.725, 2.481, z+.277, .036, .318, .294, INK)
            box(s*5.709, 2.513, z+.277, .035, .153, .197, CREAM)
            box(s*5.72, 2.446, z-.282, .031, .197, .112, INK)
            for j in range(3):
                cyl(s*5.706, 2.062, z-.291+j*.29, .126, .049, INK, "x")
                cyl(s*5.673, 2.062, z-.291+j*.29, .079, .021, CREAM, "x")


def save(name):
    result = bpy.ops.export_scene.gltf(filepath=str(OUT / (name+".glb")), export_format="GLB",
                 export_yup=True, export_apply=True, export_cameras=False, export_lights=False,
                 export_animations=False, export_extras=False, export_vertex_color="ACTIVE")
    if "FINISHED" not in result:
        raise RuntimeError(name)


def interior():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    reload(room)
    architecture()
    desk()
    lounge()
    room.finish("bank")
    save("lobby")
    return {"kind": "bank", "clerk": [0, -8.12, pi], "till": [0, -6.07],
            "guests": [[-2.84, -5.931, .07], [3.674, -3.611, -pi/2]],
            "obstacles": [[-4.715, -7.919, 4.715, -6.655], [-5.97, -10, 5.97, -8.923],
                          [-6, -6.6, -4.699, -.71], [4.699, -6.6, 6, -.71]]}


def facade(solid, lit, site):
    yaw = site["yaw"]
    width = site["width"]
    front = Front(solid, lit, site, yaw)
    base(front, width, ("#11504e", "#db9f40", "#142d32", "#254443", "!f1af47"))
    trim = "#db9f40"
    span = width/2 - 1.28
    for side in (-1, 1):
        x = side*(1.02 + span/2)
        front.disc(x, 1.69, .226, .861, .861, trim, 32)
        front.disc(x, 1.69, .232, .811, .811, "#196a57", 32)
        front.disc(x, 1.69, .24, .669, .669, "#132f35", 32)
        for sig in (-1, 1):
            front.line(x+sig*.481, 1.284, x+sig*.129, 2.131, .26, .082, trim)
        for k in range(4):
            front.panel(x, 1.393+.203*k, .272, 1.052-.153*k, .06, "!ffd095")
        for j in (-1, 1):
            for k in range(3):
                front.panel(x+j*(span*.365), 1.51+.156*k, .257, .537+.084*k,
                            .061, trim)
        front.box(side*(width*.5-.313), 1.549, .389, .171, 2.923, .14, "#1f6863")
    front.blade(-width*.5+.177, 2.1, .356, 1.494, "#134941", "!ffd071", "BANK")
    # A projected marquee clears the city shell's generic fabric canopy.
    for step in (.303, .647):
        bridge = dict(site, x=site["x"]+step*sin(yaw), z=site["z"]+step*cos(yaw))
        span_front = Front(solid, lit, bridge, yaw)
        span_front.box(0, 3.505, .272, width, 1.134, .48, "#133c36")
        span_front.panel(0, 2.951, .514, width-.06, .043, trim)
    raised = dict(site, x=site["x"]+.994*sin(yaw), z=site["z"]+.994*cos(yaw))
    sign = Front(solid, lit, raised, yaw)
    sign.box(0, 3.644, .28, width, 1.402, .47, "#123b3b")
    for h in (3.012, 4.276):
        sign.panel(0, h, .522, width-.06, .059, trim)
    sign.text("SWITCHYARD SAVINGS", 0, 3.721, .53, width-2.194, .541, "!ffd295")
    sign.text("THE LOCAL   SINCE 1909", 0, 3.192, .528, 3.511, .135, "#ffbe65")
    for side in (-1, 1):
        sign.disc(side*(width*.5-.55), 3.716, .531, .309, .309, trim)
        sign.disc(side*(width*.5-.55), 3.716, .537, .218, .218, "#135451")
        sign.disc(side*(width*.5-.55), 3.716, .543, .124, .124, "!ffd295")


def exterior():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    solid, lit = Mesh(), Mesh()
    for shop in loads((OUT / "sites.json").read_text(encoding="utf-8")):
        facade(solid, lit, shop)
    solid.finish("Streetscape_bank", vertex=True)
    lit.finish("Neon_bank", vertex=True)
    save("branches")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "room.json").write_text(dumps(interior()), encoding="utf-8")
    exterior()
