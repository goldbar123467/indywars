"""District-specific building detail layered over resident shells."""
import json
from math import hypot
from pathlib import Path

from assets.city.lib.common import (
    DARK, GOLD, STONE, TEAL, WHITE, Wall, district, edges, polygon, segment,
)

SHOPS = ('PIE SQUARED', 'HUSH', 'SUGAR', 'PORK AUTHORITY', 'SWITCHYARD',
         'NOODLE', 'WLOP', 'LOCAL', 'HOOSIER', 'GRIND', 'JUNCTION', 'ACE TIRES')
AWNINGS = ['aa3d25','87384f','29465b','14716d','295151','393b45','da672b']


def shop_fronts() -> set[tuple[int, int]]:
    """Reserved OSM building / CCW edge pairs for the custom shop layer."""
    path = Path(__file__).resolve().parents[4] / '.cache/shops/fronts.json'
    if not path.exists():
        return set()
    return {(building, edge) for building, edge in json.loads(path.read_text(encoding='utf8'))}


SHOP_FRONTS = shop_fronts()


def prominence(x, y):
    return min(hypot(x,y), abs(x-y)*2+abs(x-850)*0.24 if x>0 else 999,
               abs(x*1.15+y)*1.7+abs(x-1410)*0.23 if x>0 else 999,
               hypot((x-1287)*0.42, y-11245), hypot((x+6975)*0.6,y-2780),
               hypot(x+600, (y-590)*0.33))


def bungalow(layers, pts, key, height):
    wall = layers('Streetscape')
    glass = layers('Windows')
    front = max((Wall(a,b) for a,b in edges(pts)), key=lambda w:w.d)
    if front.d<3:
        return
    cx, cy = sum(x for x,_ in pts)/len(pts), sum(y for _,y in pts)/len(pts)
    roof = ['514845','634738','4e5660','4a4641'][key%4]
    for a,b in edges(pts):
        wall.face([(*a,height),(*b,height),(cx,cy,height+2.8)], roof)
    for u in (0.18,0.71):
        p = front.d*u
        front.panel(wall,p-1.15,p+1.15,1,3.05,WHITE)
        for i in (-1,1):
            front.panel(glass,p+i*0.5-0.41,p+i*0.5+0.41,1.13,2.93,'3b525c',0.13)
    front.panel(wall,front.d*0.42,front.d*0.42+1.3,0,2.7,AWNINGS[key%7])
    if key%4==0 and front.d>8:
        front.box(wall,front.d*0.44,0.6,3.15,4,1.4,0.26,roof)
        for offset in (-1.8,1.8):
            front.box(wall,front.d*0.44+offset,1.13,1.5,0.12,0.12,3.2,WHITE)
    if key%9==0 and front.d>11:
        p = front.d-2.9
        front.panel(wall,p-2.65,p+2.65,0,3.3,'d3c8af')
        front.box(wall,p,0.24,3.9,1.8,0.12,1.15,WHITE)
        front.panel(wall,p-0.48,p+0.48,3.56,4.22,'b44226',0.31)
        front.panel(wall,p-0.4,p+0.4,3.65,4.15,WHITE,0.33)
        front.box(wall,p,0.62,3.52,0.56,0.64,0.08,'ec5028')


def shop(layers, wall, key, detailed):
    body = layers('Streetscape')
    d = wall.d
    accent = AWNINGS[key%7]
    wall.panel(layers('Windows'),0.36,d-0.36,0.22,3.4,'455962',0.16)
    wall.panel(body,0,d,0,0.33,'858984',0.19)
    wall.panel(body,0,d,3.54,4.3,accent,0.2)
    if not detailed:
        return
    segment(body,wall.at(0),wall.at(d),1.38,3.92,accent,-0.62)
    wall.panel(body,0,d,3.55,3.92,accent,1.29)
    wall.panel(body,0,d,3.53,3.61,WHITE,1.31)
    for j in range(1,int(d/4)):
        u = 4*j
        wall.panel(body,u-0.1,u+0.1,0.12,3.66,'c3b2a0',0.21)
    if d<8:
        return
    mid = min(d/2,8)
    wall.panel(body,mid-1.22,mid+1.22,0,3.18,'cec1af',0.24)
    for dx in (-0.55,0.55):
        wall.panel(body,mid+dx-0.51,mid+dx+0.51,0.1,3.05,DARK,0.26)
        wall.panel(body,mid+dx-0.5,mid+dx+0.5,1.2,1.3,'d0ac78',0.28)
    if key%3 or d<10:
        return
    text = SHOPS[key%len(SHOPS)]
    w = min(d*0.7,len(text)*0.94)
    wall.box(body,d/2,0.31,4.7,w+1.2,0.61,1.65,DARK)
    wall.label(layers('Neon'),text,d/2,0.66,4.74,w,[GOLD,'e8e7c5','ff779c','7bffea'][key%4])


def highrise(layers, ring, key, h, near):
    masonry = layers('Streetscape')
    glass = layers('Windows')
    tower = h>41
    color = ['547489','61889b','436679','426074','516984'][key%5]
    trim = ['d1cec6','bdb6a4','eddabf','c7c3b8'][key%4]
    for edge, (a,b) in enumerate(edges(ring)):
        wall = Wall(a,b)
        d = wall.d
        if d<2.2:
            continue
        wall.panel(masonry,0,d,h-0.35,h+0.09,trim,0.13)
        reserved = (key,edge) in SHOP_FRONTS
        if not reserved and h>5 and d>4:
            shop(layers,wall,key+edge,near)
        if h<6.8 or d<3:
            continue
        step = 4 if near or h<52 else 6
        for level in range(5,int(h)-2,step):
            low = level+(0.31 if not tower else 0)
            high = min(h-0.6,low+(step-0.72 if tower else 2.22))
            wall.panel(glass,0.38,d-0.38,low,high,color,0.135)
            if near and not tower:
                wall.panel(masonry,0.3,d-0.3,low-0.13,low,trim,0.21)
        if not near and d>60:
            continue
        for u in range(3,int(d)-1,3 if near else 5):
            w = 0.26 if tower else 0.82
            wall.panel(masonry,u,u+w,4.63,h-0.26,trim if tower else 'aa8b75',0.19)
        if tower and not reserved:
            wall.panel(masonry,0,d,4.32,4.68,WHITE,0.23)
            if near and d>10:
                for u in range(1,int(d),7):
                    wall.box(masonry,u,0.44,2.23,0.48,0.76,4.56,trim)
    if h>17 and near:
        cx, cy = sum(x for x,_ in ring)/len(ring), sum(y for _,y in ring)/len(ring)
        for i in range(1+key%3):
            masonry.box(cx-6+i*4.5,cy+5,h+0.68,3.6,3.2,1.37,'bdbfc0')
            masonry.box(cx-6+i*4.5,cy+5,h+1.39,2.4,2.3,0.13,'52616b')


def facades(batch, world, zone, limit):
    queue = []
    for b in world['buildings']:
        x, z = b['points'][0]
        if district(x,-z)==zone:
            queue.append((prominence(x,-z),b))
    for rank,b in sorted(queue,key=lambda item:item[0]):
        if batch.triangles>=limit:
            break
        ring = polygon(b['points'])
        layers = batch.at(*ring[0])
        if b.get('house'):
            bungalow(layers,ring,b['id'],b['height'])
        else:
            highrise(layers,ring,b['id'],b['height'],rank<305)
