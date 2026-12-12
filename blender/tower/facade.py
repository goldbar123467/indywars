"""Six offset residential wings between the garage and the penthouse."""

from kit import box, material


def build() -> None:
    stone = material("FacadeIndianaStone", "#DBCDB5", 0.02, 0.67)
    frame = material("FacadeGraphite", "#1B282E", 0.38, 0.34)
    brass = material("FacadeChampagne", "#CB9E63", 0.62, 0.29)
    light = material("FacadeCove", "#FFD394", 0.08, 0.26, 2.4)
    leaf = material("FacadeJuniper", "#365D4D", 0, 0.84)
    sea = material("FacadeBlue", "#315467", 0.32, 0.16)
    sky = material("FacadeSky", "#568292", 0.29, 0.18)
    shade = material("FacadeShadow", "#233E4D", 0.32, 0.16)
    warm = material("FacadeOccupied", "#EDB97F", 0.12, 0.29, 0.65)
    glazing = (sea, sea, sky, sea, warm, shade, shade, sea, sky, sky, shade, warm, sea)

    # Each three-storey wing slides away from a planted loggia. A full
    # transfer deck at its base keeps the underside solid over the offset.
    half_x, half_z = 8.45, 12.1
    pitch = 3.6
    for tier in range(6):
        sign = 1 if tier % 2 == 0 else -1
        cx, cz = 1.35 * sign, -1.4 * sign
        base = 6.25 + 3 * tier * pitch
        box("FacadeCore", (cx, base + 5.4, cz), (2 * half_x, 10.8, 2 * half_z), frame)
        box("FacadeSoffit", (0, base + 0.09, 0), (21.06, 0.18, 28.46), brass)
        box("FacadeTransfer", (0, base + 0.285, 0), (21.56, 0.21, 28.96), stone)

        for level in (1, 2):
            floor = base + level * pitch
            box("FacadeSill", (cx, floor + 0.08, cz), (17.67, 0.16, 24.97), brass)
            box("FacadeLintel", (cx, floor + 0.22, cz), (17.36, 0.12, 24.66), frame)

        for side in (-1, 1):
            for depth_x in (True, False):
                # Work in a local elevation with u along the wall and d
                # measured outwards from its glass line.
                span, reach, bays = (half_z, half_x, 10) if depth_x else (half_x, half_z, 8)
                width = 2 * span / bays

                def panel(name, u, height, d, length, rise, thickness, finish):
                    normal = side * (reach + d)
                    if depth_x:
                        point = (cx + normal, base + height, cz + u)
                        size = (thickness, rise, length)
                    else:
                        point = (cx + u, base + height, cz + normal)
                        size = (length, rise, thickness)
                    box("Facade" + name, point, size, finish)

                for bay in range(bays):
                    u = -span + (bay + 0.5) * width
                    for level in range(3):
                        # Adjacent apartments share a tint across two bays.
                        tone = (tier * 7 + side * 3 + level * 5 + bay // 2 * 3 + int(depth_x)) % len(glazing)
                        panel("Pane", u, level * pitch + 1.86, 0.036,
                              width - 0.036, 2.87, 0.08, glazing[tone])
                    panel("Fin", u - width / 2, 5.58, 0.14, 0.092, 10.38, 0.28,
                          brass if bay % 2 == 0 else frame)
                panel("Jamb", span, 5.58, 0.14, 0.092, 10.38, 0.28, brass)
                panel("Header", 0, 10.58, 0.18, 2 * span, 0.41, 0.36, frame)
                panel("Wash", 0, 10.41, 0.37, 2 * span, 0.055, 0.04, light)

                # The returns wrap a pair of diagonally opposite corners.
                corner = -side
                panel("Pier", corner * (span - 0.51), 5.58, 0.45,
                      2.05, 10.38, 0.48, stone)
                for rib in range(3):
                    u = corner * (span - 1.63 - 0.19 * rib)
                    panel("Reed", u, 5.58, 0.47, 0.085, 10.38, 0.56, brass)
                panel("Reveal", corner * (span - 1.42), 5.58, 0.71,
                      0.052, 10.38, 0.05, light)

                if (depth_x and side == -sign) or (not depth_x and side == sign):
                    rail = 3.43 if depth_x else 3.53
                    offset = -cz if depth_x else -cx
                    length = 28.43 if depth_x else 21.03
                    panel("Balustrade", offset, 0.89, rail, length, 1, 0.09, sky)
                    panel("Handrail", offset, 1.43, rail, length, 0.09, 0.13, brass)
                    for post in range(bays + 1):
                        u = offset + length * (post / bays - 0.5)
                        panel("Newel", u, 0.91, rail, 0.064, 1.04, 0.12, frame)
                    for planter in (-1, 1):
                        u = planter * span * 0.54
                        panel("Trough", u, 0.77, 2.79, 4.8, 0.76, 0.8, frame)
                        for shrub in range(5):
                            rise = 0.62 + 0.15 * ((shrub + tier) % 3)
                            panel("Hedge", u + (shrub - 2) * 0.91, 1.15 + rise / 2,
                                  2.79, 0.93, rise, 0.71, leaf)

    # Crown layers finish flush with the walkable roof at 72 m.
    box("FacadeCrown", (0, 71.20, 0), (21.14, 0.3, 28.54), frame)
    box("FacadeHalo", (0, 71.40, 0), (21.36, 0.1, 28.76), light)
    box("FacadeCornice", (0, 71.61, 0), (21.60, 0.32, 29.0), stone)
    box("FacadeRoof", (0, 71.885, 0), (21.6, 0.23, 29.0), brass)
