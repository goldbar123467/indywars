"""CCPD utility helicopter with independent main and tail rotors."""
from math import cos, pi, sin, tau

from lib.shapes import Mesh, PALETTE, proxy, rect


def build():
    PALETTE.update({"Navy": "17243b", "Sapphire": "264361", "Ivory": "fff0cb"})
    m = Mesh()
    m.loft([rect(0, y, z, w, d, b) for z, y, w, d, b in (
        (.42, .13, 1.32, 2.2, .32), (.59, .28, 1.78, 3.49, .39),
        (.99, .25, 2.03, 4.27, .60), (1.21, .25, 2.05, 4.36, .63),
        (1.64, .12, 2.02, 3.83, .59), (2.25, -.24, 1.82, 2.93, .43),
        (2.48, -.25, 1.53, 2.13, .38))], "Navy")
    m.loft([rect(0, .694, 1.195, 2.096, 3.549, .628),
            rect(0, .108, 2.182, 1.958, 2.50, .412)], "Sapphire")
    m.loft([rect(0, 2.46, 1.189, .09, .094), rect(0, 1.352, 2.18, .069, .081)], "Navy")
    m.loft([[(r*cos(i*tau/16), y, z+r*sin(i*tau/16)) for i in range(16)]
            for r, y, z in [(.54, -1.25, 1.54), (.33, -2.33, 1.5), (.147, -6.06, 1.91)]], "Navy")
    m.box(0, -5.19, 1.84, 2.06, .45, .096, "Ivory", .081)
    m.loft([rect(0, -5.784, 1.76, .124, .598), rect(0, -6.196, 3.141, .1, .308)], "Ivory")
    for s in (-1, 1):
        m.box(s*1.012, -.118, 1.062, .058, 2.847, .207, "Ivory")
        m.loft([rect(s*1.053, .426, 1.115, .066, .124),
                rect(s*.99, .22, 2.187, .066, .11)], "Navy")
        m.box(s*.427, -.673, 2.473, .555, 1.823, .49, "Metal", .18)
        for y in (-.867, .84):
            m.loft([rect(s*.975, y, .132, .108, .096),
                    rect(s*.68, y, .854, .113, .162)], "Metal")
        m.box(s*.975, 0, .078, .124, 3.149, .154, "Rubber", .056)
        m.loft([rect(s*.975, 1.534, .065, .124, .148),
                rect(s*.975, 1.886, .308, .124, .153)], "Rubber")
    m.lathe(0, 0, [(2.32, .357), (2.792, .231), (3.063, .067)], "Metal", 16)
    m.finish("body", True)
    main, tail = Mesh(), Mesh()
    main.lathe(0, 0, [(-.111, .21), (.092, .28), (.166, .196)], "Rubber", 20)
    for j in range(4):
        a = pi/2*j
        main.box(2.64*cos(a), 2.64*sin(a), 0, 5.04, .27, .045, "Metal", .04, a)
        main.box(5.185*cos(a), 5.185*sin(a), 0, .125, .27, .046, "Orange", .035, a)
        tail.loft([[(u, r*cos(a)-v*sin(a), r*sin(a)+v*cos(a))
                    for r, v in [(0, -.082), (.832, -.048), (.832, .067), (0, .092)]]
                   for u in (-.02, .02)], "Rubber")
    main.finish("rotor", True, (0, 0, 3.078))
    tail.finish("tail_rotor", True, (.132, -5.968, 2.212))
    light = Mesh()
    light.lathe(0, 1.546, [(.442, .117), (.561, .141), (.623, .127)], "EMIS_head", 16)
    light.finish("light_head_L")
    proxy("helicopter", 0, .19, 1.422, 1.992, 3.835, 2.03)
