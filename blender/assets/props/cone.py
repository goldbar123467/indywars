from lib.shapes import Mesh, proxy


def build():
    mesh = Mesh()
    mesh.box(0, 0, 0.036, 0.44, 0.44, 0.072, "Rubber", 0.055)
    mesh.lathe(0, 0, [(0.06, 0.194), (0.09, 0.194), (0.11, 0.168)], "Orange")
    levels = [0.10, 0.32, 0.44, 0.52, 0.62, 0.735]
    for i, (a, b) in enumerate(zip(levels, levels[1:])):
        mesh.lathe(0, 0, [(a, 0.177 - a*0.192), (b, 0.177 - b*0.192)],
                   "Reflector" if i % 2 else "Orange")
    mesh.lathe(0, 0, [(0.734, 0.039), (0.75, 0.039), (0.751, 0.032)], "Orange")
    mesh.lathe(0, 0, [(0.75, 0.024), (0.752, 0.024)], "Rubber")
    mesh.finish("cone")
    proxy("cone", 0, 0, 0.37, 0.38, 0.38, 0.74)
