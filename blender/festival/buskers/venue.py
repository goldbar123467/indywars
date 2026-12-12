"""Painted traveling banner, weighted pennant poles and woven stage rug."""

from math import cos, sin, tau

INK = "192136"
MILK = "fff1c8"

# Hand-lettered condensed capitals, horizontal strokes defined as closed paths.
TYPE = {
    "H": [[(0,0),(1,0),(1,2),(2.3,2),(2.3,0),(3.3,0),(3.3,5),(2.3,5),
           (2.3,3),(1,3),(1,5),(0,5)]],
    "I": [[(0,0),(3.2,0),(3.2,1),(2.1,1),(2.1,4),(3.2,4),(3.2,5),
           (0,5),(0,4),(1.1,4),(1.1,1),(0,1)]],
    "A": [[(0,0),(1,0),(1.6,4.2),(2.2,0),(3.3,0),(2.42,5),(.88,5)],
          [(.75,1),(2.6,1),(2.6,2),(.75,2)]],
    "L": [[(0,0),(3.1,0),(3.1,1),(1.1,1),(1.1,5),(0,5)]],
    "F": [[(0,0),(1.1,0),(1.1,2),(2.8,2),(2.8,3),(1.1,3),(1.1,4),(3.2,4),(3.2,5),(0,5)]],
    "S": [[(0,0),(2.65,0),(3.3,.65),(3.3,2.42),(2.7,3),(1,3),(1,4),(3.2,4),
           (3.2,5),(.65,5),(0,4.35),(0,2.62),(.65,2),(2.25,2),(2.25,1),(0,1)]],
    "T": [[(1.1,0),(2.2,0),(2.2,4),(3.3,4),(3.3,5),(0,5),(0,4),(1.1,4)]],
    "E": [[(0,0),(3.25,0),(3.25,1),(1.05,1),(1.05,2),(2.82,2),(2.82,3),
           (1.05,3),(1.05,4),(3.25,4),(3.25,5),(0,5)]],
    "P": [[(0,0),(1.05,0),(1.05,5),(0,5)],[(1.05,4),(2.17,4),(2.17,2.8),
           (1.05,2.8),(1.05,1.8),(2.65,1.8),(3.3,2.45),(3.3,4.35),(2.65,5),(1.05,5)]],
}


def tip_label(m):
    # Lean the lettering to match the felt panel of the open case.
    for i, letter in enumerate("TIPS"):
        for path in TYPE[letter]:
            m.face([(.105+i*.106+.024*u,.168+.00525*v,.257+.018*v) for u,v in path],MILK)
    # Beamed eighth notes on the circular sticker.
    def sticker(path):
        m.face([(x,.125+(z-.12568)*.28/.96,z) for x,z in path],INK)
    for x,z in [(-.442,.262),(-.379,.274)]:
        sticker([(x+.019*cos(i*tau/10),z+.015*sin(i*tau/10)) for i in range(10)])
        sticker([(x+.008,z),(x+.02,z),(x+.02,z+.07),(x+.008,z+.07)])
    sticker([(-.434,.317),(-.36,.329),(-.36,.348),(-.434,.336)])


def pennant_sign(m):
    for depth, color, offset in ((-.015, INK, .026), (-.022, MILK, 0)):
        for i, letter in enumerate("HALFSTEP"):
            x = (i-3.5)*.238+(-.147 if i<4 else -.053)
            for path in TYPE[letter]:
                m.patch(depth, [(x+.06*u+.009*v+offset, 2.216+.061*v-offset)
                                for u,v in path], color)
    # A half sun over a horizon, repeated on the kick drum and tip case.
    for side in (-1, 1):
        x = side*1.217
        m.disk(x,-.016,2.38,.112,.112,m.trim,24)
        for i in range(3):
            m.box(x,-.019,2.298+.032*i,.247,.006,.014,m.main)
        for i in range(5):
            t = (i+1)*tau/12
            m.patch(-.02, [(x+cos(a)*r,2.38+sin(a)*r)
                            for a,r in [(t-.12,.13),(t,.188),(t+.12,.13)]], MILK)


def bandstand(m, w: float, key: str):
    # The skirt closes the gap to the visual ground beneath the collision plane.
    bottom = -.081 if key == "circle" else -.355
    m.box(0, 0, (bottom-.027)/2, 2*w+.06, 2.78, -.027-bottom, INK, .062)
    if key != "circle":
        for i in range(36):
            for row in range(2):
                if (i + row) % 2:
                    m.box((i-17.5)*.088,-1.391,-.113-row*.088,.088,.006,.088,m.main)
    m.box(0, 0, -.024, 2*w+.08, 2.8, .024, "be7d4e", .062)
    m.box(0, 0, -.008, 2*w, 2.755, .016, "4b233d", .035)
    for s in (-1, 1):
        for d, width, color in ((.035,.029,m.accent),(.072,.012,m.trim),(.18,.023,m.main)):
            m.box(0,s*(1.36-d),.002,2*(w-d),width,.003,color)
            m.box(s*(w-d),0,.002,width,2*(1.36-d)-width,.003,color)
        count = round(2*w/.18)
        for j in range(count):
            x, y = (j-(count-1)/2)*.178, 1.238*s
            m.face([(x+u,y+v,.004) for u,v in ((-.071,0),(0,-.034),(.071,0),(0,.034))],
                   m.trim if j%2 else MILK)
        # Weighted upright with a telescoping brass collar and wooden finial.
        x = s*(w-.19)
        m.lathe(x, .945, [(.002,.18),(.075,.18),(.12,.095)], INK, 10)
        m.lathe(x, .945, [(.08,.033),(3.13,.026)], "815139", 8)
        for z in (.12,1.52,2.09,2.65,3.12):
            m.lathe(x,.945,[(z,.043),(z+.048,.043)], m.trim, 8)
        m.oval(x,.945,3.204,.065,.065,.068,m.accent)
        for z in (2.11,2.64):
            m.rod((x,.945,z),(1.34*s,.945,z),.014,INK)
    # Double-sided sign with an inset stripe and luggage-style corner rivets.
    with m.place(0,.94):
        m.box(0,0,2.37,2.80,.024,.601,m.main)
        for h in (2.108,2.634):
            m.box(0,0,h,2.79,.029,.025,m.trim)
            for side in (-1,1):
                m.disk(side*1.35,-.019,h,.018,.018,INK,8)
        pennant_sign(m)
        with m.place(angle=tau/2):
            pennant_sign(m)
    # Sagged cord and folded fabric cut into alternating swallowtails and points.
    n = 17 if key=="circle" else 11
    def cord(u):
        return ((2*u-1)*(w-.19),.93,3.15-.836*u*(1-u))
    for j in range(n):
        m.rod(cord(j/n),cord((j+1)/n),.011,INK,5)
        a,b = cord((j+.095)/n), cord((j+.905)/n)
        x,y,z = cord((j+.5)/n)
        color = (m.trim,m.accent,MILK,m.main)[j%4]
        point = x+.021, y-.042, z-(.144 if j%3==1 else .228)
        ends = [a,(a[0]+.015,y-.03,z-.225),point,
                (b[0]+.028,y-.03,z-.23),b] if j%3==1 else [a,point,b]
        for face in (ends,ends[::-1]):
            m.face(face,color)
        m.oval(a[0]-.024,y,z-.039,.022,.022,.034,"ffe093",6,3)
