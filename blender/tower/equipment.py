"""Private motor court fittings, in metres in the home's Y-up frame."""

from math import cos, sin, tau

from kit import beam, box, collision, cylinder, material


def build() -> None:
    rubber = material("EquipRubber", "#141922", roughness=0.8)
    enamel = material("EquipPetrol", "#244452", metallic=0.35, roughness=0.28)
    steel = material("EquipSteel", "#ACB9BC", metallic=0.68, roughness=0.3)
    brass = material("EquipChampagne", "#D6AA6C", metallic=0.55, roughness=0.27)
    stone = material("EquipPorcelain", "#E2D9C4", roughness=0.36)
    red = material("EquipOxide", "#AE3C2F", metallic=0.24, roughness=0.28)
    task = material("EquipTask", "#FFE5B6", emission=3.2)
    led = material("EquipCharge", "#66F5D8", emission=2.4)

    # South wall. Continuous counter with recessed kick plate and six drawer banks.
    box("EquipPlinth", (0, 0.095, 13.52), (8.1, 0.17, 0.84), rubber)
    box("EquipBase", (0, 0.54, 13.52), (8.28, 0.8, 1.02), rubber)
    box("EquipSlab", (0, 0.98, 13.48), (8.36, 0.08, 1.23), stone, bevel=0.018)
    box("EquipEdge", (0, 0.929, 12.91), (8.31, 0.022, 0.061), brass)
    collision("EquipBench", (0, 0.51, 13.47), (8.36, 1.02, 1.21))
    for i in range(6):
        x = (i - 2.5) * 1.38
        finish = red if i in (0, 5) else enamel
        for y, height in [(0.29, 0.25), (0.52, 0.18), (0.70, 0.14), (0.86, 0.13)]:
            box("EquipDrawer", (x, y, 12.98), (1.345, height, 0.082), finish)
            box("EquipPull", (x, y + height * 0.31, 12.924), (1.19, 0.024, 0.04), steel)

    box("EquipBack", (0, 1.84, 13.953), (8.3, 1.64, 0.18), enamel)
    for i in range(10):
        box("EquipSlat", (0, 1.12 + i * 0.157, 13.85), (8.2, 0.022, 0.033), rubber)
    box("EquipHood", (0, 2.75, 13.58), (8.36, 0.19, 0.94), rubber, bevel=0.02)
    box("EquipLight", (0, 2.646, 13.19), (8.17, 0.032, 0.1), task)
    box("EquipLip", (0, 2.74, 13.105), (8.24, 0.025, 0.02), brass)

    # Graduated ring spanners, insulated drivers and a benchtop vise.
    for i in range(9):
        x = -3.79 + i * 0.212
        length = 0.68 - i * 0.045
        radius = 0.081 - i * 0.004
        box("EquipSpanner", (x, 2.24 - length / 2, 13.75), (0.045, length, 0.03), steel)
        for y in (2.24, 2.24 - length):
            cylinder("EquipRing", (x, y, 13.75), radius, 0.052, steel, axis="z", sides=8)
            cylinder("EquipSocket", (x, y, 13.72), radius * 0.61, 0.016, rubber, axis="z", sides=6)
    box("EquipRail", (-1.49, 1.94, 13.743), (1.15, 0.055, 0.21), brass)
    for i in range(6):
        x = -1.93 + i * 0.18
        cylinder("EquipGrip", (x, 2.105, 13.72), 0.051, 0.29, red, sides=8)
        cylinder("EquipShank", (x, 1.78, 13.72), 0.016, 0.36, steel, sides=6)
    cylinder("EquipViseBase", (-3.35, 1.06, 13.15), 0.21, 0.08, rubber)
    box("EquipVise", (-3.35, 1.19, 13.15), (0.51, 0.22, 0.24), red, bevel=0.022)
    for x in (-3.46, -3.24):
        box("EquipJaw", (x, 1.33, 13.15), (0.095, 0.1, 0.28), steel)
    cylinder("EquipScrew", (-3.7, 1.22, 13.15), 0.037, 0.25, steel, axis="x")
    cylinder("EquipHandle", (-3.8, 1.22, 13.15), 0.017, 0.35, steel)

    # Wall diagnostics, an illuminated power rail and three stacked parts bins.
    box("EquipConsole", (0.77, 1.884, 13.71), (2.35, 1.18, 0.16), rubber, bevel=0.035)
    box("EquipDisplay", (0.77, 1.884, 13.62), (2.23, 1.06, 0.032), enamel)
    for i, height in enumerate((3, 5, 2, 4, 6, 5, 8, 7, 5, 6, 4, 9, 7, 6)):
        box("EquipGraph", (-0.2 + i * 0.135, 1.5 + height * 0.04, 13.592),
            (0.074, height * 0.08, 0.025), led if i < 10 else brass)
    for i in range(3):
        y = 1.235 + i * 0.41
        box("EquipBin", (3.09, y, 13.552), (1.46, 0.394, 0.61), rubber, bevel=0.015)
        box("EquipLatch", (3.09, y, 13.223), (0.42, 0.09, 0.063), brass)
        for x in (2.58, 3.6):
            box("EquipStrap", (x, y, 13.245), (0.07, 0.384, 0.043), steel)

    # Full-height lockers and four alloy wheels displayed on a lit rack.
    box("EquipCloset", (-6, 1.425, 13.48), (3.5, 2.82, 1.04), rubber, bevel=0.025)
    collision("EquipCloset", (-6, 1.42, 13.45), (3.5, 2.84, 1.21))
    for i in range(4):
        x = -7.29 + i * 0.86
        box("EquipDoor", (x, 1.47, 12.936), (0.835, 2.62, 0.09), enamel)
        box("EquipBar", (x + (-1) ** i * 0.325, 1.37, 12.841), (0.032, 0.86, 0.103), brass)
        for row in range(4):
            box("EquipVent", (x, 2.31 + 0.065 * row, 12.884), (0.52, 0.024, 0.02), rubber)
    box("EquipRack", (6, 1.4, 13.73), (3.52, 2.77, 0.43), enamel)
    collision("EquipRack", (6, 1.4, 13.49), (3.52, 2.8, 1.03))
    for y in (0.3, 1.51, 2.72):
        box("EquipShelf", (6, y, 13.48), (3.52, 0.09, 1.02), rubber)
        box("EquipStrip", (6, y - 0.046, 13.031), (3.46, 0.022, 0.081), task)
    for x in (5.22, 6.78):
        for y in (0.85, 2.06):
            cylinder("EquipTyre", (x, y, 13.32), 0.505, 0.4, rubber, axis="z", sides=24)
            cylinder("EquipRim", (x, y, 13.116), 0.379, 0.046, steel, axis="z", sides=24)
            cylinder("EquipDisc", (x, y, 13.09), 0.346, 0.02, rubber, axis="z", sides=24)
            for spoke in range(5):
                angle = tau * spoke / 5
                tip = (x + cos(angle) * 0.36, y + sin(angle) * 0.36, 13.077)
                beam("EquipSpoke", (x, y, 13.077), tip, 0.063, brass)
            cylinder("EquipHub", (x, y, 13.05), 0.091, 0.066, steel, axis="z")

    # North wall. Twin charging stations flanking a bank of modular batteries.
    box("EquipPower", (-2.5, 1.2, -13.59), (3.55, 2.37, 0.89), rubber, bevel=0.03)
    collision("EquipPower", (-2.5, 1.2, -13.55), (3.55, 2.4, 0.96))
    for i in range(3):
        x = -3.66 + 1.16 * i
        for j in range(4):
            y = 0.39 + 0.55 * j
            box("EquipBattery", (x, y, -13.13), (1.128, 0.52, 0.12), stone, bevel=0.018)
            box("EquipReader", (x, y, -13.066), (0.53, 0.094, 0.023), rubber)
            box("EquipStatus", (x - 0.061, y, -13.05), (0.34, 0.032, 0.013), led)
    for x in (-5.86, 0.86):
        box("EquipStation", (x, 1.26, -13.72), (1.24, 2.49, 0.61), enamel, bevel=0.07)
        collision("EquipStation", (x, 1.26, -13.61), (1.24, 2.52, 0.86))
        box("EquipPanel", (x, 1.82, -13.4), (1.05, 1.11, 0.16), stone, bevel=0.046)
        box("EquipGlass", (x, 1.84, -13.31), (0.82, 0.77, 0.08), rubber, bevel=0.025)
        for j in range(6):
            box("EquipMeter", (x - 0.275 + j * 0.11, 1.84, -13.26), (0.076, 0.21, 0.029),
                led if j < 5 else enamel)
        box("EquipCrown", (x, 2.406, -13.395), (1.04, 0.045, 0.08), led)
        for dx in (-0.38, 0.38):
            cylinder("EquipPort", (x + dx, 1.13, -13.334), 0.106, 0.233, rubber, axis="z")
            cylinder("EquipPlug", (x + dx, 1.13, -13.225), 0.082, 0.116, brass, axis="z")
        # Keep each cable stowed against its pedestal.
        points = [(x - 0.38, 1.13, -13.17)]
        for i in range(13):
            angle = tau * i / 24
            points.append((x - 0.38 * cos(angle), 0.62 - 0.38 * sin(angle), -13.17))
        points.append((x + 0.38, 1.13, -13.17))
        for a, b in zip(points, points[1:]):
            beam("EquipCable", a, b, 0.043, rubber)
