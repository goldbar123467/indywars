"""Original silhouettes and illuminated destination signage."""
from math import cos, sin, tau

from assets.city.lib.common import (
    BRICK, DARK, GOLD, STONE, TEAL, WHITE, WINDOW, Wall, band, pillar, strip, xy,
)
from lib.shapes import rect


def civic(layers):
    stone, glass = layers('Rooflines'), layers('Windows')
    light, neon = layers('Fixtures'), layers('Neon')
    x, y = -391, 15
    # Drum, copper dome, lantern and four smaller domed pavilions.
    for u, v, r in [(0,0,18),(-20,-44,7),(-20,44,7),(20,-44,7),(20,44,7)]:
        cx, cy = x+u, y+v
        stone.lathe(cx,cy,[(20,r+1),(21,r+1),(22,r),(22+r*0.78,r),(23+r*0.78,r+1)], STONE)
        for i in range(16):
            t = tau*i/16
            pillar(stone,cx+r*cos(t),cy+r*sin(t),22,23+r*0.77,r*0.063,'f4edd9',6)
        h = 23+r*0.78
        stone.lathe(cx,cy,[(h,r+0.9),(h+r*0.25,r),(h+r*0.69,r*0.79),
                            (h+r*1.03,r*0.42),(h+r*1.13,r*0.25)], '568978')
        pillar(stone,cx,cy,h+r*1.11,h+r*1.44,r*0.24,STONE,12)
        stone.lathe(cx,cy,[(h+r*1.44,r*0.29),(h+r*1.65,r*0.08)],'456e63',12)
        pillar(light,cx,cy,h+r*1.64,h+r*1.83,r*0.039,GOLD)
    for side in (-1,1):
        front = x+41*side
        stone.box(front,y,19,12,46,2.7,'d5c9b0')
        stone.box(front,y,2,12,48,4,'b8af9c')
        for i in range(10):
            pillar(stone,front+4*side,y-18+i*4,4,18.1,1.24,STONE)
            pillar(stone,front+4*side,y-18+i*4,16.9,18.1,1.56,'e9dec7')
        stone.face([(front+6.2*side,y-23*side,20),(front+6.2*side,y+23*side,20),
                    (front+6.2*side,y,27)],'e5d8bd')
    # Lugnut Oil Dome with a split barrel roof and exposed steel arches.
    x, y = -493, -939
    for side in (-1,1):
        for i in range(8):
            a,b = i/8,(i+1)/8
            rise = lambda u: 67-u*u*25
            points = [(x+side*(13+86*u),y+122*side*v,rise(u)) for u,v in
                      [(a,-1),(b,-1),(b,1),(a,1)]]
            stone.face(points,'e1e3df' if i%2 else 'bcc6ca')
            for j in range(7):
                py = y-120+40*j
                stone.face([(x+side*(13+86*u),py+side*v,rise(u)+0.45) for u,v in
                            [(a,-1.7),(b,-1.7),(b,1.7),(a,1.7)]], '3f5261')
        for j in range(6):
            stone.box(x+102*side,y-108+43.2*j,35,9,6,26,'73382c')
        front = Wall((x+side*92,y+side*130),(x-side*92,y+side*130))
        front.box(stone,92,0,41,184,7,15,'74372e')
        front.panel(glass,5,179,37,47,WINDOW,3.6)
        front.label(neon,'LUGNUT OIL DOME',92,3.8,42,115,'ffda7a')
    glass.box(x,y,61,25,222,1,'5f879c')
    # Painbridge fieldhouse hip roof and clockboard.
    x, y = 219, -497
    stone.loft([rect(x,y,29,116,155,10),rect(x,y,38,90,135,8),
                rect(x,y,43,40,121,5)], 'b19f88')
    for i in range(7):
        stone.box(x,y-54+i*18,43,41,1.8,1.6,WHITE)
    wall = Wall((161,-413),(276,-413))
    wall.box(stone,57,0,27,101,4,12,'793936')
    wall.label(neon,'PAINBRIDGE',57,2.1,27,73,'ffbb32')
    # Five glazed train shed vaults.
    for i in range(5):
        y = -620-i*24
        stone.loft([rect(-175,y,17,247,23),rect(-175,y,21,247,18),
                    rect(-175,y,23,247,9)],'648390')
        for j in range(14):
            stone.box(-288+17*j,y,23,0.7,11,0.7,'3b4950')
    wall = Wall((-39,-582),(-310,-582))
    wall.box(stone,135,0,18,96,5,10,'866950')
    wall.label(neon,'CIRCLE UNION',135,2.7,18,67,'ffdf98')


def oval(world, layers):
    roof, glass = layers('Rooflines'), layers('Windows')
    light, paint = layers('Neon'), layers('PaintLines')
    walls = layers('COL_walls')
    points = xy(world['oval'])
    sx, sy = points[0]
    for side in (-1,1):
        strip(paint,points,2.2,0.027,'f4d6a4',side*10)
        strip(paint,points,0.62,0.032,'dd4737',side*10.5)
        strip(paint,points,0.22,0.031,'fff0cd',side*4.5)
    for i in range(22):
        for j in range(4):
            paint.face(rect(sx-10.5+i,sy+j-1.5,0.04,1,1), WHITE if (i+j)%2 else DARK)
    # Leave two vehicle-width gaps through the bleachers to the service roads.
    for side in (-1,1):
        for offset in [-153,12,192,371,557]:
            cy = sy+offset
            x = sx+360+side*408
            length = 120 if abs(offset)>250 else 101
            roof.box(x,cy,4.3,30,length,8.6,'969b9f')
            walls.box(x,cy,2,30,length,4,'Rubber')
            for i in range(9):
                roof.box(x+side*(i*3.1-13),cy,9.2+i*1.6,3.2,length,1.69,
                         ['47748d','8a9caa','c4c2bc'][i//3])
            roof.box(x+side*5,cy,28,36,length,1.1,WHITE)
            for j in range(5):
                roof.box(x+side*14,cy+length*(j-2)/5,18,0.8,0.8,20,DARK)
    for i in range(8):
        roof.box(sx+48,sy+41,7+i*5,24-i*1.6,48-i*3.8,5.1,'314b5a')
        glass.box(sx+48,sy+41,7+i*5,24.3-i*1.6,48.2-i*3.8,3.5,'6696a8')
        roof.box(sx+48,sy+41,9+i*5,33-i*1.6,55-i*3.8,1.1,WHITE)
    walls.box(sx+48,sy+41,2,24,48,4,'Rubber')
    pillar(roof,sx+48,sy+41,43,57,0.3,'Chrome')
    for s in (-1,1):
        pillar(roof,sx+s*18,sy,0,13,0.42,DARK)
    for a,b in [(sx-20,sx+20),(sx+20,sx-20)]:
        wall = Wall((a,sy),(b,sy))
        wall.label(light,'CROSSROADS 500',20,0.65,12,31,WHITE)
    roof.box(sx,sy,12,40,1.1,4,'992d28')
    for i in range(2):
        x, y = sx+140, sy-34+i*236
        roof.box(x,y,4,38,158,8,'a0aab1')
        roof.box(x,y,8,40,160,1.2,'8f3226')
        walls.box(x,y,2,38,158,4,'Rubber')
        for j in range(12):
            roof.box(x-19,y-69+12.5*j,3,0.5,10,6,'4b5c65')
    # A truss above the apron. The first straight is clear for the lap gate.
    for x in (sx-17,sx+17):
        roof.box(x,sy,6,0.43,0.43,12,'bbbbbd')


def service_stops(layers):
    body, light, walls = layers('Buildings'), layers('Neon'), layers('COL_walls')
    for name,x,y,w,d,h,paint in [
        ('CCPD',390,-101,53,28,16,'20436b'),
        ('ST EMBER',-583,384,38,48,23,'ab3f43'),
        ('KIT AUTO',1324,-1574,23,26,8,'b1422c'),
    ]:
        body.box(x,y,h/2,w,d,h,'c2bcae',0.8)
        body.box(x,y,h-0.65,w+1,d+1,1.35,paint)
        walls.box(x,y,2,w,d,4,'Rubber')
        if name=='KIT AUTO':
            wall = Wall((x+w/2,y-d/2),(x+w/2,y+d/2))
        else:
            wall = Wall((x-w/2,y-d/2),(x+w/2,y-d/2))
        for z in range(8,h-3,4):
            wall.panel(layers('Windows'),1,wall.d-1,z,z+2.9,WINDOW)
        for i in range(3):
            wall.panel(layers('Windows'),wall.d*(i+0.1)/3,wall.d*(i+0.9)/3,0,4.45,DARK)
        wall.box(body,wall.d/2,0.4,6.1,wall.d,1,3.1,paint)
        wall.label(light,name,wall.d/2,0.95,6.1,min(20,wall.d-1),WHITE)
    # Illinois & Washington sign mounted on the existing fascia.
    wall = Wall((-226,-137),(-172,-137))
    wall.box(body,31,1,6,35,3,5,TEAL)
    wall.label(light,'RESPRAY',31,2.56,6,17,'7dfff1')
    # Fountain Square. Small footprint keeps the adjacent Virginia travel lane open.
    x,y = 1530,-1820
    pillar(body,x,y,-0.14,0.82,4.4,STONE,32)
    pillar(layers('Water'),x,y,0.82,0.91,4.08,'55b7bd',32)
    body.lathe(x,y,[(0.86,1.46),(2,0.61),(2.9,2.7),(3.25,2.7),(3.44,0.6),
                    (4.2,0.42),(5,1.28),(5.26,1.28),(5.41,0.24),(6.42,0.19)],'4d847b')
    for i in range(10):
        t = tau*i/10
        pillar(layers('Water'),x+2.52*cos(t),y+2.52*sin(t),0.91,3.27,0.08,'8edcf1',5)
    band(light,x,y,0.89,4.4,'ffe0aa',32,0.14)
    wall = Wall((1552,-1836),(1528,-1836))
    wall.box(body,11,0,7,26,3.5,4.8,'783548')
    wall.label(light,'DUCKPIN',11,1.78,7.1,16,'ffba45')
    for side in (-1,1):
        wall.panel(light,0,22,side*1.98+6.98,side*1.98+7.19,'ff74ab',1.77)
