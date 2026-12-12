# Meridian shop interiors

Run `node tools/interiors/build.mjs` at the repository root with the project npm dependencies and Blender 5.3.1. Set `BLENDER_BIN` if Blender is outside its standard Windows location and off PATH. The command starts background Blender with factory settings, stages uncompressed meshes in `.cache/interiors/`, and writes four Meshopt GLBs and `public/interiors/index.json`. Each filename includes the first 12 hex digits of the compressed file's SHA-256. The index is the authoritative list of current assets.

| Shop | Kind | Furnishings | Triangles | Primitives | GLB bytes |
| --- | --- | --- | ---: | ---: | ---: |
| Pork Authority | diner | Vinyl booths, pie display, tenderloin plates, stools, pig marquee and fountain | 28,114 | 8 | 407,832 |
| Ripple Records | records | Illustrated sleeves, tiered record bins, listening stations, waveform wall and LP rug | 48,994 | 8 | 729,088 |
| Gridwear | apparel | Racing suits, caps, jackets, helmet displays, pit markings and checkered counter | 46,974 | 7 | 762,876 |
| Circle Market | market | Produce crates, bakery, drink cases, snack shelves, pricing and citrus posters | 48,424 | 8 | 726,140 |

## Runtime contract

Match `rooms[].kind` to the storefront. Load `file` relative to the asset base's `interiors/` directory with Meshopt decoding. Keep vertex colors on the interior and metal meshes and preserve the `EMIS_` materials on the lit mesh. The room has no embedded lights, cameras, characters, textures or physics bodies. Models, merchandise designs and lettering geometry are scripted locally using Blender primitives and its built-in typeface. No outside artwork or OSM geometry is included in these files.

The origin is the entrance threshold. The room spans X from −6 to 6 m and Z from −10 to 0 m, with floor Y = 0 and ceiling Y = 4.2 m. Spawn at (0, 0, −1.22) looking along −Z. Keep movement inside the footprint. Each obstacle is a local [minX, minZ, maxX, maxZ] rectangle for furniture, before adding the player's radius. The front door and diffuse illuminated windows are static. Entering or leaving requires the game transition.

The clerk and two guests each use [x, z, yaw] with yaw in radians. Zero faces −Z and π faces +Z. The till uses [x, z] and marks the **customer's standing point** in front of the counter. The centered 2.6 m approach aisle is free of furniture up to the checkout. The shop shell and fixture colors are fixed. Actual character placement, lighting, interactions and camera clipping depend on the runtime.

## Art previews

Run `blender -b --factory-startup --python-exit-code 1 --python blender/interiors/previews.py` for optional 1024 × 576 doorway renders in `.cache/interiors/`. Append `-- diner` to render only the diner. The preview adds four area lights and a temporary camera after export. These images show the source assets in Cycles. Runtime appearance, movement and performance require separate in-game QA.
