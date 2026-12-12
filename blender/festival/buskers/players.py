"""Two original performers, sculpted in playing poses around the instrument heights."""

from math import cos, sin, tau

INK = "1a1828"
PEARL = "fff5d8"
COPPER = "9f4b33"
AMBER = "d77a47"
INDIGO = "303755"
HAIR = "321e2b"
BRASS = "ffc545"


def sneaker(m, x, y, angle, color):
    with m.place(x,y,.006,angle):
        m.box(0,-.051,.019,.137,.273,.038,PEARL,.042)
        m.profile([(0,-.048,.032,.073,.143),(0,-.049,.075,.069,.129),
                   (0,.002,.127,.058,.081),(0,.004,.165,.056,.057)],color)
        m.oval(0,-.135,.057,.061,.051,.039,PEARL,10,4)
        for j in range(3):
            m.box(0,-.108+j*.019,.091+j*.011,.076,.011,.008,PEARL)
        m.lathe(0,0,[(.145,.053),(.207,.05)],PEARL,9)
        m.lathe(0,0,[(.156,.055),(.169,.054)],color,9)


def face(m, skin, singer):
    # Origin is the cheek line. Taper the chin, flatten the temples and build
    # the nose out from the bridge instead of painting the whole face flat.
    m.profile([(0,-.029,-.143,.057,.065),(0,-.016,-.113,.095,.097),
               (0,-.004,-.046,.125,.123),(0,.003,.04,.13,.13),
               (0,.012,.104,.108,.114),(0,.016,.137,.069,.073)], skin, 16)
    m.profile([(0,-.127,-.052,.02,.016),(0,-.139,-.033,.026,.019),
               (0,-.124,.004,.011,.012)],"b05b40" if singer else "d47244",8)
    for s in (-1,1):
        m.oval(s*.124,.005,-.032,.022,.03,.042,skin,8,5)
        if singer:
            pts = [(s*(.131+.029*cos(i*tau/12)),-.023,-.095+.04*sin(i*tau/12)) for i in range(13)]
            m.line(pts,.0057,BRASS)
        with m.place(s*.056,-.12,.005,s*.31):
            if singer:
                m.oval(0,-.009,0,.054,.017,.049,BRASS,12,5)
                m.oval(0,-.016,0,.047,.018,.04,INK,12,5)
                m.patch(-.035,[(-.027,.003),(-.019,-.001),(.003,.024),(-.007,.026)],"c4ebde")
            else:
                m.line([(-.026,-.005,-.004),(0,-.009,.005),(.025,-.005,-.004)],.0065,INK)
                m.rod((-.033,-.007,.036-s*.008),(.034,-.006,.036+s*.008),.009,HAIR)
        if singer:
            m.rod((s*.093,-.121,.023),(s*.132,.012,.008),.0066,BRASS)
    if singer:
        m.rod((-.014,-.143,.009),(.014,-.143,.009),.007,BRASS)
        m.oval(0,-.118,-.082,.042,.012,.027,"741c35",12,4)
        m.disk(0,-.131,-.081,.03,.016,INK)
        m.oval(0,-.132,-.075,.026,.003,.005,PEARL,8,3)
    else:
        m.oval(0,-.121,-.078,.051,.009,.023,"6c3130",12,4)
        m.oval(0,-.129,-.074,.041,.009,.015,PEARL,12,4)
        # Soft beard around the jaw with sideburns and a small goatee.
        m.profile([(0,-.026,-.156,.038,.054),(0,-.027,-.139,.083,.082),
                   (0,-.011,-.099,.114,.102)],HAIR)
        for s in (-1,1):
            m.rod((s*.113,-.032,.019),(s*.079,-.064,-.124),.018,HAIR)


def head(m, x, y, z, singer):
    with m.place(x,y,z,.145 if singer else -.135):
        face(m,COPPER if singer else AMBER,singer)
        if singer:
            m.oval(0,.06,.09,.167,.158,.137,HAIR,14,6)
            # Two textured puffs split by a bright scarf.
            for s in (-1,1):
                m.oval(s*.124,.073,.186,.111,.113,.116,HAIR)
                for i in range(8):
                    t = i*tau/8
                    m.oval(s*.13+.078*cos(t),.046,.185+.077*sin(t),
                           .055,.087,.062,"492735" if i%3==1 else HAIR,8,4)
                for i in range(3):
                    m.oval(s*(.117-i*.004),-.046,.062-i*.035,.026,.026,.034,HAIR,7,4)
            m.profile([(0,.015,.056,.151,.153),(0,.017,.087,.162,.164),
                       (0,.024,.117,.167,.15)],m.accent,16)
            m.oval(.065,-.139,.091,.036,.031,.03,m.trim)
            for s in (-1,1):
                m.rod((.065,-.143,.091),(.063+s*.068,-.163,.142+s*.026),.014,m.accent,6,end=.031)
        else:
            m.profile([(0,.016,.047,.147,.144),(0,.016,.133,.138,.132),
                       (.026,.041,.193,.102,.091),(.057,.049,.226,.047,.039)],m.trim,16)
            m.lathe(0,.014,[(.046,.155),(.096,.156)],m.accent,16)
            for i in range(18):
                m.lathe(.153*cos(i*tau/18),.014+.153*sin(i*tau/18),[(.047,.007),(.093,.007)],m.accent,5)
            m.box(.033,-.141,.072,.043,.011,.041,PEARL,.004)
            # Over-ear monitors, an arched band and turned brass ear caps.
            m.line([(.161*cos(i*tau/20),.041,-.009+.266*sin(i*tau/20))
                    for i in range(11)],.017,INK)
            for s in (-1,1):
                m.rod((s*.122,.014,-.018),(s*.175,.014,-.018),.072,INK,12)
                m.rod((s*.175,.014,-.018),(s*.186,.014,-.018),.05,BRASS,12)


def arm(m, shoulder, elbow, wrist, color, skin):
    m.oval(*shoulder,.074,.079,.082,color)
    m.rod(shoulder,elbow,.077,color,10,end=.056)
    m.oval(*elbow,.058,.057,.063,color,9)
    m.rod(elbow,wrist,.052,skin,10,end=.034)
    def at(u):
        return tuple(a+(b-a)*u for a,b in zip(elbow,wrist))
    m.rod(at(.02),at(.22),.063,PEARL,10,end=.059)
    m.rod(at(.09),at(.14),.063,m.accent,10)
    m.rod(at(.80),at(.89),.045,BRASS,9)


def drummer(m):
    for s in (-1,1):
        # Seated, knees spread to clear the snare and feet on separate pedals.
        ankle_x = -.206 if s<0 else .535
        knee = (s*.245,.225,.542)
        m.rod((s*.084,.51,.632),knee,.108,INDIGO,10,end=.081)
        m.oval(*knee,.088,.085,.083,INDIGO)
        m.rod(knee,(ankle_x,.126,.168),.079,INDIGO,10,end=.056)
        sneaker(m,ankle_x,.126,s*.14,m.accent)
    m.oval(0,.516,.649,.197,.164,.11,INDIGO)
    m.profile([(0,.515,.666,.176,.131),(0,.498,.779,.144,.126),
               (0,.45,1.002,.193,.144),(0,.425,1.10,.199,.127),
               (0,.432,1.155,.1,.085)],m.main)
    m.rod((0,.43,1.106),(0,.397,1.255),.067,AMBER,10)
    m.lathe(0,.43,[(1.124,.102),(1.16,.096)],INK)
    for i in range(3):
        m.box(0,.305-.011*i,.939+.043*i,.228-.046*i,.015,.025,
              [m.trim,PEARL,m.accent][i],.005)
    head(m,0,.386,1.335,False)
    for s in (-1,1):
        wrist = (-.349,.128,.921) if s<0 else (.248,.123,.987)
        arm(m,(s*.187,.434,1.058),(s*.302,.321,.873),wrist,m.main,AMBER)
        x,y,z = wrist
        m.oval(x,y-.042,z,.046,.063,.049,AMBER)
        tip = (-.488,-.03,.716) if s<0 else (.57,-.127,1.25)
        b = (x,y-.043,z)
        tail = tuple(v+.235*(v-w) for v,w in zip(b,tip))
        m.rod(tail,tip,.011,"ffd38f",7,end=.007)
        m.oval(*tip,.012,.014,.014,PEARL,7,3)
        for k in range(3):
            m.oval(x+s*.032,y-.061+k*.017,z-.003,.017,.014,.032,AMBER,6,3)


def keys(m):
    for s in (-1,1):
        ankle = (.229,.352) if s>0 else (-.238,.204)
        knee = (s*.132,.195+.069*s,.55)
        m.rod((s*.108,.38,.93),knee,.115,INDIGO,12,end=.088)
        m.oval(*knee,.088,.09,.086,INDIGO)
        m.rod(knee,(*ankle,.189),.081,INDIGO,10,end=.065)
        m.lathe(*ankle,[(.18,.069),(.236,.075)],"4d5f85",10)
        sneaker(m,*ankle,.26*s,m.main)
    m.oval(0,.367,.962,.219,.145,.151,INDIGO,14,5)
    m.profile([(0,.348,1,.194,.129),(-.012,.327,1.122,.157,.11),
               (-.018,.272,1.277,.183,.145),(-.008,.25,1.393,.205,.121),
               (0,.24,1.451,.093,.079)],m.trim)
    m.rod((0,.236,1.39),(0,.217,1.535),.063,COPPER,10)
    # Cropped bolero with ivory lapels, piping, gold buttons and a pendant.
    for s in (-1,1):
        m.profile([(s*.136,.324,1.067,.078,.13),(s*.145,.303,1.22,.073,.146),
                   (s*.155,.25,1.372,.078,.151),(s*.122,.245,1.426,.058,.094)],m.main)
        m.line([(s*.067,.136,1.416),(s*.105,.106,1.326),(s*.071,.165,1.19),
                (s*.065,.207,1.073)],.016,PEARL,6)
        m.rod((s*.053,.164,1.445),(0,.11,1.337),.006,BRASS)
        for j in range(3):
            m.oval(s*.115,.166-.022*j,1.112+j*.057,.013,.014,.013,BRASS,7,3)
    m.oval(0,.107,1.33,.024,.012,.024,m.accent,10,4)
    head(m,.024,.222,1.645,True)
    for s in (-1,1):
        u = -.296 if s<0 else .187
        arm(m,(s*.188,.266,1.344),(s*.333,.182,1.15),
            (u,.057,1.039),m.main,COPPER)
        m.oval(u,.019,1.023,.057,.062,.032,COPPER,10,4)
        for j in range(4):
            dx = (j-1.5)*.023
            m.rod((u+dx,-.003,1.024),(u+dx*1.44,-.067+.012*abs(j-1),.992),
                  .013,COPPER,7,end=.009)
        m.rod((u-s*.029,.018,1.024),(u-s*.076,-.015,.984),.016,COPPER)
