from lib.shapes import Mesh, proxy


def build():
    mesh = Mesh()
    mesh.lathe(0, 0, [(0, 0.398), (0.03, 0.42), (0.102, 0.42), (0.127, 0.366)], "Rubber", 16)
    mesh.lathe(0, 0, [(0.118, 0.35), (0.15, 0.35), (0.19, 0.31)], "Orange")
    for i in range(5):
        z, r = 0.19 + i*0.152, 0.315 - i*0.012
        mesh.lathe(0, 0, [(z, r), (z+0.012, r), (z+0.152, r-0.011)],
                   "Reflector" if i % 2 else "Orange", 20)
    mesh.lathe(0, 0, [(0.95, 0.26), (0.98, 0.26), (1.01, 0.235)], "Orange")
    for x in (-0.087, 0.087):
        mesh.box(x, 0, 1.054, 0.042, 0.08, 0.104, "Orange")
    mesh.box(0, 0, 1.11, 0.214, 0.08, 0.038, "Orange", 0.01)
    mesh.finish("barrel")
    proxy("barrel", 0, 0, 0.515, 0.64, 0.64, 1.03)
