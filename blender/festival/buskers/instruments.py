"""Hand-built backline, including a compact electric organ with 49 keys."""

from math import cos, sin, tau

INK = "181927"
CHROME = "c5d8df"
IRON = "546171"
GOLD = "df9b38"
IVORY = "fff2cf"


def tripod(m, x, y, height, span=.22):
    m.lathe(x,y,[(.059,.014),(height,.014)], CHROME,6)
    m.lathe(x,y,[(.127,.025),(.182,.025)], IRON,6)
    for i in range(3):
        a = tau*i/3+.42
        foot = (x+cos(a)*span,y+sin(a)*span,.019)
        m.rod((x,y,.153),foot,.011,CHROME,5)
        m.box(*foot,.047,.03,.03,INK,angle=a)


def microphone(m, x, y, pivot, tip):
    tripod(m,x,y,pivot,.163)
    a,b,c = tip
    shaft = (x+.32*(x-a), y+.32*(y-b), pivot+.32*(pivot-c))
    m.rod(shaft,tip,.011,IRON,6)
    m.oval(x,y,pivot,.033,.032,.039,INK,7,3)
    m.rod((a,b-.108,c-.024),tip,.018,INK,8,end=.024)
    m.rod((a,b-.014,c-.004),tip,.026,m.accent,8)
    m.oval(a,b+.031,c+.004,.035,.046,.035,CHROME,10,5)
    m.rod((a,b+.024,c+.004),(a,b+.036,c+.004),.036,IRON,10)
    m.line([(a,b-.106,c-.024),(a,b-.132,c-.074),(x,y,pivot-.046),
            (x+.038,y,.5),(x,y,.016),(x*.65,.76,.016)],.007,INK)


def drums(m):
    m.lathe(0,.515,[(.005,.172),(.06,.055),(.53,.031)],IRON,8)
    m.lathe(0,.515,[(.50,.19),(.58,.185)],INK,14)
    m.box(-.204,.097,.014,.126,.287,.021,IRON,.021)
    m.rod((-.21,.018,.038),(-.144,-.021,.24),.01,CHROME)
    m.oval(-.144,-.021,.24,.027,.024,.031,IVORY,8,4)
    # Kick with tension rods, two hoops, and a painted sunrise head.
    m.rod((0,-.53,.322),(0,-.044,.322),.30,m.main,24)
    for y in (-.534,-.065):
        m.rod((0,y,.322),(0,y+.026,.322),.317,CHROME,24)
    for i in range(10):
        t = tau*i/10
        u,z = .302*cos(t),.322+.302*sin(t)
        m.rod((u,-.524,z),(u,-.055,z),.008,IRON,5)
        m.rod((u,-.548,z),(u,-.438,z),.014,CHROME,5)
    m.disk(0,-.538,.322,.289,.289,INK,24)
    m.disk(0,-.541,.322,.268,.268,IVORY,24)
    m.disk(0,-.544,.322,.154,.154,m.accent,24)
    for i in range(9):
        t = (i+.5)*tau/18
        m.patch(-.547,[(r*cos(a),.322+r*sin(a))
                       for a,r in [(t-.096,.167),(t,.244),(t+.096,.167)]],GOLD)
    for i in range(4):
        r = .226-i*.028
        z = .285-i*.036
        m.patch(-.547,[(-r,z),(r,z),(r,z+.019),(-r,z+.019)],m.main)
    for s in (-1,1):
        m.rod((s*.248,-.38,.302),(s*.36,-.423,.012),.014,CHROME)
    # Rack toms, floor tom, snare.
    for u,v,z,r,h in [(-.175,-.209,.738,.143,.18),(.17,-.196,.724,.157,.18),
                      (-.463,.083,.529,.206,.316),(.354,.111,.667,.176,.105)]:
        if abs(u) < .30:
            m.rod((u,-.192,.694),(0,-.122,.515),.025,IRON)
        else:
            tripod(m,u,v,z-.03,.147)
        m.lathe(u,v,[(z-h/2,r),(z+h/2,r)],m.main,16)
        for a in (-1,1):
            m.lathe(u,v,[(z+a*h/2-.013,r+.009),(z+a*h/2+.013,r+.009)],CHROME,16)
        m.lathe(u,v,[(z-.012,r+.002),(z+.01,r+.002)],m.trim,16)
        m.lathe(u,v,[(z+h/2+.012,r-.009),(z+h/2+.016,r-.009)],IVORY,16)
        for j in range(6):
            t = tau*j/6
            m.lathe(u+r*cos(t),v+r*sin(t),[(z-h/2,.011),(z+h/2,.011)],IRON,5)
    # Distinct cymbal silhouettes. Paired hi-hat and a larger raised ride.
    for x,y,h,r,hat in [(-.665,-.15,1.074,.232,False),
                        (.637,-.093,.937,.182,True),(.448,-.414,1.194,.212,False)]:
        tripod(m,x,y,h+.064)
        for z in ([h-.051,h] if hat else [h]):
            m.lathe(x,y,[(z,r),(z+.011,r),(z+.036,r*.34),(z+.062,r*.17)],"f2b745",20)
            m.lathe(x,y,[(z+.061,.032),(z+.086,.026)],INK,8)
    microphone(m,-.708,.344,1.038,(-.086,.219,1.245))


def organ(m):
    # Double-X support with rubber feet.
    for s in (-1,1):
        for y in (-.298,-.063):
            m.rod((s*.423,y,.033),(-s*.405,y,.857),.024,INK,8)
        for z in (.034,.821):
            m.rod((s*.421,-.41,z),(s*.421,.073,z),.024,IRON)
            for y in (-.41,.04):
                m.rod((s*.421,y,z),(s*.421,y+.048,z),.032,INK)
    m.rod((0,-.335,.447),(0,-.024,.447),.059,m.trim,10)
    m.box(0,-.176,.884,1.257,.426,.116,INK,.038)
    m.box(0,-.287,.948,1.265,.216,.148,m.accent,.029)
    m.box(0,-.29,1.026,1.265,.218,.012,IVORY,.027)
    m.box(0,-.398,.927,1.10,.012,.061,INK)
    for s in (-1,1):
        m.box(s*.60,-.18,.925,.089,.445,.205,"8c4130",.013)
        m.box(s*.604,-.18,1.027,.09,.438,.014,"efaa66",.014)
    for j in range(29):
        x = (j-14)*.036
        m.box(x,-.056,.955,.033,.228,.029,IVORY,.004)
        if j<28 and j%7 not in (2,6):
            m.box(x+.018,-.106,.982,.021,.131,.032,INK,.004)
    # Stop tabs, frequency knobs, front grille, status lamps.
    for i in range(12):
        m.box(-.425+i*.046,-.254,1.042,.034,.083,.031,
              [INK,m.main,m.trim,INK][(i//3)%4],.005)
    for i in range(5):
        x = .22+i*.066
        m.lathe(x,-.263,[(1.028,.024),(1.075,.021)],INK,8)
        m.box(x,-.25,1.077,.006,.021,.006,IVORY)
    for i in range(34):
        m.box((i-16.5)*.029,-.406,.927,.009,.005,.044,IRON)
    for i in range(4):
        m.disk((i-1.5)*.055,-.412,.927,.017,.017,m.trim if i==3 else IVORY,8)
    m.line([(-.58,-.305,.886),(-.683,-.224,.655),(-.59,-.125,.019),
            (-.496,.023,.019),(-.774,.308,.019),(-.994,.20,.019)],.009,INK)
    microphone(m,.73,-.344,1.249,(.047,.016,1.56))


def speaker(m, side):
    m.box(0,0,.396,.526,.396,.765,INK,.035)
    m.box(0,-.2,.414,.48,.019,.665,"4c4150")
    m.box(0,-.211,.694,.466,.024,.09,m.main)
    for i in range(6):
        x = (i-2.5)*.062
        m.rod((x,-.22,.696),(x,-.249,.696),.017,CHROME if i<5 else m.trim)
    for z,r in [(.274,.182),(.548,.079)]:
        for i,(f,c) in enumerate([(1,INK),(.90,IRON),(.79,"302837"),(.34,INK),(.19,"aca49b")]):
            m.disk(0,-.216-.002*i,z,r*f,r*f,c,16)
    for i in range(14):
        m.box(0,-.227,.108+.039*i,.446,.005,.006,"6d6366")
    for s in (-1,1):
        for z in (.044,.75):
            m.box(s*.232,0,z,.076,.426,.073,IRON,.024)
        m.box(s*.087,0,.802,.022,.048,.073,CHROME)
    m.box(0,0,.838,.19,.049,.033,"492b32",.014)
    m.line([(0,.203,.586),(-.11,.32,.226),(-.19,.29,.024),
            (-.22,.606,.024),(-side*.64,.593,.024)],.011,INK)


def case(m):
    # Shaped clamshell, pale binding, plush lining, combed foam and a hinged lid.
    contour = [(-.612,-.046),(-.549,-.152),(-.397,-.191),(-.242,-.11),
               (-.128,-.145),(.02,-.129),(.12,-.072),(.548,-.065),
               (.61,-.032),(.61,.069),(.091,.092),(-.033,.162),(-.159,.153),
               (-.272,.113),(-.401,.19),(-.537,.153),(-.612,.064)]
    for lid in (False,True):
        def ring(f, h):
            if lid:
                return [(u*f,.189+(v*f+.19)*.28-h,.11+(v*f+.19)*.96+h*.28) for u,v in contour]
            return [(u*f,v*f,h) for u,v in contour]
        m.face(ring(.966,.009)[::-1],"653633")
        m.loft([ring(.966,.009),ring(1,.052),ring(1,.076)],"653633",False)
        m.loft([ring(1.002,.076),ring(1.002,.091)],GOLD,False)
        m.loft([ring(1.002,.091),ring(.941,.091),ring(.884,.056)],"93244a",False)
        m.face(ring(.884,.056),"e94e68")
    for i,(x,y,a) in enumerate([(-.445,.015,.54),(-.361,-.026,-.13),
                                 (-.188,.021,-.42),(-.009,-.016,.32),(.161,.008,-.136)]):
        with m.place(x,y,.059+i*.0018,a):
            m.box(0,0,0,.131,.059,.002,"b4e2ad")
            m.lathe(0,0,[(.001,.017),(.002,.017)],"458765",8)
    for i in range(8):
        x = .321+.173*cos(i*2.4)
        m.lathe(x,.026*sin(i*2.4),[(.057,.015),(.062,.015)],m.trim,8)
    m.line([(-.225,-.13,.059),(-.202,-.209,.059),(-.024,-.209,.059),(.001,-.13,.059)],.012,INK)
    for x, y, z in [(-.45,.165,.13),(.34,.082,.217)]:
        m.rod((x,y,.063),(x,.18,z),.021,CHROME,6)
    for x, z, r, c in [(-.403,.294,.09,m.trim),(-.177,.265,.044,IVORY)]:
        y = .133+(z-.12568)*.28/.96
        m.rod((x,y+.004,z-.001),(x,y-.004,z+.001),r,c,14)
