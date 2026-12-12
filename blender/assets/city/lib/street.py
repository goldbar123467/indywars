"""Street furniture, wayfinding, crosswalks and avenue planting."""
from math import atan2, cos, hypot, sin, tau

from assets.city.lib.common import (
    DARK, GOLD, STONE, TEAL, WHITE, Wall, district, pillar, segment, xy,
)
from assets.city.lib.facades import prominence
from lib.shapes import rect


def tree(layers, x, y, size, seed=0, pine=False, full=True):
    bark = layers('Streetscape')
    leaves = layers('Foliage')
    bark.loft([rect(x,y,-0.3,0.32,0.32),rect(x,y,size*0.61,0.19,0.19)],'684a35',False)
    color = ['649047','7a9649','588449','709940','3f7751'][seed%5]
    if pine:
        for i in range(2):
            leaves.lathe(x,y,[(size*(0.2+i*0.26),size*(0.26-0.06*i)),
                              (size*(0.8+i*0.23),0.14)], '356247' if i==0 else '517949', 5)
        return
    crowns = [(0,0,0.71,0.36,color)]
    if full:
        crowns.extend([(0.16,-0.12,0.68,0.23,'60873c'),(-0.14,0.1,0.87,0.25,'94ad51')])
    for u,v,h,r,c in crowns:
        leaves.lathe(x+u*size,y+v*size,[((h+dz*r)*size,rad*r*size) for dz,rad in
                     [(-0.77,0.47),(0,1),(0.84,0.49)]],c,6)


def banner(layers, x, y, z):
    m = layers('Streetscape')
    m.box(x+0.57,y,z,1,0.06,2.35,'ef521e')
    for side in (-1,1):
        f = Wall((x+0.58-0.5*side,y),(x+0.58+0.5*side,y))
        for i in range(4):
            for j in range(3):
                low = z-1.15+j*0.25
                f.panel(m,i*0.25,i*0.25+0.25,low,low+0.25,WHITE if (i+j)%2 else DARK,0.04)
        f.label(layers('Fixtures'),'500',0.5,0.05,z+0.35,0.94,WHITE)


def lamps(batch, world, zone):
    for i,(x,z) in enumerate(world['lamps']):
        y = -z
        if district(x,y)!=zone:
            continue
        layers = batch.at(x,y)
        metal, light = layers('Streetscape'), layers('Fixtures')
        near = prominence(x,y)<280
        if near:
            pillar(metal,x,y,-0.1,0.62,0.185,DARK,6)
            pillar(metal,x,y,0.6,6.21,0.092,DARK,6)
            pillar(light,x,y,6.18,6.81,0.283,'fff5c2',6)
            metal.lathe(x,y,[(6.81,0.39),(7.17,0.037)],DARK,6)
            if i%4==0 or hypot(x,y)<180:
                banner(layers,x,y,4.35)
        else:
            metal.loft([rect(x,y,-0.2,0.27,0.27),rect(x,y,7,0.13,0.13)],'3d4851',False)
            light.box(x,y,7,0.53,0.46,0.51,'fff4c8')


def shelter(layers, x, y):
    m = layers('Streetscape')
    for side in (-1,1):
        m.box(x+side*1.76,y,1.26,0.12,0.22,2.6,DARK)
    m.box(x,y,2.61,4.1,1.72,0.14,TEAL)
    m.box(x,y,0.45,3.2,0.5,0.15,STONE)
    m.box(x,y+0.35,1.41,3.44,0.12,2.12,'64878d')
    f = Wall((x-1.8,y),(x+1.8,y))
    f.panel(m,0,3.6,2,2.6,TEAL,0.8)
    f.label(layers('Fixtures'),'CIRCLEGO',1.8,0.83,2.29,2.4,WHITE)


def public_stops(batch,world,zone):
    for x,z in world['busStops']:
        if district(x,-z)==zone:
            shelter(batch.at(x,-z),x,-z)


def road_sign(layers, x, y, name):
    m = layers('Streetscape')
    pillar(m,x,y,-0.1,3.4,0.063,'6d736f',5)
    name = name.replace('Street','St').replace('Avenue','Ave').replace('North ','N ').replace('South ','S ')
    name = name.replace('East ','E ').replace('West ','W ')[:16]
    for side in (-1,1):
        wall = Wall((x-1.37*side,y),(x+1.37*side,y))
        wall.panel(m,0,2.74,2.91,3.44,WHITE,0.08)
        wall.panel(m,0.028,2.712,2.94,3.41,'0e6654',0.09)
        wall.label(m,name,1.37,0.11,3.18,min(2.48,0.24*len(name)),WHITE)


def furniture(layers, x, y, seed):
    m = layers('Streetscape')
    if seed%4==0:
        pillar(m,x,y,-0.08,1.1,0.24,'bd4130',7)
        pillar(m,x,y,0.75,0.88,0.28,'ecbb44',7)
        m.lathe(x,y,[(1.08,0.24),(1.26,0.12)],'e85835',7)
        m.box(x,y,0.58,0.76,0.22,0.22,'a93525')
    elif seed%4==1:
        m.box(x,y,0.52,2.1,0.59,0.16,'8a6247')
        m.box(x,y+0.29,0.88,2.1,0.12,0.51,'9c7151')
        for s in (-1,1):
            m.box(x+s*0.77,y,0.23,0.1,0.52,0.49,'353636')
    elif seed%4==2:
        pillar(m,x,y,-0.15,1.14,0.39,'24584b',7)
        pillar(m,x,y,1.12,1.25,0.42,'2e4443',7)
    else:
        m.box(x,y,0.68,0.1,0.1,1.48,DARK)
        m.box(x,y,1.46,0.32,0.22,0.38,'4a5666')
        m.box(x,y-0.12,1.55,0.22,0.05,0.12,'86c1c1')


def markings(batch, world, zone, limit):
    routes = []
    for road in world['roads']:
        if road.get('tile') or road['class'] in ('raceway','track','motorway') or road['name']=='Monument Circle':
            continue
        points = xy(road['points'])
        for a,b in zip(points,points[1:]):
            x,y = a
            if district(x,y)!=zone:
                continue
            d = hypot(b[0]-x,b[1]-y)
            if d>12:
                routes.append((prominence(x,y),road,a,b,d))
    routes.sort(key=lambda row:row[0])
    for rank,road,a,b,d in routes:
        if batch.triangles>=limit:
            break
        w = road['width']
        n = road['lanes']
        x,y = a
        layer = batch.at(x,y)
        paint = layer('PaintLines')
        for side in (-1,1):
            segment(paint,a,b,0.135,0.023,'e4dfca',side*(w/2-0.36),-min(d/3,12))
            if rank<260 and w>8:
                segment(paint,a,b,0.25,0.015,'aea99a',side*(w/2+0.1),-min(d/4,15))
        if d<21 or w<8:
            continue
        dx,dy = (b[0]-x)/d,(b[1]-y)/d
        for j in range(1,n):
            if 2*j==n and road['oneway']=='no':
                continue
            for u in range(6,int(d)-7,9):
                segment(paint,(x+u*dx,y+u*dy),(x+(u+3.35)*dx,y+(u+3.35)*dy),
                        0.153,0.02,WHITE,w*(j/n-0.5))
        if d>44 and w>10 and rank<585:
            for p in (10,d-10):
                for j in range(int(w)-2):
                    segment(paint,(x+(p-1.38)*dx,y+(p-1.38)*dy),
                            (x+(p+1.38)*dx,y+(p+1.38)*dy),0.49,0.027,WHITE,j-(int(w)-3)/2)
    return routes


def avenue(batch,routes,limit):
    for i,(rank,road,a,b,d) in enumerate(routes):
        if batch.triangles>=limit:
            return
        if d<36 or road['width']<8 or road['class'].endswith('_link'):
            continue
        x,y = a
        dx,dy = (b[0]-x)/d,(b[1]-y)/d
        for k,u in enumerate(range(18,int(d)-14,23 if rank<290 else 53)):
            side = 1 if (k+i)%2 else -1
            off = side*(road['width']/2+1.45)
            px,py = x+u*dx-dy*off,y+u*dy+dx*off
            if hypot(px,py)<71:
                continue
            layer = batch.at(px,py)
            if k==0 and i%5==0 and rank<190 and road['name']:
                road_sign(layer,px,py,road['name'])
            elif i%4==0 and rank<430:
                furniture(layer,px,py,k+i//4)
            else:
                tree(layer,px,py,5.9+(i+k)%4,i+k,full=rank<190)
