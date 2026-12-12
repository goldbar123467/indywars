"""Original three-panel sunset relief, floating credenza and hand-thrown vessels."""

from math import cos, sin, tau

from kit import ball, box, col, cyl, mat, mesh


def build() -> None:
    bronze = mat("Gallery Bronze", "#af7846", 0.31, 0.54)
    gold = mat("Gallery Leaf", "#f6bb64", 0.39, 0.31)
    walnut = mat("Gallery Fumed Walnut", "#563123", 0.41)
    clay = mat("Gallery Burnt Sienna", "#bc5236", 0.8)
    jade = mat("Gallery Forest", "#173e39", 0.63)
    bone = mat("Gallery Bone", "#ebdac0", 0.56)
    light = mat("EMIS_Gallery Wash", "#ffa857", 0.4, 0, 2)

    # The zinc horizon is continuous across the three linen panels.
    mid = 4.75
    for i in (-1, 0, 1):
        z = mid + i * 1.43
        box("Picture rail", (3.576, 2.28, z), (0.073, 2.13, 1.344), bronze, 0.009)
        box("Shadow gap", (3.533, 2.28, z), (0.017, 2.09, 1.306), walnut)
        box("Linen", (3.52, 2.28, z), (0.017, 2.05, 1.266), bone)
        if not i:
            sun = [(3.506, 2.664 + 0.415 * sin(tau*j/48), z + 0.415 * cos(tau*j/48))
                   for j in range(48)]
            mesh("Sun disc", sun, [tuple(range(48))], gold)
        for layer, color in enumerate(("#d58a55", clay, "#6e3731", jade, "#122628")):
            verts = []
            faces = []
            for j in range(25):
                u = z + (j/24 - 0.5)*1.263
                height = (2.40 - layer*0.208 + 0.172*sin(2.03*(u-mid) + layer*1.68)
                          + 0.074*cos(u*4.7 + layer))
                x = 3.499 - 0.006*layer
                verts.extend(((x, 1.257, u), (x, height, u)))
                if j:
                    k = j*2
                    faces.append((k-2, k, k+1, k-1))
            mesh("Ridgeline", verts, faces, color)
        box("Picture light", (3.43, 3.42, z), (0.134, 0.048, 0.80), bronze, 0.012)
        box("Picture light stem", (3.55, 3.42, z), (0.132, 0.035, 0.055), bronze)
        box("Diffuser", (3.43, 3.39, z), (0.097, 0.014, 0.734), light)

    box("Floating credenza", (3.389, 0.564, mid), (0.462, 0.428, 4.26), walnut, 0.021)
    box("Travertine", (3.362, 0.796, mid), (0.516, 0.046, 4.31), bone, 0.012)
    box("Underlight", (3.38, 0.344, mid), (0.045, 0.015, 4.09), light)
    col("Gallery console", (3.362, 0.41, mid), (0.516, 0.82, 4.31))
    for i in range(5):
        z = mid + (i-2)*0.844
        box("Door", (3.145, 0.56, z), (0.028, 0.388, 0.832), "#76462e")
        box("Pull", (3.122, 0.70, z), (0.026, 0.02, 0.26), bronze)
    for i, color in enumerate((clay, bone, jade)):
        box("Monograph", (3.36, 0.848 + 0.057*i, 5.77),
            (0.312, 0.056, 0.426), color, yaw=0.095*i)
    for z, s, color in ((3.13, 1, jade), (3.48, 0.61, clay), (6.39, 0.74, bronze)):
        x = 3.36
        cyl("Foot", (x, 0.82 + 0.025*s, z), 0.098*s, 0.05*s, color, 16)
        ball("Vessel", (x, 0.82 + 0.218*s, z), (0.315*s, 0.393*s, 0.315*s), color, 14)
        cyl("Neck", (x, 0.82 + 0.42*s, z), 0.059*s, 0.162*s, color, 16)
        cyl("Lip", (x, 0.82 + 0.508*s, z), 0.073*s, 0.02*s, gold, 16)
        cyl("Hollow", (x, 0.82 + 0.519*s, z), 0.049*s, 0.004*s, walnut, 16)
