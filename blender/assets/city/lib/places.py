"""Hand-dressed blocks, waterfronts and race weekend details."""
from math import atan2, cos, hypot, sin, tau
from random import Random

from assets.city.lib.common import (
    DARK, GOLD, STONE, TEAL, WHITE, Wall, district, pillar, segment, xy,
)
from assets.city.lib.street import banner, tree
from lib.shapes import rect


def lights(layers, a, b, height, color):
    # A suspended festoon with a parabolic sag and alternating warm bulbs.
    wall = Wall(a,b)
    m, glow = layers('Streetscape'), layers('Fixtures')
    for x,y in (a,b):
        pillar(m,x,y,0,height+0.21,0.071,DARK,5)
    count = max(4,int(wall.d/1.25))
    for j in range(count+1):
        u = j/count
        x,y = wall.at(wall.d*u)
        h = height-4.7*u*(1-u)
        if j>0:
            m.face([(a0,b0,c0),(x,y,h),(x,y,h+0.038),(a0,b0,c0+0.038)],DARK)
            m.face([(x,y,h),(a0,b0,c0),(a0,b0,c0+0.038),(x,y,h+0.038)],DARK)
        a0,b0,c0 = x,y,h
        glow.lathe(x,y,[(h-0.24,0.058),(h-0.13,0.113),(h,0.032)],color if j%3==0 else 'ffde96',5)


def patio(layers, wall, count):
    body = layers('Streetscape')
    for i in range(count):
        x,y = wall.at(wall.d*(i+0.5)/count,2.65)
        pillar(body,x,y,0,2.63,0.057,'664a3d',6)
        pillar(body,x,y,0.73,0.82,0.81,'ba865a',10)
        body.lathe(x,y,[(2.48,1.59),(2.59,1.59),(3.16,0.12)], [TEAL,'ad4640',GOLD][i%3],8)
        for j in range(4):
            u,v = cos(j*tau/4), sin(j*tau/4)
            body.box(x+u,y+v,0.25,0.44,0.45,0.5,DARK)
        for j in range(8):
            a = tau*j/8
            body.face([(x+cos(t)*r,y+sin(t)*r,h) for t,r,h in
                      [(a,1.6,2.61),(a+0.11,1.6,2.61),(a+0.05,0.12,3.18)]],WHITE)


def theater(layers, wall, name, secondary, color):
    stone, neon = layers('Streetscape'), layers('Neon')
    w = min(wall.d-1,28)
    mid = wall.d/2
    wall.box(stone,mid,1.8,6.62,w+1.2,4.1,4.3,'5a2637')
    wall.box(stone,mid,2,6.87,w,4,3,'f6dbac')
    wall.panel(stone,mid-w/2,mid+w/2,5.6,8.1,DARK,4.03)
    wall.label(neon,secondary,mid,4.07,6.82,min(w-2,16),'ffde8c')
    for h in (4.83,5.23,8.4,8.7):
        wall.panel(neon,mid-w/2,mid+w/2,h,h+0.15,color,4.09)
    for j in range(int(w/0.44)):
        left = mid-w/2+0.44*j
        wall.panel(layers('Fixtures'),left,left+0.19,4.45,4.67,'fff0b4',3.99)
    wall.box(stone,mid,0.89,11,w*0.84,2.1,5.1,'542433')
    wall.label(neon,name,mid,2.02,10.98,min(w*0.76,14),color)
    for sign in (-1,1):
        x = mid+sign*(w*0.46)
        wall.box(stone,x,1.1,12,1.55,2.4,7.1,'912a42')
        for delta in (-0.4,0,0.4):
            wall.panel(neon,x+delta-0.1,x+delta+0.1,8.5,15.8-abs(delta)*3,color,2.37)


def mural(layers, wall):
    paint = layers('Streetscape')
    wall.panel(paint,0,wall.d,4.29,10.7,'1f4c54',0.72)
    for i in range(11):
        mid = wall.d/2
        a = i*tau/11
        pts = []
        for t,r in [(a,0.35),(a,1),(a+0.28,1),(a+0.28,0.35)]:
            x,y = wall.at(mid+cos(t)*r*(mid-0.2),0.78)
            pts.append((x,y,7.47+sin(t)*r*3))
        paint.face(pts,[GOLD,'f27754','739986','edcb92'][i%4])
    wall.label(layers('Neon'),'INDY',wall.d/2,0.89,7.47,5.9,'ffeda3')


def east(batch):
    marquee = Wall((947.64,900.32),(971.64,921.28))
    layer = batch.at(959,912)
    theater(layer,marquee,'THE REEL','LATE SHOWS','ff6684')
    patio(layer,marquee,6)
    for i in range(7):
        wall = Wall((900,842),(1000,929))
        lights(layer,wall.at(13+i*16,-11.5),wall.at(13+i*16,11.5),8.4,'ff779c')
    layer = batch.at(1500,-1805)
    mural(layer,Wall((1485.82,-1806.36),(1517,-1807.56)))
    for i in range(4):
        lights(layer,(1518+i*4,-1814),(1530+i*4,-1836),7.7,'ffc460')
    for i in range(6):
        a=tau*i/6
        x,y=1530+6.7*cos(a),-1820+6.7*sin(a)
        pillar(layer('Streetscape'),x,y,-0.12,2.8,0.085,TEAL)
        pillar(layer('Fixtures'),x,y,2.8,3.22,0.22,'ffdfaf')


def ripple(batch):
    layer = batch.at(1315,11258)
    wall = Wall((1303,11256.1),(1388,11258.1))
    patio(layer,wall,15)
    for i,name in enumerate(('RIPPLE ROOM','THE WREN','VINYL','GIG TONIGHT')):
        u = 10+i*21
        wall.box(layer('Streetscape'),u,0.81,6.3,17,1.7,3.4,DARK)
        wall.label(layer('Neon'),name,u,1.74,6.3,min(14,len(name)*1.56),
                   ['5be5dc','ffb65e','fc6378','fff1b7'][i])
        lights(layer,wall.at(u,3),wall.at(u,21),7.6,'ff9773')
    for i in range(9):
        x, y = 1440+i%2*6,11220-i*19
        tree(batch.at(x,y),x,y,8.7+i%3,i)
    f=Wall((1420,11248),(1435,11248))
    f.box(layer('Streetscape'),7.5,0,4.6,15,0.9,2.1,TEAL)
    f.label(layer('Fixtures'),'MONON TRAIL',7.5,0.51,4.62,12,WHITE)


def bridge(layers,x,y,width,angle):
    m = layers('Streetscape')
    for s in (-1,1):
        def anchor(u):
            return x+cos(angle)*u-sin(angle)*width*s, y+sin(angle)*u+cos(angle)*width*s
        for k in range(-4,5):
            px,py = anchor(k*3.5)
            pillar(m,px,py,-0.18,1.23,0.22,STONE,6)
            if k%4==0:
                pillar(m,px,py,1.23,4.3,0.107,DARK,6)
                pillar(layers('Fixtures'),px,py,4.29,4.92,0.283,'ffe7b1')
        for h in (0.17,1.2):
            m.box(*anchor(0),h,28,0.25,0.2,'bda989',angle=angle)
        m.box(*anchor(0),0.88,28,0.085,0.081,'2e484b',angle=angle)


def boat(layer,x,y,angle,color):
    boatmesh = layer('Streetscape')
    boatmesh.loft([rect(x,y,-0.19,2.47,1.23,0.42,angle),
                   rect(x,y,0.35,3.5,1.89,0.44,angle)],color)
    boatmesh.box(x,y,0.36,2.54,1.51,0.18,WHITE,0.2,angle)
    for side in (-1,1):
        a,b = x-0.5*sin(angle)*side,y+0.5*cos(angle)*side
        boatmesh.box(a,b,0.44,1.3,0.55,0.13,'374356',angle=angle)
        boatmesh.box(a+0.54*cos(angle),b+0.54*sin(angle),0.66,0.16,0.55,0.47,color,angle=angle)


def canal(batch):
    for x,y,w in [(-615,173,11),(-610,328,10.8),(-600,640,11.7)]:
        bridge(batch.at(x,y),x,y,w,-0.029)
    layer = batch.at(-600,590)
    for i in range(6):
        boat(layer,-594.6-i%2*2.4,573+i*6,1.5+i*0.13,
             ['e05f3c','59bdba','edb734'][i%3])
    for k in range(35):
        y = 203+k*24
        if min(abs(y-d) for d in (328,640,1000))<20:
            continue
        for s in (-1,1):
            x = -615+0.029*(y-165)+s*12.64
            layer=batch.at(x,y)
            pillar(layer('Streetscape'),x,y,-0.18,4.7,0.104,DARK,6)
            pillar(layer('Fixtures'),x,y,4.7,5.24,0.24,'fff0b5')
            tree(layer,x+s*4,y+9,6.1+k%4,k)
    # Museum lawn and stamped concrete river promenade.
    lawn = batch.at(-1150,-150)
    lawn('Ground').face(rect(-1145,-160,-0.18,228,131),'88a561')
    for i in range(10):
        tree(lawn,-1210+i*11,-174,7+i%4,i)
    for j in range(25):
        x,y = -1474+1.4*j,-154+j*15
        m = batch.at(x,y)('Streetscape')
        m.box(x,y,1.18,0.2,0.2,2.6,DARK)
        for h in (0.26,2.3):
            m.box(x+0.7,y+7.5,h,0.16,15.2,0.17,DARK,angle=-0.093)
        for k in range(1,14):
            m.box(x+k*0.1,y+k*1.08,1.27,0.05,0.05,2.1,'505843')


def lake(batch, world):
    layer = batch.at(-12203,9523)
    m = layer('Streetscape')
    m.box(-12220,9523,0.12,42,4,0.33,'9d7656')
    for i in range(42):
        m.box(-12240+i,9523,0.29,0.94,4.05,0.08,'bf9673')
        if i%5==0:
            for s in (-1,1):
                pillar(m,-12240+i,9523+2.1*s,-0.22,1,0.18,'66513d')
    for i in range(4):
        boat(layer,-12231+i*6,9519,0.1*i,['e9a951','cc6a49','60a1b7','e8dfc9'][i])
    # Scatter pine stands outside the real shoreline polygon and away from pavement.
    shore = xy(world['shoreline'])
    rng = Random(848)
    for (x,y),(a,b) in zip(shore,shore[1:]):
        if batch.triangles>118000:
            break
        d = hypot(a-x,b-y)
        if d<4:
            continue
        for _ in range(min(8,max(1,int(d/9)))):
            off = rng.uniform(16,84)
            if rng.random()<0.5:
                off = -off
            t = rng.random()
            px,py = x+(a-x)*t-(b-y)*off/d,y+(b-y)*t+(a-x)*off/d
            if hypot(px+12203,py-9523)<24:
                continue
            if sum((q>py)!=(s>py) and px<(r-p)*(py-q)/(s-q)+p
                   for (p,q),(r,s) in zip(shore,shore[1:]))%2:
                continue
            tree(batch.at(px,py),px,py,rng.uniform(7,16),rng.randrange(5),pine=True)


def speedway(batch):
    layer = batch.at(-6914,2738)
    for j in range(10):
        x,y = -6932,2540+j*44
        layer=batch.at(x,y)
        pillar(layer('Streetscape'),x,y,-0.1,11,0.1,DARK)
        banner(layer,x,y,8.52)
    for j in range(8):
        y = 2598+j*62
        wall = Wall((-6934,y-24),(-6934,y+24))
        layer=batch.at(-6934,y)
        wall.box(layer('Streetscape'),24,0,1.15,46.8,0.55,2.32,
                 ['972a2d','165167','274974','186e62'][j%4])
        wall.label(layer('Fixtures'),['WREV','CROSSROADS 500','LUGNUT OIL','WRPL'][j%4],
                   24,0.33,1.12,12.3,WHITE)


def parks(batch,world,zone):
    for i,park in enumerate(world['parks']):
        pts=xy(park)
        for j,(x,y) in enumerate(pts[::3]):
            if district(x,y)==zone and hypot(x,y)>80:
                tree(batch.at(x,y),x,y,7.8+(i+j)%4,i+j)
    for lot in world['lots']:
        pts=xy(lot)
        x,y = pts[0]
        if district(x,y)!=zone:
            continue
        for (x,y),(a,b) in zip(pts,pts[1:]):
            d=hypot(a-x,b-y)
            if d<16:
                continue
            paint=batch.at(x,y)('PaintLines')
            for j in range(1,min(24,int(d/2.78))):
                u,v=x+(a-x)*j*2.78/d,y+(b-y)*j*2.78/d
                segment(paint,(u,v),(u-(b-y)*4.6/d,v+(a-x)*4.6/d),0.096,-0.17,'d4cdb5')


def attractions(batch,world,zone):
    parks(batch,world,zone)
    if zone=='east':
        east(batch)
    if zone=='west':
        canal(batch)
    if zone=='ripple':
        ripple(batch)
    if zone=='lake':
        lake(batch,world)
    if zone=='speedway':
        speedway(batch)
