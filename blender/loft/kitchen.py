"""Mass Ave kitchen and window dining room. Positions are local, in Y-up metres."""

from math import cos, pi, sin, tau

from kit import ball, box, col, cyl, mat, mesh, rod


def _lathe(x, y, z, profile, segments, angle=0, arc=tau):
    """Sweep a radius/height profile, allowing open arcs for wraparound chair backs."""
    closed = arc == tau
    width = segments if closed else segments + 1
    directions = [
        (cos(angle + arc * (i / segments - 0.5)), -sin(angle + arc * (i / segments - 0.5)))
        for i in range(width)
    ]
    vertices = [
        (x + radius * dx, y + height, z + radius * dz)
        for radius, height in profile
        for dx, dz in directions
    ]
    faces = []
    for j in range(len(profile) - 1):
        for i in range(segments):
            a, b = j * width + i, j * width + (i + 1) % width
            faces.append((a, b, b + width, a + width))
    if closed:
        faces.append(tuple(reversed(range(width))))
        faces.append(tuple(range(len(vertices) - width, len(vertices))))
    else:
        faces.append(tuple(range(0, len(vertices), width)))
        faces.append(tuple(reversed(range(width - 1, len(vertices), width))))
    return vertices, faces


def build() -> None:
    walnut = mat("Kitchen Smoked Walnut", "#6c3c28", 0.43)
    oak = mat("Kitchen Cognac", "#995c39", 0.48)
    brass = mat("Kitchen Champagne", "#dcab69", 0.31, 0.66)
    iron = mat("Kitchen Bronze", "#322825", 0.36, 0.42)
    obsidian = mat("Kitchen Obsidian", "#16181b", 0.15, 0.16)
    stone = mat("Kitchen Calacatta", "#e9dcc9", 0.29)
    leaf = mat("Kitchen Serpentine", "#294939", 0.36)
    clay = mat("Kitchen Saffron", "#c96a3c", 0.65)
    linen = mat("Kitchen Boucle", "#dbbea1", 0.93)
    china = mat("Kitchen Porcelain", "#fff4e3", 0.22)
    lamp = mat("EMIS_Kitchen Opal", "#ffcc84", 0.28, 0, 3.2)

    def turn(name, pos, profile, color, n=24, angle=0, arc=tau):
        verts, faces = _lathe(*pos, profile, n, angle, arc)
        mesh(name, verts, faces, color, smooth=True)

    # The two tall end units frame a recessed, warm-lit stone cooking niche.
    cx = -5.1
    box("Kitchen backing", (cx, 1.69, -11.80), (6.9, 3.38, 0.10), iron)
    box("Plinth", (cx, 0.43, -11.49), (6.88, 0.86, 0.60), iron)
    box("Slab splash", (cx, 1.39, -11.72), (4.68, 0.98, 0.08), stone)
    box("Worktop", (cx, 0.895, -11.38), (4.7, 0.07, 0.73), stone, 0.012)
    box("Upper carcass", (cx, 2.63, -11.55), (4.68, 1.5, 0.43), iron)
    box("Shelf wash", (cx, 1.87, -11.39), (4.64, 0.02, 0.048), lamp)
    box("Niche shelf", (cx, 1.45, -11.55), (4.66, 0.036, 0.26), brass)
    col("Kitchen", (cx, 0.46, -11.44), (6.90, 0.92, 0.84))
    for i in range(6):
        x = cx + (i - 2.5) * 0.78
        color = [walnut, "#74442b", "#70412c"][i % 3]
        for y, h in ((0.29, 0.33), (0.59, 0.235), (0.79, 0.125)):
            box("Drawers", (x, y, -11.11), (0.769, h, 0.155), color)
        box("Upper door", (x, 2.64, -11.29), (0.769, 1.48, 0.09), color)
        box("Finger rail", (x, 0.71, -11.031), (0.74, 0.009, 0.01), brass)
    for side in (-1, 1):
        x = cx + side * 2.895
        box("Tower", (x, 1.69, -11.46), (1.11, 3.38, 0.72), iron)
        for y, height in ((0.40, 0.58), (1.54, 1.67), (2.88, 0.97)):
            box("Tall joinery", (x, y, -11.06), (1.095, height, 0.10), walnut)
        col("Kitchen tower", (x, 1.69, -11.43), (1.11, 3.38, 0.84))
        if side < 0:
            box("Panel reveal", (x, 1.54, -11.003), (0.012, 1.67, 0.018), iron)
            for dx in (-0.052, 0.052):
                box("Fridge pull", (x + dx, 1.43, -10.98), (0.024, 0.78, 0.06), brass)
        else:
            for y in (1.035, 1.71):
                box("Wall oven", (x, y, -10.99), (0.92, 0.66, 0.06), obsidian, 0.015)
                box("Oven glass", (x, y - 0.065, -10.952), (0.79, 0.37, 0.018), "#302e2c")
                box("Oven handle", (x, y + 0.14, -10.919), (0.84, 0.031, 0.07), iron)
                box("Oven clock", (x, y + 0.243, -10.952), (0.102, 0.018, 0.012), lamp)
    box("Hob", (cx, 0.939, -11.35), (1.19, 0.018, 0.54), obsidian)
    for dx in (-0.34, 0, 0.34):
        cyl("Burner", (cx + dx, 0.951, -11.35), 0.146, 0.006, iron)
        cyl("Induction", (cx + dx, 0.955, -11.35), 0.139, 0.006, obsidian)
    for i, x in enumerate((-7.06, -6.79, -6.52, -3.88, -3.61, -3.34, -3.07)):
        h = (0.24, 0.30, 0.18)[i % 3]
        cyl("Spice jar", (x, 1.468 + h/2, -11.54), 0.084, h, [china, leaf, clay][i % 3], 12)
        cyl("Jar lid", (x, 1.483 + h, -11.54), 0.087, 0.03, oak, 12)

    # Waterfall ends, bronze reveals and a recessed walnut tambour face.
    iz = -8.53
    box("Island core", (cx, 0.44, iz - 0.09), (4.10, 0.88, 1.00), walnut)
    box("Island slab", (cx, 0.92, iz), (4.36, 0.095, 1.43), stone, 0.02)
    col("Island", (cx, 0.48, iz), (4.36, 0.96, 1.43))
    for dx in (-2.12, 2.12):
        box("Waterfall", (cx + dx, 0.442, iz), (0.12, 0.884, 1.425), stone, 0.012)
    for i in range(60):
        box("Tambour", (cx + (i-29.5)*0.068, 0.48, iz + 0.424),
            (0.045, 0.76, 0.044), oak if i % 4 else "#875034")
    box("Island foot", (cx, 0.093, iz + 0.421), (4.1, 0.03, 0.04), brass)
    box("Sink rim", (cx, 0.975, iz - 0.15), (0.91, 0.016, 0.50), brass, 0.007)
    box("Undermount", (cx, 0.983, iz - 0.15), (0.88, 0.01, 0.472), obsidian)
    rod("Tap", (cx, 0.96, iz + 0.16), (cx, 1.35, iz + 0.16), 0.026, brass)
    rod("Spout", (cx, 1.33, iz + 0.16), (cx, 1.33, iz - 0.13), 0.022, brass)
    rod("Aerator", (cx, 1.35, iz - 0.13), (cx, 1.26, iz - 0.13), 0.022, brass)
    for dx in (-1.24, 0, 1.24):
        x, z = cx + dx, iz + 0.91
        cyl("Stool foot", (x, 0.025, z), 0.246, 0.045, iron)
        cyl("Stool stem", (x, 0.341, z), 0.041, 0.613, brass, 12)
        cyl("Foot rest", (x, 0.24, z), 0.181, 0.02, brass)
        turn("Saddle", (x, 0.62, z), [(0.20, 0), (0.264, 0.025), (0.265, 0.09),
             (0.246, 0.123), (0.19, 0.128)], clay)
        col("Stool", (x, 0.36, z), (0.47, 0.72, 0.47))
        rod("Flex", (x, 2.38, iz), (x, 3.95, iz), 0.012, iron)
        cyl("Socket", (x, 2.45, iz), 0.05, 0.23, brass)
        turn("Bell", (x, 2.17, iz), [(0.31, 0), (0.315, 0.03), (0.17, 0.083),
             (0.082, 0.17), (0.073, 0.24)], leaf, 32)
        ball("Bulb", (x, 2.17, iz), (0.275, 0.28, 0.275), lamp)
    turn("Fruit bowl", (-3.69, 0.97, iz), [(0.132, 0), (0.16, 0.018), (0.315, 0.14),
         (0.312, 0.15), (0.302, 0.15), (0.17, 0.06)], leaf)
    for dx, dy, dz in ((0, 0, 0), (0.14, 0, 0), (-0.12, 0, 0.07), (0, 0, -0.13), (0, 0.11, 0.04)):
        ball("Citrus", (-3.69 + dx, 1.125 + dy, iz + dz), (0.155, 0.14, 0.149), "#eba225", 10)

    # Six wraparound dining chairs and a turned pedestal beside the western glass.
    tx, tz = -6.19, -3.57
    turn("Pedestal", (tx, 0, tz), [(0.58, 0), (0.58, 0.05), (0.33, 0.32), (0.28, 0.52),
         (0.34, 0.65), (0.48, 0.70)], walnut, 48)
    cyl("Under bevel", (tx, 0.706, tz), 1.06, 0.043, brass, 48)
    cyl("Dining slab", (tx, 0.75, tz), 1.13, 0.076, leaf, 64)
    col("Dining table", (tx, 0.39, tz), (1.83, 0.78, 1.83))
    for i in range(6):
        a = i * tau / 6
        dx, dz = cos(a), -sin(a)
        x, z = tx + 1.37 * dx, tz + 1.37 * dz
        for u in (-0.166, 0.166):
            for v in (-0.166, 0.166):
                lx, lz = u * dx - v * dz, u * dz + v * dx
                rod("Leg", (x + lx * 1.3, 0.016, z + lz * 1.3),
                    (x + lx, 0.41, z + lz), 0.024, walnut)
        turn("Seat", (x, 0.38, z), [(0.23, 0), (0.279, 0.03), (0.28, 0.07),
             (0.259, 0.111), (0.2, 0.12)], linen)
        turn("Wrap", (x, 0.39, z), [(0.25, 0.015), (0.31, 0.015), (0.342, 0.4),
             (0.329, 0.45), (0.28, 0.45), (0.264, 0.4), (0.25, 0.015)], linen, 18, a, pi*0.94)
        col("Dining chair", (x, 0.40, z), (0.56, 0.80, 0.57), a)
        px, pz = tx + dx * 0.825, tz + dz * 0.825
        turn("Plate", (px, 0.789, pz), [(0.105, 0), (0.164, 0.022),
             (0.161, 0.03), (0.108, 0.012)], china)
        cyl("Cup", (px - dz*0.21, 0.85, pz + dx*0.21), 0.046, 0.12, clay, 16)
    turn("Vessel", (tx, 0.79, tz), [(0.109, 0), (0.187, 0.13), (0.17, 0.225),
         (0.072, 0.31), (0.07, 0.39), (0.054, 0.39), (0.054, 0.31)], clay)
    for i in range(7):
        x, z = tx + cos(i*2.4)*0.25, tz + sin(i*2.4)*0.25
        y = 1.325 + (i%3)*0.09
        rod("Stem", (tx, 1.14, tz), (x, y, z), 0.006, leaf, 6)
        ball("Bloom", (x, y, z), (0.122, 0.106, 0.115), china, 10)
    rod("Cable", (tx, 2.2, tz), (tx, 3.95, tz), 0.014, iron)
    ball("Opaline", (tx, 2.18, tz), (0.97, 0.51, 0.97), lamp, 24)
    for y, radius in ((2.10, 0.55), (2.21, 0.735), (2.32, 0.58), (2.43, 0.34)):
        turn("Floating tier", (tx, y, tz), [(radius, 0), (radius, 0.022),
             (radius*0.56, 0.114), (radius*0.42, 0.13)], brass, 40)
