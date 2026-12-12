"""Fictional orange street coupe. Wheel hubs are separate local pivots."""
from math import cos, sin, tau
from lib.shapes import Mesh, proxy, rect


def wheel(name, x, y):
    m = Mesh()

    def rim(profile, color):
        m.loft([[(u, r*cos(i*tau/32), r*sin(i*tau/32)) for i in range(32)]
                for u, r in profile], color)

    rim([(-0.147, 0.304), (-0.12, 0.352), (0.12, 0.352), (0.147, 0.304)], "Rubber")
    rim([(-0.151, 0.255), (0.151, 0.255)], "Chrome")
    rim([(-0.155, 0.228), (0.155, 0.228)], "Graphite")
    rim([(-0.169, 0.06), (0.169, 0.06)], "Brass")
    for j in range(5):
        angle = tau*j/5
        rings = [[(u, r*cos(a+angle), r*sin(a+angle)) for r, a in
                  [(0.04, -0.4), (0.226, -0.1), (0.226, 0.1), (0.04, 0.4)]]
                 for u in (-0.162, 0.162)]
        m.loft(rings, "Chrome")
    m.finish(name, at=(x, y, 0.352))


def build():
    m = Mesh()

    def shell(rows, color):
        m.loft([rect(0, center, z, w, length, bevel) for z, w, length, center, bevel in rows], color)

    shell([(0.18, 1.82, 4.26, 0, 0.19), (0.36, 1.98, 4.48, 0, 0.16),
           (0.43, 1.99, 4.5, 0, 0.16)], "Rubber")
    shell([(0.37, 1.96, 4.44, 0, 0.17), (0.48, 2, 4.53, 0, 0.15),
           (0.75, 2.04, 4.52, 0, 0.15), (0.84, 2.02, 4.49, 0, 0.15),
           (0.941, 1.84, 4.34, 0, 0.18)], "Paint")
    shell([(0.93, 1.84, 2.98, -0.22, 0.16), (1.389, 1.52, 1.65, -0.285, 0.17)], "Rubber")
    shell([(0.958, 1.84, 2.938, -0.22, 0.16), (1.365, 1.56, 1.735, -0.285, 0.17)], "Glass")
    shell([(1.36, 1.58, 1.77, -0.285, 0.17), (1.42, 1.46, 1.64, -0.285, 0.19)], "Paint")
    # Rear valance, slatted lamps, spoiler, paired exhausts and mirrors.
    m.box(0, -2.25, 0.708, 1.82, 0.065, 0.245, "Rubber", 0.032)
    m.box(0, -2.285, 0.709, 0.185, 0.02, 0.05, "Chrome")
    m.box(0, 2.238, 0.59, 1.61, 0.06, 0.23, "Rubber")
    m.box(0, -2.248, 0.411, 0.57, 0.04, 0.194, "Graphite")
    m.box(0, -2.274, 0.413, 0.46, 0.017, 0.147, "Stripe")
    for i in range(7):
        m.box((i-3)*0.049, -2.285, 0.414, 0.026, 0.01, 0.071, "Metal")
    for s in (-1, 1):
        for x in (0.745, 0.565, 0.385):
            m.box(s*x, -2.287, 0.71, 0.129, 0.02, 0.137, "EMIS_tail", 0.008)
        m.box(s*0.65, 2.24, 0.764, 0.48, 0.052, 0.091, "EMIS_head", 0.024)
        m.box(s*0.72, -2.174, 0.274, 0.259, 0.19, 0.127, "Chrome", 0.03)
        m.box(s*0.72, -2.274, 0.274, 0.217, 0.02, 0.09, "Rubber")
        m.box(s*0.728, -2, 1.016, 0.07, 0.155, 0.182, "Graphite")
        m.box(s*1.005, 0.625, 1.021, 0.26, 0.175, 0.115, "Paint", 0.055)
        m.box(s*1.005, 0.535, 1.022, 0.21, 0.022, 0.081, "Glass")
        m.box(s*0.997, -0.16, 0.457, 0.066, 1.79, 0.086, "Graphite")
        for z, center, length in [(0.945, 1.723, 0.88), (0.945, -1.936, 0.45), (1.423, -0.285, 1.63)]:
            m.box(s*0.172, center, z, 0.259, length, 0.006, "Stripe")
        m.loft([rect(s*0.92, -0.54, 0.94, 0.05, 0.095),
                rect(s*0.785, -0.54, 1.38, 0.05, 0.095)], "Graphite")
        for y in (-1.39, 1.39):
            m.box(s*0.99, y, 0.752, 0.11, 0.8, 0.071, "Paint", 0.05)
    m.box(0, -2, 1.113, 1.97, 0.258, 0.061, "Graphite", 0.065)
    for x in (-0.5, -0.25, 0, 0.25, 0.5):
        m.box(x, -2.179, 0.257, 0.036, 0.2, 0.127, "Tread")
    m.finish("body")
    for axle, y in [("F", 1.39), ("R", -1.39)]:
        for side, x in [("L", -0.91), ("R", 0.91)]:
            wheel("wheel_"+axle+side, x, y)
    proxy("chassis", 0, 0, 0.686, 1.98, 4.41, 0.864)
