"""Street-level finishes for the blocks that face Monument Circle."""
import json
import sys
from math import cos, hypot, sin, tau
from pathlib import Path
from random import Random

import bpy

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from assets.city.lib.common import Batch, Wall, edges, pillar, polygon, segment
from assets.city.lib.facades import SHOP_FRONTS
from lib.shapes import rect

CACHE = ROOT.parent / '.cache/streets'
BLOCKS = json.loads((CACHE/'blocks.json').read_text(encoding='utf8'))
CREAM = 'ffe6ae'
BRASS = 'c48538'
RED = 'c92f20'
INK = '16222a'
TEAL = '046560'
GOLD = 'ffb512'
NIGHT = '122336'
FLAME = 'f84c16'
PALETTE = [RED, TEAL, '9b2242', 'd85819', '363a60', '127c87']
PAPER = ['e77b42', 'dbd197', '43888a', 'ea4730', 'c7c5a6']


def double(mesh, points, color):
    mesh.face(points, color)
    mesh.face(points[::-1], color)


def star(mesh, wall, x, depth, z, radius, color, count=5):
    for i in range(count*2):
        a,b = tau*(0.25+i/(count*2)), tau*(0.25+(i+1)/(count*2))
        r,s = (radius,radius*0.43) if i%2==0 else (radius*0.43,radius)
        mesh.face([(*wall.at(x,depth),z),(*wall.at(x+r*cos(a),depth),z+r*sin(a)),
                   (*wall.at(x+s*cos(b),depth),z+s*sin(b))],color)


def circle(mesh, wall, u, depth, h, radius, color):
    mesh.face([(*wall.at(u+radius*cos(tau*i/24),depth),h+radius*sin(tau*i/24)) for i in range(24)],color)


def post(layers, x, y, sign, index):
    """Double-faced race banners with metal collars, finials and a cut tail."""
    m, light = layers('Streetscape'), layers('Fixtures')
    m.lathe(x,y,[(-0.1,0.24),(0.44,0.24),(0.64,0.14),(6.85,0.083)],INK,8)
    for h in (0.46,3.11,5.95,6.68):
        pillar(m,x,y,h,h+0.098,0.15,BRASS)
    m.box(x+sign*0.83,y,6.04,1.86,0.085,0.085,INK)
    light.lathe(x,y,[(6.8,0.1),(7.0,0.29),(7.28,0.2),(7.33,0.05)],CREAM,8)
    m.lathe(x,y,[(7.31,0.32),(7.61,0.04)],INK,8)
    cx=x+sign*0.9
    color = [RED,TEAL,'19406a','bd3228'][index%4]
    for side in (-1,1):
        wall=Wall((cx-side*0.67,y),(cx+side*0.67,y))
        wall.panel(m,0,1.34,3.09,6,color,0.022)
        wall.panel(m,0.05,0.085,3.09,5.94,CREAM,0.031)
        wall.panel(m,1.255,1.29,3.09,5.94,CREAM,0.031)
        circle(m,wall,0.67,0.034,5.32,0.50,'0f273c')
        star(light,wall,0.67,0.04,5.32,0.43,GOLD)
        wall.label(light,'INDY',0.67,0.041,4.48,1.08,'fff0ba')
        for j in range(5):
            for k in range(3):
                wall.panel(m,0.12+j*0.22,0.34+j*0.22,3.12+k*0.22,3.34+k*0.22,
                           INK if (j+k)%2 else CREAM,0.036)


def festoon(layers, a, b, height, seed):
    wall=Wall(a,b)
    m, glow=layers('Streetscape'),layers('Fixtures')
    count=int(wall.d/0.78)
    def point(u):
        return (*wall.at(u*wall.d),height-4.7*u*(1-u))
    for i in range(count):
        a0,b0,c0=point(i/count)
        a1,b1,c1=point((i+1)/count)
        double(m,[(a0,b0,c0),(a1,b1,c1),(a1,b1,c1+0.042),(a0,b0,c0+0.042)],INK)
        x,y,z=point((i+0.5)/count)
        if i%4==0:
            glow.lathe(x,y,[(z-0.23,0.03),(z-0.13,0.108),(z,0.045)],'fff3b2',6)
        else:
            double(m,[(a0,b0,c0),(a1,b1,c1),(x+0.09,y+0.23,z-0.77)],
                   [FLAME,TEAL,GOLD,CREAM,'ce254d','1762ac'][(i+seed)%6])


def umbrella(layers, x, y, paint):
    m=layers('Streetscape')
    pillar(m,x,y,0,2.81,0.045,'54341e',6)
    for i in range(12):
        a,b=tau*i/12,tau*(i+1)/12
        color=paint if i%2 else CREAM
        left,right=(x+1.33*cos(a),y+1.33*sin(a)),(x+1.33*cos(b),y+1.33*sin(b))
        double(m,[(*left,2.36),(*right,2.36),(x,y,2.86)],color)
        double(m,[(*left,2.18),(*right,2.18),(*right,2.36),(*left,2.36)],color)
    pillar(m,x,y,2.83,2.94,0.073,BRASS,6)


def vendor(layers,x,y,paint):
    m=layers('Streetscape')
    m.box(x,y,0.58,1.35,2.25,0.92,paint,0.09)
    m.box(x,y,1.09,1.49,2.41,0.16,'d2c8b0',0.08)
    for side in (-1,1):
        wall=Wall((x+0.69*side,y-1.1*side),(x+0.69*side,y+1.1*side))
        wall.label(layers('Fixtures'),'PORK',1.1,0.008,0.72,1.82,CREAM)
        for i in (0.2,1.9):
            circle(m,wall,i,0.036,0.27,0.27,INK)
            circle(m,wall,i,0.046,0.27,0.17,'a8a79a')
        for i,color in enumerate((RED,GOLD,TEAL)):
            u,v=wall.at(0.2+i*0.16,-0.23)
            pillar(m,u,v,1.14,1.46,0.062,color)
            pillar(m,u,v,1.46,1.55,0.026,CREAM)
    m.box(x,y+0.53,1.33,1,0.79,0.36,'736658')
    umbrella(layers,x,y,paint)


def newsstand(layers,x,y,side):
    m, light = layers('Streetscape'),layers('Fixtures')
    m.box(x,y,1.12,1.73,3.16,2.36,'143535',0.14)
    m.box(x,y,2.55,1.95,3.38,0.45,'164d47',0.09)
    m.box(x,y,2.86,2.06,3.52,0.18,BRASS,0.14)
    m.box(x,y,2.99,1.89,3.41,0.12,INK,0.08)
    for end in (-1,1):
        wall=Wall((x-0.9*end,y-1.59*end),(x+0.9*end,y-1.59*end))
        wall.panel(m,0.13,1.67,0.28,2.27,'d5b281')
        wall.panel(m,0.19,1.61,0.35,2.21,'66282b',0.11)
        star(light,wall,0.9,0.12,1.61,0.57,GOLD)
        wall.label(light,'INDY',0.9,0.13,0.77,1.27,CREAM)
        wall.label(light,'NEWS',0.9,0.18,2.56,1.25,'fbdb94')
    face=Wall((x+side*0.87,y-side*1.5),(x+side*0.87,y+side*1.5))
    face.label(light,'PRESS',1.5,0.15,2.56,1.94,'fbe8ad')
    for j in range(3):
        h=0.6+0.54*j
        face.box(m,1.5,0.08,h,3.1,0.48,0.11,'89603a')
        for i in range(8):
            u=0.1+0.35*i
            face.panel(m,u,u+0.31,h+0.04,h+0.46,PAPER[(i+j*3)%5],0.18)
            face.panel(m,u+0.03,u+0.29,h+0.35,h+0.41,INK,0.19)
            face.panel(m,u+0.04,u+0.23,h+0.13,h+0.3,'ebdbb5',0.19)


def bench(layers,x,y,side):
    m=layers('Streetscape')
    for v in (-0.79,0.79):
        m.box(x,y+v,0.29,0.57,0.09,0.66,INK)
        m.box(x+0.25*side,y+v,0.73,0.085,0.1,0.76,INK)
    for i in range(5):
        m.box(x+side*(0.24-0.12*i),y,0.52,0.105,2.1,0.095,'83422b')
    for i in range(3):
        m.box(x+side*0.29,y,0.74+i*0.134,0.12,2.1,0.109,'9c542c')
    layers('Ground').face(rect(x,y,0.017,0.92,2.28,0.16),'756b5c')


def axis(z):
    return -2.82-(z-103)*0.029


def pavement(layers):
    paving=layers('Ground')
    rng=Random(340403990)
    # Sidewalk furniture stays beyond the through route at +/- 7.2 metres.
    for side in (-1,1):
        for start,end in [(69,99),(107,152)]:
            a,b=(axis(start),-start),(axis(end),-end)
            segment(paving,a,b,7.22,-0.019,'898475',side*9.74)
            segment(paving,a,b,0.29,0.026,'dbccaf',side*6.3)
            for i in range(end-start):
                z=start+i+0.5
                x=axis(z)
                for j in range(4):
                    paving.face(rect(x+side*(7.19+j*1.73),-z,-0.011,1.71,0.98,angle=-0.029),
                                rng.choice(['bcb29c','b7b2a2','a79d8e','bcb7a9']))
                for row in range(2):
                    for k in range(4):
                        p=z-0.375+0.25*k+0.12*row
                        paving.face(rect(axis(p)+side*(8.06+row*0.16),-p,0.002,0.151,0.232,angle=-0.029),
                                    rng.choice(['984b37','a85e43','a75937','8d3e2a']))
                if i%12==1:
                    u=x+side*5.74
                    paving.face(rect(u,-z,0.035,0.43,0.97,angle=-0.029),'384343')
                    for bar in range(7):
                        paving.face(rect(u,-z-0.39+bar*0.13,0.041,0.42,0.04,angle=-0.029),'6c7573')
    for z in [74,91,116,138]:
        for side in (-1,1):
            post(layers,axis(z)+side*8.4,-z,-side,int(z)+(side+1)//2)
        if z!=138:
            festoon(layers,(axis(z)-8.4,-z),(axis(z)+8.4,-z),6.7,z)
    newsstand(layers,axis(121)-10.6,-121,1)
    newsstand(layers,axis(81)+10.6,-81,-1)
    vendor(layers,axis(111)+10.3,-111,RED)
    vendor(layers,axis(85)-10.3,-85,TEAL)
    for z,side in [(109,-1),(126,-1),(94,1),(124,1),(136,1),(143,-1)]:
        bench(layers,axis(z)+side*9.5,-z,side)
    for z,side in [(88,-1),(97,1),(135,-1),(115,1)]:
        x=axis(z)+9.2*side
        for i in range(3):
            m=layers('Streetscape')
            m.box(x,-z+i*0.62,0.68,0.56,0.55,1.34,[TEAL,RED,'cc8820'][i])
            m.box(x,-z+i*0.62,1.36,0.59,0.6,0.11,INK)
            m.box(x-side*0.296,-z+i*0.62,0.99,0.047,0.43,0.43,CREAM)


def brick(m, wall, start, end, top, variant):
    tones=['813929','a64f31','7b3227','97432c','ae6244','94402a']
    wall.panel(m,start,end,4.05,top,tones[variant%6],0.315)
    for j in range(int((top-4.05)*4)):
        h=4.08+j*0.25
        if j%2==0:
            wall.panel(m,start,end,h,h+0.022,'bb8767',0.322)
        for k in range(2):
            u=start+(end-start-0.69)*((j*0.214+k*0.54)%1)
            wall.panel(m,u,u+0.61,h+0.027,h+0.238,tones[(k+j)%6],0.325)


def mural(layers,wall):
    paint = layers('Streetscape')
    d=wall.d
    wall.panel(paint,0,d,4.4,13.75,'0e4046',0.41)
    for i in range(17):
        a=tau*i/17
        pts=[]
        for t,r in [(a,0.24),(a,1),(a+0.275,1),(a+0.275,0.24)]:
            pts.append((*wall.at(d*(0.5+cos(t)*0.49*r),0.44),9.15+sin(t)*r*4.4))
        paint.face(pts,[GOLD,'ff6939','56b6a8','f4d08b'][i%4])
    mid=d/2
    circle(paint,wall,mid,0.48,9.15,3.28,'e8c87b')
    circle(paint,wall,mid,0.49,9.15,3.04,'a02f27')
    star(paint,wall,mid,0.51,9.15,2.74,'ffcf7f')
    wall.panel(paint,mid-5,mid+5,8.04,10.2,'172f3d',0.58)
    wall.label(layers('Fixtures'),'CIRCLE CITY',mid,0.61,9.14,8.66,CREAM)


def shop(layers, wall, name, variant):
    m=layers('Streetscape')
    glass=layers('Windows')
    d=wall.d
    center=d/2
    accent=PALETTE[variant%len(PALETTE)]
    brick(m,wall,0,d,12.66,variant)
    wall.panel(m,0,d,0,4.08,'37251c',0.33)
    wall.box(m,center,0.46,12.66,d,0.84,0.36,'d7bc8d')
    wall.box(m,center,0.5,8.92,d,0.72,0.21,'57342b')
    bays=max(2,round(d/3.6))
    for i in range(bays):
        u=d*(i+0.5)/bays
        a,b=u-d/(2*bays)+0.25,u+d/(2*bays)-0.25
        wall.panel(glass,a,b,0.46,3.62,'385258',0.4)
        for level in (6.11,9.39):
            wall.panel(m,a-0.096,b+0.096,level-0.12,level+2.76,'d9b286',0.38)
            wall.panel(glass,a,b,level,level+2.59,'3d5b6a',0.4)
            wall.panel(m,u-0.055,u+0.055,level,level+2.59,'342922',0.46)
            wall.panel(m,a,b,level+1.61,level+1.73,'4a3731',0.46)
            wall.box(m,u,0.5,level-0.19,b-a+0.42,0.65,0.2,'e1ba8f')
        wall.panel(m,a,b,1.18,1.25,BRASS,0.42)
        wall.panel(m,a,b,2.8,2.91,BRASS,0.42)
        wall.box(m,a-0.22,0.47,1.91,0.32,0.49,3.92,accent)
    wall.box(m,center,0.66,4.87,d,1.14,1.7,accent)
    wall.panel(m,0.14,d-0.14,4.2,5.56,INK,1.26)
    wall.label(layers('Neon'),name,center,1.3,4.88,min(d-1.1,len(name)*0.87),CREAM)
    for h in (4.13,5.67):
        wall.panel(m,0,d,h,h+0.075,BRASS,1.29)
    n=int(d/0.41)
    for i in range(n):
        a,b=(i*d/n,(i+1)*d/n)
        color=accent if i%3 else 'f4dba7'
        double(m,[(*wall.at(a,0.36),4.06),(*wall.at(a,2.06),3.33),
                  (*wall.at(b,2.06),3.33),(*wall.at(b,0.36),4.06)],color)
        wall.panel(m,a,b,3.04,3.33,color,2.06)
    wall.panel(m,0,d,3.02,3.1,accent,2.08)


def cafe(layers,x,y,seed):
    m=layers('Streetscape')
    umbrella(layers,x,y,PALETTE[seed%6])
    pillar(m,x,y,0.78,0.87,0.58,'814432',12)
    for j in range(3):
        a=tau*j/3
        px,py=x+0.92*cos(a),y+0.92*sin(a)
        m.box(px,py,0.48,0.49,0.49,0.09,TEAL,angle=a)
        m.box(px+0.23*cos(a),py+0.23*sin(a),0.74,0.065,0.47,0.47,TEAL,angle=a)
        for side in (-1,1):
            m.box(px+0.15*sin(a)*side,py-0.15*cos(a)*side,0.24,0.36,0.047,0.48,INK,angle=a)
    layers('Ground').face(rect(x,y,-0.027,2.8,2.72,0.47),'847668')


def frontages(layers,area):
    names=['PORK AUTHORITY','PIE SQUARED','VINYL','BUTTON CLUB','SWITCHYARD',
           'GRIND','SUGAR CREAM','GREASY NOODLE','CIRCLE CAFE','TENDERLOIN','THE RIBBON']
    count=0
    for building in BLOCKS:
        for edge,(a,b) in enumerate(edges(polygon(building['points']))):
            if (building['id'],edge) in SHOP_FRONTS:
                continue
            wall=Wall(a,b)
            if wall.d<8 or building['height']<13: continue
            x,y=wall.at(wall.d/2)
            z=-y
            r=hypot(x,y)
            circle_face=68<r<83 and (wall.v*x-wall.u*y)<-0.74*r
            if area=='parade':
                if not circle_face: continue
            else:
                if circle_face: continue
                radial=abs(x)<23 and (z< -78 or 176<z<313) and wall.v*(x+z*0.03)<-6
                market=abs(y)<22 and abs(x)>74 and -wall.u*y<-6
                washington=abs(x)<112 and abs(z-163)<28 and wall.u*(z-163)<-8
                court=abs(x)>27 and abs(x)<102 and abs(z-103)<6 and wall.u*(z-103)<0
                if not (radial or market or washington or court):continue
            if wall.d>21 and count%3==1:
                mural(layers,wall)
            else:
                n=max(1,round(wall.d/15))
                for j in range(n):
                    f=Wall(wall.at(j*wall.d/n),wall.at((j+1)*wall.d/n))
                    shop(layers,f,names[(count+j*2)%len(names)],count+j)
            count+=1


def parade(layers):
    pavement(layers)
    frontages(layers,'parade')
    for i in range(24):
        t=tau*(i+0.5)/24
        if min(abs(cos(t)),abs(sin(t)))<0.21:continue
        x,y=68.75*cos(t),68.75*sin(t)
        post(layers,x,y,1 if x>0 else -1,i)
    for i,(x,y) in enumerate([(-22,-67),(-26,-65),(21,-68),(25,-66),
                              (67,-23),(65,-27),(64,30),(68,24),(-68,23)]):
        cafe(layers,x,y,i)


def market(layers):
    frontages(layers,'market')
    for x,y in [(-10,117),(16,134),(-14,-197),(5,-209),(-52,-149),(49,-149)]:
        newsstand(layers,x,y,1 if x<0 else -1)
    for z in (-126,-183,198,222):
        x=-0.03*z
        for sign in (-1,1):
            post(layers,x+11.4*sign,-z,sign,z)
        festoon(layers,(x-11.4,-z),(x+11.4,-z),6.7,z)


def build():
    for key,draw in [('parade',parade),('market',market)]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        batch=Batch()
        draw(batch.at())
        batch.finish()
        result=bpy.ops.export_scene.gltf(filepath=str(CACHE/(key+'.glb')),export_format='GLB',
            export_yup=True,export_cameras=False,export_lights=False,export_apply=True,
            export_vertex_color='ACTIVE',export_extras=False,export_animations=False)
        if 'FINISHED' not in result:
            raise RuntimeError('Failed to export '+key)


if __name__=='__main__':
    build()
