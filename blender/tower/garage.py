"""Finish the ground-floor motor court. All dimensions are in Three.js metres."""

from math import pi

from kit import beam, box, cylinder, material


def build() -> None:
    graphite = material("GarageGraphite", "#232A31", metallic=0.33, roughness=0.36)
    steel = material("GarageSteel", "#708088", metallic=0.62, roughness=0.32)
    petrol = material("GarageEnamel", "#164452", metallic=0.22, roughness=0.31)
    stone = material("GarageLimestone", "#BEAF99", roughness=0.68)
    brass = material("GarageChampagne", "#D6AC6E", metallic=0.57, roughness=0.32)
    paint = material("GaragePaint", "#ECDDBA", roughness=0.44)
    led = material("GarageIvory", "#FFF1CF", emission=3.3)
    amber = material("GarageAmber", "#FFA954", emission=2.1)

    # Flush apron, with a channel drain just inside the open west portal.
    for z in (-10.5, -7, -3.5, 0, 3.5, 7, 10.5):
        box("GarageJoint", (0, 0.015, z), (20.86, 0.004, 0.018), graphite)
    for x in (-7, -3.5, 0, 3.5, 7):
        box("GarageJoint", (x, 0.014, 0), (0.018, 0.004, 28.26), graphite)
    box("GarageDrain", (-9.45, 0.018, 0), (0.27, 0.005, 11.2), graphite)
    for i in range(-46, 47):
        box("GarageGrate", (-9.45, 0.021, i * 0.12), (0.24, 0.005, 0.04), steel)

    # Split corners frame the coupe. The forecourt remains level to the road.
    for side in (-1, 1):
        for x, direction in ((-4.35, 1), (2.35, -1)):
            box("GarageBay", (x + 0.58 * direction, 0.019, side * 1.93),
                (1.16, 0.006, 0.10), paint)
            box("GarageBay", (x, 0.019, side * 1.54), (0.10, 0.006, 0.68), paint)
        box("GarageInlay", (-1, 0.019, side * 1.93), (3.9, 0.006, 0.034), brass)
        box("GarageEdge", (-3.45, 0.019, side * 3.3), (13.8, 0.006, 0.075), paint)
        for i in range(12):
            box("GarageGuide", (-9.9 + i * 1.17, 0.022, side * 3.15),
                (0.42, 0.008, 0.04), amber)
        for x in (-7.8, -6.87, -5.94):
            box("GarageExitChevron", (x, 0.019, side * 0.45),
                (1.28, 0.006, 0.165), paint, yaw=-side * pi / 4)
    for i in range(9):
        box("GarageWalkway", (4.8, 0.019, -2.7 - i * 0.6),
            (1.42, 0.006, 0.18), paint)
    for x in (4.1, 5.5):
        box("GarageWalkwayEdge", (x, 0.019, -5.1), (0.035, 0.006, 4.55), brass)

    # Recessed limestone panels and wash strips above the two workshop runs.
    for side in (-1, 1):
        for i in range(-3, 4):
            x = i * 2.9
            box("GarageStone", (x, 4.15, side * 14.105), (2.87, 2.5, 0.09), stone)
            for dx in (-1.26, 1.26):
                for y in (3.11, 5.19):
                    cylinder("GarageTie", (x + dx, y, side * 14.05),
                             0.035, 0.027, steel, axis="z", sides=8)
        box("GarageValance", (0, 2.79, side * 14.01), (20.4, 0.2, 0.28), graphite)
        box("GarageWorkLight", (0, 2.76, side * 13.86), (20.2, 0.044, 0.04), led)
        box("GarageCrown", (0, 5.44, side * 14.03), (20.4, 0.055, 0.22), brass)

    # The lift recess is left open on the east, as is the full west driving lane.
    for side, start, end in ((-1, -14, -5.83), (-1, 5.83, 14), (1, -4.85, 14),
                             (1, -14, -11.15)):
        span = end - start
        z = (start + end) / 2
        box("GarageReveal", (side * 10.41, 2.86, z), (0.08, 5.58, span), graphite)
        box("GarageWainscot", (side * 10.35, 0.78, z), (0.06, 1.12, span), petrol)
        box("GarageSkirt", (side * 10.33, 0.17, z), (0.1, 0.15, span), steel)
        box("GarageDatum", (side * 10.34, 1.39, z), (0.07, 0.045, span), brass)
        box("GarageCove", (side * 10.35, 5.24, z), (0.08, 0.06, span), amber)
        count = max(1, round(span / 2.6))
        for i in range(count):
            middle = start + (i + 0.5) * span / count
            box("GaragePanel", (side * 10.34, 3.32, middle),
                (0.08, 3.55, span / count - 0.12), petrol)
            for offset in (-0.19, -0.095, 0, 0.095, 0.19):
                box("GarageFin", (side * 10.27, 3.32, middle + offset),
                    (0.095, 3.54, 0.04), brass if offset == 0 else graphite)
        for edge in (start + 0.12, end - 0.12):
            box("GarageSconce", (side * 10.25, 2.87, edge), (0.16, 4.6, 0.16), graphite)
            box("GarageStrip", (side * 10.16, 2.87, edge), (0.028, 4.44, 0.06), led)

    # Backlit house number faces the road. Right on this wall is positive Z.
    box("GarageAddressFrame", (10.19, 3.23, 0), (0.10, 3.22, 6.12), brass)
    box("GarageAddress", (10.12, 3.23, 0), (0.08, 3.12, 6.02), graphite)
    for z, levels in ((-1.43, (2.25, 3.23, 4.21)), (1.43, (4.21,))):
        for y in levels:
            box("GarageNumeral", (10.055, y, z), (0.065, 0.11, 1.05), led)
        box("GarageNumeral", (10.055, 3.23, z + 0.47), (0.065, 1.85, 0.11), led)
    box("GarageNumeral", (10.055, 3.23, 0), (0.065, 2.07, 0.11), led)
    beam("GarageNumeral", (10.055, 3.9, -0.39), (10.055, 4.21, 0), 0.105, led)

    # Suspended double light frames over the vehicle and workshop aisles.
    for z, width in ((0, 4.7), (-8.7, 3.8), (8.7, 3.8)):
        length = 12 if z == 0 else 15
        for side in (-1, 1):
            edge = z + side * width / 2
            x = -1 + side * length / 2
            for height, thickness, depth, mat in (
                (5.72, 0.24, 0.16, graphite), (5.63, 0.22, 0.035, brass),
                (5.59, 0.135, 0.05, led),
            ):
                box("GaragePendant", (-1, height, edge), (length + thickness, depth, thickness), mat)
                box("GaragePendant", (x, height, z), (thickness, depth, width - thickness), mat)
            for px in (-length / 2, 0, length / 2):
                cylinder("GarageRod", (px - 1, 5.9, edge), 0.026, 0.2, steel, sides=8)
    for side in (-1, 1):
        for i, mat in enumerate((steel, petrol, brass)):
            z = side * (4.62 + i * 0.29)
            cylinder("GaragePipe", (0, 5.81, z), 0.092, 20.86, mat, axis="x")
            for x in (-9, -5, -1, 3, 7, 10):
                cylinder("GarageCollar", (x, 5.81, z), 0.115, 0.09, graphite, axis="x")
        for x in (-9, -5, -1, 3, 7, 10):
            box("GarageBracket", (x, 5.68, side * 4.91), (0.1, 0.07, 1.03), steel)
            for z in (4.45, 5.37):
                box("GarageHanger", (x, 5.84, side * z), (0.06, 0.32, 0.045), steel)
