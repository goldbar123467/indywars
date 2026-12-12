"""Bake the M0 district as batched, vertex-colored grayboxes."""
import json
from math import atan2, cos, hypot, sin, tau
from pathlib import Path
from lib.shapes import Mesh, proxy, rect

STONE = "e2d6bf"
ASPHALT = "454b56"
WHITE = "f7f4e6"


def segment(m, a, b, width, z, color, offset=0, pad=0):
    x, y = a
    dx, dy = b[0]-x, b[1]-y
    dist = hypot(dx, dy)
    if dist < 0.01:
        return
    m.face(rect(x+dx/2-dy*offset/dist, y+dy/2+dx*offset/dist, z,
                dist+pad, width, angle=atan2(dy, dx)), color)


def pillar(m, x, y, start, end, radius, color, sides=8):
    m.lathe(x, y, [(start, radius), (end, radius)], color, sides)


def tree(m, x, y, size):
    pillar(m, x, y, -0.1, size*0.67, 0.15, "654537", 6)
    for u, v, h, r, color in [(0, 0, 0.72, 0.36, "62905a"), (0.15, -0.14, 0.68, 0.24, "82a655"),
                               (-0.15, 0.11, 0.85, 0.23, "9eae54")]:
        m.lathe(x+u*size, y+v*size, [((h+dz*r)*size, rad*r*size) for dz, rad in
                [(-0.82, 0.41), (-0.25, 1), (0.52, 0.86), (0.94, 0.38)]], color, 7)


def lamp(m, x, y, banner=False):
    pillar(m, x, y, -0.1, 0.61, 0.194, "Metal")
    pillar(m, x, y, 0.6, 6.3, 0.081, "Metal")
    pillar(m, x, y, 6.2, 6.8, 0.247, "fff2bd")
    m.lathe(x, y, [(6.78, 0.36), (7.13, 0.055)], "Metal", 8)
    if banner:
        m.box(x+0.55, y, 4.25, 0.98, 0.04, 2.27, "Orange")
        for i in range(4):
            for j in range(3):
                m.box(x+0.185+i*0.245, y, 3.25+j*0.245, 0.245, 0.055, 0.245,
                      WHITE if (i+j) % 2 else "172636")


def streets(world):
    ground = Mesh()
    ground.face(rect(0, 0, -0.14, 4000, 4000), "a6ae9b")
    ground.face(rect(0, 0, -0.11, 2170, 2120), "bebdb4")
    ground.finish("Ground", True)
    proxy("ground", 0, 0, -0.5, 3500, 3500, 1)
    roads, paint, decor = Mesh(), Mesh(), Mesh()
    for road in world["roads"]:
        width = road["width"]
        pts = [(x, -z) for x, z in road["points"]]
        circle = road["name"] == "Monument Circle"
        for a, b in zip(pts, pts[1:]):
            dx, dy = b[0]-a[0], b[1]-a[1]
            length = hypot(dx, dy)
            if length < 0.1:
                continue
            segment(roads, a, b, width+5, -0.065, "d8d6cc", pad=3.5)
            segment(roads, a, b, width, 0, ASPHALT, pad=1.6 if circle else 1.1)
            if width < 8:
                continue
            for side in (-1, 1):
                if length > 13 or circle:
                    segment(paint, a, b, 0.14, 0.012, "ebe5ce", side*(width/2-0.42))
            if circle:
                continue
            ux, uy = dx/length, dy/length
            if length > 16:
                if road["oneway"] == "no":
                    for side in (-1, 1):
                        segment(paint, (a[0]+ux*4, a[1]+uy*4), (b[0]-ux*4, b[1]-uy*4),
                                0.132, 0.015, "f7c349", side*0.158)
                for j in range(1, road["lanes"]):
                    if 2*j == road["lanes"] and road["oneway"] == "no":
                        continue
                    for u in range(5, int(length)-5, 8):
                        segment(paint, (a[0]+ux*u, a[1]+uy*u), (a[0]+ux*(u+3), a[1]+uy*(u+3)),
                                0.158, 0.016, WHITE, width*(j/road["lanes"]-0.5))
            if length > 47 and width >= 11:
                for u in (10, length-10):
                    for j in range(int(width)-2):
                        segment(paint, (a[0]+ux*(u-1.4), a[1]+uy*(u-1.4)),
                                (a[0]+ux*(u+1.4), a[1]+uy*(u+1.4)), 0.54, 0.022,
                                "f4edde", j-(int(width)-3)*0.5)
            if hypot(*a) < 420 and length > 27:
                for k, u in enumerate(range(14, int(length)-10, 17)):
                    for s in (-1, 1):
                        r = s*(width/2+1.36)
                        x, y = a[0]+ux*u-uy*r, a[1]+uy*u+ux*r
                        if hypot(x, y)<70:
                            continue
                        if k % 2:
                            tree(decor, x, y, 5.8+(road["id"] % 3))
                        else:
                            lamp(decor, x, y, abs(x)<90 and abs(y)<250)
    for i in range(46):
        t = tau*i/46
        paint.face(rect(59*cos(t), 59*sin(t), 0.024, 0.21, 3.5, angle=t), WHITE)
    roads.finish("Roads", True)
    paint.finish("PaintLines", True)
    decor.finish("Streetscape", True)


def blocks(world):
    facades, roofs, walls = Mesh(), Mesh(), Mesh()
    for building in world["buildings"]:
        key, height = building["id"], building["height"]
        if key == 339773760:
            continue
        pts = [(x, -z) for x, z in building["points"]]
        if sum(a[0]*b[1]-a[1]*b[0] for a, b in zip(pts, pts[1:]+pts[:1])) < 0:
            pts.reverse()
        near = hypot(*pts[0]) < 350
        wall = ["c5c9c6", "b9c2c6", "e1dac9", "c8c0b6", "b4b3ae", "d9c6ae"][key % 6]
        glass = ["547489", "7994a1", "607586", "52657b"][key % 4]
        if height > 77:
            wall, glass = "99adbc", "476983"
        top = [(x, y, height) for x, y in pts]
        base = [(x, y, -0.15) for x, y in pts]
        facades.loft([base, top], wall, caps=False)
        roofs.face(top, "a0a9af")
        walls.loft([[(x, y, -0.3) for x, y in pts], [(x, y, 3) for x, y in pts]],
                   "Rubber", caps=False)
        for a, b in zip(pts, pts[1:]+pts[:1]):
            dx, dy = b[0]-a[0], b[1]-a[1]
            d = hypot(dx, dy)
            if d < 2.2 or (not near and height < 26):
                continue
            ux, uy = dx/d, dy/d

            def panel(left, right, low, high, color, outset=0.09):
                x, y = a[0]+uy*outset, a[1]-ux*outset
                facades.face([(x+u*ux, y+u*uy, z) for u, z in
                              [(left, low), (right, low), (right, high), (left, high)]], color)

            panel(0, d, height-0.57, height, "e6e2d8")
            if not near and height < 60:
                continue
            panel(0.29, d-0.29, 0.36, min(3.96, height-0.46), "374d5f")
            for floor in range(5, int(height)-2, 4 if near else 6):
                panel(0.53, d-0.53, floor, floor+(3.41 if height > 60 else 2.42), glass)
            if near:
                for col in range(2, int(d), 3 if key % 3 else 5):
                    w = 0.23 if height > 60 else 0.54
                    panel(col, col+w, 0, height, wall, 0.126)
                panel(0, d, 4, 4.4, "e8e2d4", 0.22)
                if d>10 and height>6:
                    awning = ["1f514d", "283749", "b24b28", "806a58", "375671"][key % 5]
                    segment(roofs, a, b, 1.31, 4.1, "9c9d9c", -0.61)
                    if hypot(*a)<230:
                        panel(0, d, 3.67, 4.1, awning, 1.257)
                        panel(0, d, 3.67, 3.73, "eee3c8", 1.26)
                        for left in range(2, int(d)-3, 9):
                            panel(left, left+2.53, 0.01, 3.12, "a6a399", 0.167)
                            for offset in [0.11, 1.31]:
                                panel(left+offset, left+offset+1.11, 0.05, 3.02, "263747", 0.18)
                                panel(left+offset, left+offset+1.11, 1.17, 1.24, "adab9f", 0.2)
                        panel(0, d, 0, 0.3, "808381", 0.12)
        if height>45:
            cx = sum(x for x, _ in pts)/len(pts)
            cy = sum(y for _, y in pts)/len(pts)
            roofs.box(cx, cy, height+1.38, 8, 7, 2.74, "97a1ab")
            if key == 338986226:
                for i in range(4):
                    roofs.box(cx, cy, height+3+i*5, 33-i*6, 33-i*6, 5, STONE)
                for s in (-1, 1):
                    pillar(roofs, cx+s*5, cy, height+19, height+42, 0.55, "Chrome")
    facades.finish("Buildings", True)
    roofs.finish("Rooflines", True)
    walls.finish("COL_walls")


def monument():
    m = Mesh()
    pillar(m, 0, 0, -0.1, 0.14, 51.03, "ded4bd", 128)
    pillar(m, 0, 0, 0.14, 0.19, 48.96, "a9b78b", 128)
    pillar(m, 0, 0, 0.19, 0.21, 39, "c7c4b6", 96)
    for s in (-1, 1):
        m.box(0, s*37, 0.178, 20, 27.6, 0.135, "e0d8c7")
        for i in range(20):
            m.box(0, s*(30-i*0.534), 0.18+i*0.097, 23, 1.07, 0.3+i*0.194, STONE)
        pillar(m, s*23.5, 0, 0.21, 1.27, 12.6, STONE, 48)
        pillar(m, s*23.5, 0, 1.27, 1.32, 11.9, "55abb6", 48)
        pillar(m, s*22, 0, 1.31, 4.8, 3.48, "b6afa3", 16)
    for i in range(28):
        t = tau*i/28
        x, y = 46*cos(t), 46*sin(t)
        if abs(x)<10 or abs(y)<8:
            continue
        tree(m, x, y, 5.6+i%4)
        lamp(m, 1.08*x, 1.08*y)
    for i in range(7):
        m.box(0, 0, 0.58+i*0.61, 39-i*1.68, 39-i*1.68, 0.84, STONE, 4)
    for z, w, h, c in [(4.68, 26, 1, "a89881"), (7.9, 23, 5.72, STONE),
                        (11, 24, 0.75, "af9f8b"), (12, 25, 1.3, STONE),
                        (14, 18, 3, "c5bdab"), (16, 19, 1.1, STONE)]:
        m.box(0, 0, z, w, w, h, c, 1)
    for i in range(4):
        t = i*tau/4
        m.box(11.58*cos(t), 11.58*sin(t), 7.9, 0.25, 9, 3.84, "Bronze", angle=t)
        for j in (-1, 1):
            x, y = (13*cos(t)-j*9.5*sin(t), 13*sin(t)+j*9.5*cos(t))
            pillar(m, x, y, 4, 6, 1.89, STONE)
            m.lathe(x, y, [(6, 1.38), (8.4, 0.71), (9.88, 0.83), (10.4, 0.32)], "Bronze")
    m.loft([rect(0, 0, 16.48, 14, 14, 1.33), rect(0, 0, 66, 7.2, 7.2, 0.83)], STONE)
    for z, w, h, c in [(17, 15, 1.3, "b4a791"), (18, 14.4, 0.87, STONE),
                        (62, 8.42, 1, "b7ab95"), (64, 9, 1.43, STONE),
                        (66, 7.82, 2.58, "4c6269"), (68, 10, 1.55, STONE)]:
        m.box(0, 0, z, w, w, h, c, 0.61)
    m.lathe(0, 0, [(68.5, 5), (71, 3.64), (74, 2.32), (75.2, 2.71)], "ab9e89", 8)
    m.lathe(0, 0, [(75.2, 1.93), (79, 0.83), (81.25, 1.22), (81.7, 0.45),
                   (82.58, 0.7), (83.35, 0.39)], "Bronze", 12)
    m.loft([rect(-0.63, 0, 80.7, 0.63, 0.77), rect(-2, 0, 85.6, 0.46, 0.56)], "Bronze")
    pillar(m, -2, 0, 85.6, 86.7, 0.56, "Brass")
    m.finish("Circle", True)
    # Stop the placeholder car at the raised curb before it intersects the stairs.
    island = Mesh()
    pillar(island, 0, 0, -0.4, 2.1, 50.99, "Rubber", 128)
    island.finish("COL_island")


def build():
    world = json.loads((Path(__file__).resolve().parents[3] / ".cache/downtown.json").read_text(encoding="utf8"))
    streets(world)
    blocks(world)
    monument()
