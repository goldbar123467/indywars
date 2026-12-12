"""Resident city silhouette, roads, hero structures and low-poly collision."""
from math import cos, hypot, sin, tau

from assets.city.lib.common import (
    ASPHALT, BRICK, GOLD, STONE, WHITE, Batch, Wall, band, edges, pillar, polygon,
    read_map, segment, strip, xy,
)
from assets.city.lib.landmarks import civic, oval, service_stops
from lib.shapes import Mesh, proxy, rect


def landscape(world, layers):
    ground, water = layers('Ground'), layers('Water')
    ground.face(rect(0, 0, -0.28, 54000, 54000), '839963')
    ground.face(rect(0, 0, -0.24, 2360, 2280), 'c2bdb1')
    proxy('ground', 0, 0, -0.5, 48000, 48000, 1)
    for field in world['parks']:
        ground.face([(x, y, -0.21) for x, y in polygon(field)], '8fac62')
    for lot in world['lots']:
        ground.face([(x, y, -0.19) for x, y in polygon(lot)], '777c82')
    for trail in world['trails']:
        points = xy(trail['points'])
        strip(ground, points, 5.7, -0.087, 'd6c9a7')
        strip(ground, points, 4.8, -0.083, 'a36c55' if trail['name']=='Cultural' else '776f60')
        strip(ground, points, 0.10, -0.08, 'f4df8c')
    for body in world['water']:
        points, width = xy(body['points']), body['width']
        strip(ground, points, width+14, -0.17, 'bcae94' if width<50 else '748b51')
        strip(water, points, width, -0.145, '287f8f')
        for side in (-1,1):
            strip(ground, points, 0.58, -0.11, 'd9d5bf', side*(width/2+0.27))
    shore = polygon(world['shoreline'][:-1])
    water.face([(x, y, -0.143) for x, y in shore], '2b7286')
    strip(ground, shore+shore[:1], 14, -0.16, 'baa87d')
    for island in world['islands']:
        if len(island)>3:
            ground.face([(x, y, -0.12) for x,y in polygon(island[:-1])], '699247')
    # Fields and a broken tree line beyond the belt. Slight tonal variation by plot.
    for axis in range(4):
        angle = tau*axis/4
        for i in range(-39, 40):
            x, y = (i*480*cos(angle)-19900*sin(angle), i*480*sin(angle)+19900*cos(angle))
            ground.face(rect(x, y, -0.236+axis*0.003, 478, 1850, angle=angle),
                        ['b49a4e', 'b3a44d', '8d9942', 'c9b753'][i%4])
            if i%5:
                continue
            m = layers('Rooflines')
            m.lathe(x, y, [(0, 3), (86, 1.3)], 'dfe4da', 5)
            for j in range(3):
                t = tau*(j/3+i*0.134)
                blade = [(x+sin(t+a)*r*cos(angle), y+sin(t+a)*r*sin(angle), 86+cos(t+a)*r)
                         for a,r in [(-0.16, 2), (-0.14, 20), (0.015, 42), (0.08, 12)]]
                m.face(blade, WHITE)
                m.face(blade[::-1], WHITE)


def streets(world, layers):
    roads, paint = layers('Roads'), layers('PaintLines')
    for road in world['roads']:
        if road.get('tile'):
            continue
        width, points = road['width'], xy(road['points'])
        kind = road['class']
        freeway = kind.startswith('motorway')
        circle = road['name']=='Monument Circle'
        if kind=='track':
            strip(roads, points, width, 0, 'a58258')
            continue
        strip(roads, points, width+(7 if freeway else 5.3), -0.06, '858681' if freeway else 'd6d0c2')
        strip(roads, points, width, 0, ASPHALT)
        if width < 8:
            continue
        if circle or freeway or kind=='raceway':
            for side in (-1, 1):
                strip(paint, points, 0.19, 0.019, WHITE, side*(width/2-0.42))
        if not circle and road['oneway']=='no':
            for a,b in zip(points,points[1:]):
                length = hypot(a[0]-b[0], a[1]-b[1])
                if length<8:
                    continue
                segment(paint, a, b, 0.19, 0.016, 'f8bd38', pad=-min(7, length*0.2))
        if freeway and kind=='motorway':
            for j in range(1,road['lanes']):
                if j*2==road['lanes'] and road['oneway']=='no':
                    continue
                strip(paint, points, 0.15, 0.018, 'd6d3c8', width*(j/road['lanes']-0.5))
    for i in range(46):
        t = tau*i/46
        paint.face(rect(59*cos(t), 59*sin(t), 0.024, 0.21, 3.5, angle=t), WHITE)
    for i, (x,z) in enumerate(world['potholes']):
        paint.face(rect(x, -z, 0.018, 1.9, 1.35, 0.4, angle=i), '797978')
        paint.face(rect(x, -z, 0.022, 1.42, 0.95, 0.26, angle=i+0.21), '272f39')


def blocks(world, layers):
    facades, roofs = layers('Buildings'), layers('Rooflines')
    walls, windows = layers('COL_walls'), layers('Windows')
    for building in world['buildings']:
        if building.get('tile'):
            continue
        key, h = building['id'], building['height']
        pts = polygon(building['points'])
        x, y = pts[0]
        if building.get('house'):
            color = ['cbb598','d9d3c3','aaa58f','88a1a2','aebeae','ad7963'][key%6]
        elif h > 65:
            color = ['65879a','697d8e','87a6b4','53738d'][key%4]
        elif key in (339985770, 340480894):
            color = STONE
        elif key in (27258709, 341313456) or x>430 and abs(x-y)<210 or x>700 and abs(x*1.16+y)<155:
            color = [BRICK,'b96145','8a4739','844941','b27556'][key%5]
        else:
            color = ['b8b8b0','dad1bc','b08b74','b4ad9d','aaa99e','d6c2a0',BRICK][key%7]
        top = [(u,v,h) for u,v in pts]
        facades.loft([[(u,v,-0.3) for u,v in pts], top], color, caps=False)
        roofs.face(top, '6f6864' if building.get('house') else '909391')
        walls.loft([[(u,v,-0.4) for u,v in pts], [(u,v,4) for u,v in pts]], 'Rubber', caps=False)
        if h<27 and hypot(x,y)>330:
            continue
        for a,b in edges(pts):
            wall = Wall(a,b)
            if wall.d<2.2:
                continue
            wall.panel(roofs,0,wall.d,h-0.58,h,'e6e2d8')
            wall.panel(windows,0.26,wall.d-0.26,0.28,min(3.58,h-0.42),'334751')
            if h>65:
                for i in range(9,int(h)-6,14):
                    wall.panel(windows,0.1,wall.d-0.1,i,i+3.5,'3c6076')
        if h>48:
            cx = sum(u for u,_ in pts)/len(pts)
            cy = sum(v for _,v in pts)/len(pts)
            roofs.box(cx, cy, h+1.38, 8, 7, 2.74, '84939b')
            if key==338986226:
                for i in range(5):
                    roofs.box(cx, cy, h+3+i*5, 54-i*8, 34-i*5, 5, STONE, 2)
                    roofs.box(cx, cy, h+4+i*5, 55-i*8, 35-i*5, 0.84, '435976', 2)
                for side in (-1,1):
                    pillar(roofs,cx+side*6,cy,h+22,h+42,0.56,'Chrome')
                    pillar(layers('Neon'),cx+side*6,cy,h+42,h+43,0.57,'ff473c')
                Wall((cx-28,cy-17.7),(cx+28,cy-17.7)).label(layers('Neon'),'SALESFARCE',28,0.1,h+3,38,'9bfbff')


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


def monument(layers):
    m = Mesh()
    pillar(m, 0, 0, -0.1, 0.14, 51.03, "ded4bd", 128)
    pillar(m, 0, 0, 0.14, 0.19, 48.96, "a9b78b", 128)
    pillar(m, 0, 0, 0.19, 0.21, 39, "c7c4b6", 96)
    for s in (-1, 1):
        m.box(0, s*37, 0.178, 20, 27.6, 0.135, "e0d8c7")
        for i in range(20):
            m.box(0, s*(30-i*0.534), 0.18+i*0.097, 23, 1.07, 0.3+i*0.194, STONE)
        pillar(m, s*23.5, 0, 0.21, 1.27, 12.6, STONE, 48)
        pillar(layers('Water'), s*23.5, 0, 1.27, 1.32, 11.9, "55abb6", 48)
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
    for side in (-1,1):
        band(layers('Fixtures'), side*23.5, 0, 1.35, 11.6, '8cfaff', 48, 0.16)
        for i in range(12):
            t = tau*i/12
            x, y = side*23.5+8*cos(t), 8*sin(t)
            m.lathe(x,y,[(1.33,0.21),(2.74+i%4*0.34,0.067)],'b2f1f6',5)
            pillar(layers('Fixtures'),x,y,1.31,1.5,0.31,'84e8ff',6)
    for i in range(4):
        t = i*tau/4
        for s in (-1,1):
            x, y = (7*cos(t)-s*6.6*sin(t),7*sin(t)+s*6.6*cos(t))
            pillar(m,x,y,4,15.2,0.49,'f2e6cd')
            pillar(m,x,y,15.2,15.9,0.73,'ab9579')
        for j in (-1,0,1):
            x, y = (4*cos(t)-j*2.17*sin(t),4*sin(t)+j*2.17*cos(t))
            m.box(x,y,66.3,0.13,1.86,1.42,'243942',angle=t)
    band(layers('Fixtures'), 0, 0, 0.23, 50.5, 'ffecc2', 128, 0.17)
    m.finish("Circle", True)
    # Stop vehicles at the raised curb before it intersects the stairs.
    island = Mesh()
    pillar(island, 0, 0, -0.4, 2.1, 50.99, "Rubber", 128)
    island.finish("COL_island")


def build():
    world = read_map()
    core = Batch()
    layers = core.at()
    landscape(world, layers)
    streets(world, layers)
    blocks(world, layers)
    civic(layers)
    oval(world, layers)
    service_stops(layers)
    monument(layers)
    core.finish()
