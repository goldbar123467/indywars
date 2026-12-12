"""Circle Market. Orange-slice medallions, painted canvas, fresh produce and a bakery."""
from math import cos, sin, tau

PINE, GREEN, PEAR = "#104336", "#167253", "#accf54"
OAT, ZEST, BERRY = "#fff3ce", "#ff9931", "#ef4337"
OAK, INK = "#bf7742", "#192e2b"
PALETTE = (PINE, OAT, INK, "#5e4931", ZEST)


def marquee(s, w: float) -> None:
    s.box(0, 3.68, .334, w-.12, 1.194, .045, GREEN)
    for y in (3.156, 4.209):
        s.panel(0, y, .364, w-.33, .028, PEAR)
    s.text("CIRCLE MARKET", 0, 3.742, .386, min(w-2.85, 8.56), .617, "!ffe7af")
    s.text("FRESH  DAILY", 0, 3.265, .382, min(w*.32, 2.33), .133, OAT)
    for d in (-1, 1):
        x, y = d*(w/2-.746), 3.595
        s.disc(x, y, .37, .406, .406, OAT, 24)
        for i in range(8):
            a = tau*i/8
            s.face([(x+r*cos(t), y+r*sin(t), .38) for t,r in
                    [(a+.38,.04),(a+.057,.335),(a+.39,.36),(a+.72,.335)]],
                   ZEST if i%2 else "#ffc136")
        s.line(x, 3.967, x+d*.132, 4.117, .388, .034, INK)
        s.disc(x-d*.083, 4.051, .394, .148, .059, PEAR, 10)
        if w>11.8:
            for row in (-1,0,1):
                s.line(d*4.515,3.745+row*.104,x-d*(.58+abs(row)*.08),
                       3.745+row*.104,.38,.033,OAT)
    s.blade(-w/2+.137, 2.29, .342, .718, PINE, "!ffbc42", "24")
    count = int(w/.416)
    for i in range(count):
        a = (w-.36)*(i/count-.5)
        b = a+(w-.36)/count
        color = OAT if i%2 else PEAR
        s.face([(a,2.801,.542),(b,2.801,.542),(b,3.066,.354),(a,3.066,.354)],color)
        s.panel((a+b)/2,2.75,.542,b-a,.104,color)
    s.box(0,2.681,.521,w-.32,.047,.056,PINE)


def produce(s, x, width, index):
    fruit, highlight = ((BERRY,"#ffae76"),(ZEST,"#ffde72"),(PEAR,"#f0fd99"),
                        ("#823654","#cc7295"))[index%4]
    s.box(x,.846,.267,width-.041,.47,.127,OAK)
    for i in range(3):
        s.panel(x,.7+i*.118,.337,width-.052,.016,"#6b422c")
    for row in range(3):
        for col in range(4-row):
            u = x+(col-1.5+row*.5)*width*.22
            y = 1.048+row*.147
            s.disc(u,y,.362-row*.013,.108,.099,fruit,9)
            s.disc(u-.037,y+.041,.367-row*.013,.032,.022,highlight,6)
            if row==2:
                s.line(u,y+.073,u+.045,y+.141,.358,.032,GREEN)
    s.box(x,1.019,.358,width-.018,.089,.077,"#dc9c60")
    s.panel(x,.851,.364,.466,.226,OAT)
    s.text(("1.95","2.50","1.25","3.25")[index%4],x,.854,.373,.362,.134,INK)


def bakery(s, x, width, index):
    s.box(x,.803,.283,width-.043,.373,.143,"#8b4d2b")
    for k in range(4):
        u = x+(k-1.5)*width*.237
        h = 1.218+(k%2)*.061
        s.disc(u,h,.312,.104,.329,"#f49b3e" if (k+index)%2 else "#cd7633",10)
        for j in range(3):
            s.line(u-.059,h+.136*j-.096,u+.059,h+.136*j-.043,.325,.035,"#ffcd86")
    for j in range(3):
        s.panel(x,.71+j*.119,.361,width-.061,.078,OAK)
    s.box(x,.995,.345,width-.015,.073,.088,"#edb874")


def window(s, side, span):
    center = side*(1.02+span*.5)
    count = max(2, round(span/1.08))
    for i in range(count):
        x = center+span*((i+.5)/count-.5)
        (produce if side<0 else bakery)(s,x,span/count,i)
    # Hand-painted suspended category cards with downlights.
    for i in (-1,1):
        x = center+i*min(span*.29,.87)
        s.box(x,2.62,.271,.019,.446,.021,INK)
    width = min(span*.84,2.64)
    s.box(center,2.113,.26,width,.69,.104,OAK)
    s.panel(center,2.113,.318,width-.074,.615,PINE)
    s.text("PRODUCE" if side<0 else "BAKERY",center,2.115,.327,width-.24,.301,OAT)
    for sign in (-1,1):
        s.panel(center,2.115+sign*.23,.33,width-.148,.016,PEAR)
        if span>3.75:
            x=center+sign*(span*.25+.63)
            s.line(x,2.818,x,2.362,.272,.024,INK)
            s.disc(x,2.19,.278,.092,.144,"!ffcc76",12)
            s.face([(x-.214,2.206,.292),(x+.214,2.206,.292),
                    (x+.072,2.401,.292),(x-.072,2.401,.292)],ZEST)
    s.box(center,2.639,.297,span-.02,.035,.178,"!ffd47c")
    for i in range(int(span/.155)):
        x = center-span*.5+.085+i*.155
        s.panel(x,.274,.307,.019,.273,GREEN)


def decorate(s, w: float) -> None:
    marquee(s,w)
    for side in (-1, 1):
        window(s,side,w/2-1.28)
