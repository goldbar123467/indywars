"""Riverbend museum, sculpture garden and amphitheatre. OSM plan, original elevations."""

from math import cos, pi, sin, tau

SHELL, EDGE, SHADE = "#e2dac8", "#f3f0de", "#afaa9d"
DARK, FRAME, BLUE = "#213949", "#6d8589", "#396e82"
COPPER, CORAL = "#bf7147", "#ec4826"
PAVING, WALK = "#bea98c", "#daccad"

# Simplified 58253291 plinth. The southeast round lobby replaces the curved
# section of this outline, and a smaller rotunda anchors the northeast gallery.
PLAN = [
    (-2428.46, -6431.08), (-2398.50, -6427.73), (-2393.91, -6457.89),
    (-2369.54, -6455.28), (-2367.45, -6472.62), (-2332.03, -6468.1),
    (-2335.4, -6433.86), (-2261.19, -6432.75), (-2261.11, -6409.78),
    (-2272.23, -6409.78), (-2272.45, -6403.7), (-2317.9, -6405.37),
    (-2317.99, -6352.96), (-2331.42, -6330.16), (-2347.63, -6332.01),
    (-2351.05, -6307.35), (-2358.25, -6308.35), (-2357.23, -6314.62),
    (-2388.01, -6318.91), (-2387.05, -6325.81), (-2380.65, -6325.03),
    (-2379.37, -6335.78), (-2406.38, -6339.62), (-2407.52, -6328.69),
    (-2436.46, -6333.26), (-2432.9, -6361.14), (-2436.92, -6361.51),
]


def gallery(s) -> None:
    s.prism(PLAN, -.42, 4.25, DARK, solid=True)
    s.prism(PLAN, 4.23, 4.61, EDGE)

    def wing(x, z, width, depth, height, yaw, finish):
        def box(u, h, v, w, dy, d, tint):
            center = (x + u*cos(yaw)-v*sin(yaw), h, z + u*sin(yaw)+v*cos(yaw))
            s.box(center, (w, dy, d), tint, yaw)

        box(0, (height+4.57)/2, 0, width, height-4.57, depth, finish)
        box(0, height-.73, 0, width+.23, .54, depth+.23, FRAME)
        box(0, height, 0, width+.78, .95, depth+.78, EDGE)
        box(0, height+.51, 0, width-.42, .12, depth-.42, "#8f9996")
        for side in (-1, 1):
            # High horizontal slots, curtain walls at the two ends.
            box(0, 6.37, side*depth/2, width-1, 2.54, .1, BLUE)
            box(side*width/2, 6.37, 0, .1, 2.54, depth-1, DARK)
            for i in range(1, int(width/3)):
                u = i*width/int(width/3) - width/2
                box(u, 6.4, side*depth/2, .17, 2.91, .28, EDGE)
                box(u, (height+7.4)/2, side*depth/2, .049, height-8.8, .07, SHADE)
            for i in range(1, int(depth/3)):
                v = i*depth/int(depth/3) - depth/2
                box(side*width/2, 6.4, v, .25, 2.91, .16, EDGE)
                box(side*width/2, (height+7.4)/2, v, .09, height-8.8, .048, SHADE)
        for i in range(1, int(width/9)):
            u = i*width/int(width/9)-width/2
            box(u, height+.96, 0, 4.76, .82, depth*.54, SHELL)
            box(u, height+1.41, 0, 4.27, .18, depth*.52, "#95c4cb")
            for j in (-2, -1, 0, 1, 2):
                box(u, height+1.51, depth*.086*j, 4.71, .11, .13, FRAME)

    wing(-2380.4, -6384.3, 100.3, 94.3, 12, .121, "#c2b6a2")
    wing(-2365.9, -6440.2, 59.3, 39.8, 16.8, .121, SHELL)
    wing(-2360.5, -6463.6, 28.8, 14.9, 12.3, .121, SHADE)
    wing(-2368.2, -6333.8, 35.1, 34.4, 13.5, .121, SHELL)
    wing(-2295.8, -6419, 66.2, 27.5, 11.78, .015, SHELL)
    # Float the main block above the terrace, retaining a deep shadow seam.
    s.box((-2376.4, 13.6, -6386.3), (59.9, 3.27, 56.3), DARK, .121)
    # Split off the upper box so the podium outside it remains visible.
    s.box((-2376.4, 21.2, -6386.3), (68.5, 12.36, 65.21), SHELL, .121)
    for height, width, depth, tint in [(15.14, 68.89, 65.54, EDGE),
                                        (26.97, 68.7, 65.39, SHADE),
                                        (27.47, 69.1, 65.73, EDGE),
                                        (27.72, 67.97, 64.78, FRAME)]:
        s.box((-2376.4, height, -6386.3), (width, .31, depth), tint, .121)
    for i in range(-3, 4):
        s.box((-2376.4+i*7, 28.55, -6386.3+i*.85), (4.94, 1.68, 43), SHELL, .121)
        s.box((-2376.4+i*7, 29.43, -6386.3+i*.85), (4.48, .14, 42.52), BLUE, .121)

    # Recessed east elevation with folded aluminum blades.
    s.box((-2324.43, 9.6, -6377.3), (12.9, 10.15, 56.1), BLUE)
    for j in range(24):
        v = -6404+j*2.33
        s.box((-2317.69, 9.63, v), (1.25, 10.26, .18), EDGE, -.36)
        if j % 3 == 1:
            s.box((-2317.88, 2.21, v), (.41, 4.81, .41), EDGE)
    for h in (4.63, 7.88, 11.14, 14.63):
        s.box((-2317.32, h, -6377.19), (2.37, .27, 56.33), EDGE)

    for x, z, radius, height in ((-2330.26, -6337.57, 17.04, 15.6),
                                  (-2265.62, -6417.95, 11.55, 11.68)):
        s.cylinder((x, height/2-.22, z), radius, height+.44, "#467d91", 48, solid=True)
        for i in range(48):
            a = tau*i/48
            s.box((x+radius*cos(a), height/2, z+radius*sin(a)), (.45, height, .12), FRAME, a)
        for h, overhang, depth, tint in ((.2, .2, .55, DARK), (3.53, .42, .22, EDGE),
                                          (5.03, 1.67, .31, SHELL), (height-.56, .7, .53, FRAME),
                                          (height, 1.25, .61, EDGE), (height+.34, -.3, .18, DARK)):
            s.cylinder((x, h, z), radius+overhang, depth, tint, 48)
        for j in range(5):
            s.cylinder((x, height-1.36-j*.68, z), radius+.93, .159, SHADE, 48)
        s.cylinder((x, height+.69, z), .68*radius, .74, "#90bec4", 40, top=.61*radius)
    # Gatehouse and small visitor booth, 1557939726 and 1557939725.
    for x, z, w, d in [(-2256.45, -6403.83, 13.55, 6.25), (-2277.28, -6352.42, 6.15, 5.61)]:
        s.box((x, 1.7, z), (w, 4.17, d), BLUE, .028, solid=True)
        s.box((x, 3.83, z), (w+1.69, .43, d+1.37), SHELL, .028)
        for side in (-1, 1):
            s.box((x+side*(w/2-.3), 1.73, z), (.64, 4.22, d+.42), SHELL, .028)


def plaza(s) -> None:
    # The basin and the garden allée are centered on ways 58255251 and 1557904242.
    x, z = -2294.14, -6378.86
    s.box((-2284, -.22, -6376.2), (68, .31, 57.2), WALK)
    for i in range(-5, 6):
        s.box((x+4*i, -.058, z), (.067, .02, 45.8), PAVING)
        s.box((x, -.058, z+4*i), (46, .02, .067), PAVING)
    for radius, h, depth, color in ((12.31, .011, .21, SHADE), (11.42, .075, .90, SHELL),
                                    (10.76, .543, .07, "#48b5c2"), (4.1, .66, .48, FRAME),
                                    (3.76, .92, .12, "#81d7de")):
        s.cylinder((x, h, z), radius, depth, color, 48, solid=radius == 11.42)
    for i in range(28):
        a = tau*i/28
        height = 2.32 if i % 2 else 3.96
        def jet(t):
            r = 7.84-3.16*t
            return (x+r*cos(a), .56+4*height*t*(1-t), z+r*sin(a))
        for j in range(6):
            s.beam(jet(j/6), jet((j+1)/6), .08, "#beeff0", 4)
    for i in range(7):
        a = tau*i/7
        s.cylinder((x+cos(a), 4.27, z+sin(a)), .22, 6.58, "#c1eff1", 6, top=.085)
    s.cylinder((x, 4.99, z), .35, 8.17, "#edffff", 8, top=.13)

    s.box((-2199, -.21, -6376.05), (112, .28, 47.21), "#82a655", .02)
    for v in (-6398.9, -6376.82, -6353.8):
        s.box((-2198, -.13, v), (117, .2, 5.53), WALK, .02)
    for u in (-2247, -2195.2, -2146):
        s.box((u, -.134, -6376.21), (4.67, .23, 46), PAVING, .02)
    for side in (-1, 1):
        for j in range(16):
            u = -2241+j*6.13
            v = -6376.21+side*17.67+(j-7.5)*.12
            s.cylinder((u, 1.48, v), .21, 3.67, "#61432c", 7, top=.13)
            s.cylinder((u, 4.1, v), 1.18, 4.9, "#436f43", 9, top=1.54)
            s.cylinder((u, 8.17, v), 1.54, 3.24, "#64903b", 9, top=.35)
            s.box((u, .21, v-1.95*side), (5.9, .65, 1.55), "#385827", .02)
            for k in range(4):
                tint = ("#d6364e", "#f68e35", "#eeb531", "#e16561")[(j//4+k//2) % 4]
                s.box((u+(k-1.5)*1.27, .59, v-1.97*side), (1.13, .25, 1.17), tint, .02)

    # A pair of original ribbon sculptures, each torqued around a central void.
    for u, v, turn in ((-2220, -6365, 1), (-2170, -6387, -1)):
        s.cylinder((u, .26, v), 4.1, .99, EDGE, 24, solid=True)
        def ribbon(a, off):
            return (u+(3.22+off)*cos(a), 5.74+(4.96+off)*sin(a), v+turn*2.31*sin(2*a))
        for j in range(32):
            a, b = j*tau/32, (j+1)*tau/32
            s.face([ribbon(a, -.48), ribbon(b, -.48), ribbon(b, .48), ribbon(a, .48)],
                   CORAL if turn > 0 else "#267fa2")
            for side in (-.48, .48):
                s.beam(ribbon(a, side), ribbon(b, side), .11, COPPER, 5)


def theatre(s) -> None:
    # Amphitheatre 1557884227 opens west from the galleries. Staggered tiers
    # simulate a shallow rake without cutting the shared terrain.
    x, z = -2433.4, -6395.54
    s.box((x-2, 1.62, z), (5.95, 4.09, 28), DARK, .119, solid=True)
    s.box((x-3.1, 5.52, z), (8.78, .61, 29.11), SHELL, .119)
    for side in (-1, 1):
        s.box((x-3.2, 2.52, z+side*12.97), (1.01, 5.95, 1.01), SHADE, solid=True)
    for row in range(12):
        h, radius = .24+row*.34, 11.84+row*2.81
        for j in range(12):
            if j in (3, 8):
                continue
            a = (j-5.5)*.078+.131
            center = (x-radius*cos(a), h/2-.15, z-radius*sin(a))
            s.box(center, (2.83, h+.38, .075*radius), SHADE, a)
            s.box((center[0], h+.18, center[2]), (1.23, .33, .073*radius), COPPER, a)
            if row == 0 or row == 11:
                s.proxy(center, (2.75, h+.69, .079*radius), a)


def build(s) -> None:
    gallery(s)
    plaza(s)
    theatre(s)
