"""Ground-level private motor court and tower for the 317 residence."""

from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import equipment
import facade
import garage
from kit import beam, box, collision, cylinder, link_batches, material


def podium() -> None:
    wall = material("PodiumSlate", "#303A42", 0.06, 0.67)
    stone = material("PodiumStone", "#D8C6AA", 0.02, 0.65)
    metal = material("PodiumBronze", "#C89558", 0.62, 0.31)
    floor = material("PodiumPolishedBasalt", "#778089", 0.09, 0.32)
    light = material("PodiumWash", "#FFCE81", emission=2.6)
    box("Floor", (0, -0.088, 0), (21.6, 0.2, 29), floor)
    box("Transfer", (0, 6.125, 0), (21.6, 0.25, 29), wall)
    collision("Transfer", (0, 6.125, 0), (21.6, 0.25, 29))
    # The west side has two separate returns. The city already supplies the road
    # and drive surface, so there is no separate threshold in the physics mesh.
    for x, z, width, depth in [
        (10.57, 0, 0.24, 28.3),
        (-10.57, -9.925, 0.24, 8.45),
        (-10.57, 9.925, 0.24, 8.45),
        (0, -14.27, 21.38, 0.24),
        (0, 14.27, 21.38, 0.24),
    ]:
        box("Wall", (x, 3, z), (width, 6, depth), wall)
        collision("Wall", (x, 3, z), (width + 0.22, 6, depth if x < 0 else depth + 0.22))
    for side in (-1, 1):
        for i in range(12):
            x = (i - 5.5) * 1.8
            box("Cladding", (x, 3, side * 14.44), (1.78, 5.94, 0.11), stone, 0.012)
            if i % 3 == 1:
                box("Inlay", (x, 3.1, side * 14.493), (0.07, 4.9, 0.014), metal)
        for i in range(8):
            z = side * (i + 0.5) * 1.8
            box("Back", (10.74, 3, z), (0.11, 5.94, 1.78), stone)
        for i in range(5):
            z = side * (6.75 + 1.71 * i)
            box("Pier", (-10.74, 3, z), (0.11, 5.94, 1.68), stone, 0.012)
            for offset in (-0.51, 0, 0.51):
                box("Rib", (-10.793, 3.23, z + offset), (0.014, 5.32, 0.065), metal)
        box("Return", (-10.56, 3, side * 5.81), (0.48, 6, 0.22), metal)
        box("Reveal", (-10.56, 2.94, side * 5.704), (0.12, 5.8, 0.02), light)
        box("Sill", (-10.73, 0.25, side * 10.18), (0.14, 0.5, 8.64), wall)
    box("Portal", (-10.56, 5.87, 0), (0.48, 0.26, 11.4), metal)
    box("PortalStrip", (-10.56, 5.735, 0), (0.12, 0.016, 11.42), light)
    collision("Portal", (-10.56, 5.87, 0), (0.48, 0.26, 11.4))


def lift() -> None:
    black = material("LiftOnyx", "#17212B", 0.24, 0.28)
    bronze = material("LiftBrass", "#D7AB6F", 0.57, 0.31)
    steel = material("LiftBrushed", "#85939C", 0.53, 0.38)
    wood = material("LiftWalnut", "#90573B", 0.0, 0.56)
    ivory = material("LiftIvory", "#FFE1AC", emission=2.5)
    mint = material("LiftAccess", "#68F3D4", emission=1.7)
    box("Lobby", (10.31, 2.85, -8), (0.29, 5.7, 6.28), black)
    collision("Lobby", (10.18, 2.85, -8), (0.56, 5.7, 6.28))
    for side in (-1, 1):
        for i in range(12):
            z = -8 + side * (1.54 + 0.134 * i)
            box("Batten", (10.10, 2.84, z), (0.14, 5.55, 0.109), wood, 0.012)
        box("LiftDoor", (10.07, 1.6, -8 + side * 0.61), (0.19, 3.18, 1.199), steel, 0.015)
        box("Portal", (10, 1.73, -8 + side * 1.34), (0.31, 3.46, 0.23), bronze, 0.02)
        box("LitEdge", (9.84, 1.73, -8 + side * 1.34), (0.024, 3.31, 0.049), ivory)
        box("Inset", (9.971, 1.63, -8 + side * 0.96), (0.015, 3.12, 0.047), bronze)
        for y in (3.8, 4.11):
            beam("Up", (10.01, y, -8 + side * 0.33), (10.01, y + 0.25, -8), 0.06, ivory)
    box("Lintel", (10, 3.33, -8), (0.31, 0.26, 2.56), bronze, 0.02)
    box("CallPlate", (9.94, 1.34, -6.19), (0.18, 0.8, 0.31), black, 0.025)
    for y in (1.23, 1.49):
        cylinder("Call", (9.843, y, -6.19), 0.082, 0.02, bronze, axis="x", sides=20)
        cylinder("Ring", (9.83, y, -6.19), 0.059, 0.017, mint, axis="x", sides=20)
    for i in range(8):
        x = 6.1 + i * 0.5
        box("Landing", (x, 0.016, -8), (0.49, 0.01, 3.56), black)
    for z in (-6.2, -9.8):
        box("LandingInlay", (7.85, 0.017, z), (4.0, 0.012, 0.047), bronze)
    # Reader on the right edge of the painted pedestrian lane, facing west.
    box("Kiosk", (6.06, 0.78, -5.4), (0.38, 1.54, 0.62), black, 0.042)
    collision("Kiosk", (6.06, 0.78, -5.4), (0.42, 1.56, 0.64))
    for y in (0.12, 1.49):
        box("Trim", (6.06, y, -5.4), (0.39, 0.05, 0.63), bronze, 0.008)
    box("Display", (5.867, 1.21, -5.4), (0.028, 0.38, 0.45), steel, 0.012)
    box("Card", (5.84, 1.23, -5.4), (0.03, 0.26, 0.37), black, 0.014)
    for a in range(3):
        box("LCD", (5.82, 1.3 - a * 0.067, -5.43), (0.015, 0.021, 0.24 - 0.05 * a), mint)
    box("Reader", (5.858, 0.92, -5.4), (0.042, 0.029, 0.26), mint)


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    podium()
    lift()
    facade.build()
    garage.build()
    equipment.build()
    link_batches()
    bpy.ops.export_scene.gltf(
        filepath=str(HERE.parents[1] / ".cache" / "tower.glb"),
        export_format="GLB", export_yup=True, export_animations=False,
        export_texcoords=False, export_cameras=False, export_lights=False,
    )


if __name__ == "__main__":
    main()
