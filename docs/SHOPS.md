# Circle City storefronts

The retail layer contains 110 street entrances on 104 building fronts. The shops and brands are fictional. Footprints and road centerlines come from the projected city map, © OpenStreetMap contributors, [ODbL 1.0](https://www.openstreetmap.org/copyright). The derived site data carries the same license. The models use Blender geometry, its built-in font and vertex colors. There are no external textures, logos or font files.

| Area | Entrances |
| --- | ---: |
| North Meridian near Court Street | 10 |
| Other central streets | 32 |
| Massachusetts Avenue | 20 |
| Virginia Avenue and Fountain Square vicinity | 20 |
| Broad Ripple | 18 |
| Speedway | 10 |

## Rebuild order

From the repository root with the existing npm dependencies and Blender installed, run the following commands. Set BLENDER_BIN if the executable is outside the standard Windows Blender 5.3 location and PATH.

1. Run `npm run worldgen` to populate `.cache/downtown.json`.
2. Run `node tools/shops/build.mjs` before city and street geometry generation. The faster `--fronts-only` option writes just the placement inputs.
3. Rebuild the city's district detail and streets whenever the selected walls change. Both generators consume `.cache/shops/fronts.json`, an array of OSM building ID and zero-based edge pairs in the winding used by `common.polygon`. Without those reservations, old awnings and other signs can cover the new windows.

The reproducible Meridian input is [entrances.json](../tools/shops/entrances.json). The four original entries are copied unchanged into the beginning of [the index](../public/shops/index.json). A shop's x and z locate its entrance at ground height, in metres east and south of Monument Circle. Yaw is radians about Three's +Y, with +Z pointing out. For those four shops the supplied yaw differs from the measured wall normal by 0.042 to 0.077 radians. The export uses the wall angle to avoid burying the ends in masonry and preserves the supplied portal pose. Six additional storefronts follow the remaining usable stretches on either side of Court Street.

[Placement](../tools/shops/place.mjs) checks a street-facing wall normal against a named road segment, subtracts half the road width and samples five approaches across the proposed facade for footprint obstructions. District quotas, building heights, spacing and road setbacks control the distribution. This is visual placement based on approximate geometry. Intervening street furniture, sidewalk walkability and door interactions require in-game review.

## Geometry and streaming

The [Blender exporter](../blender/shops/export.py) assembles recessed windows, framed doors, hardware, signs and merchandise. Pork Authority has a scalloped valance and lunch counter. Ripple Records displays vinyl sleeves and speakers. Gridwear has numbered shirts, jackets and sneakers. Circle Market has crates of fruit, baguettes and citrus medallions. Storefronts project up to 0.55 m and remain below 4.5 m. Display cases are shallow opaque sets. Existing building proxies provide the wall collision. Room transitions belong to the game.

Meshes are merged by 200 m cell into `Streetscape_*` and `Neon_*` groups for the city's material assignment. A dedicated Meridian pack and 600 m groups elsewhere reduce request count. World-space float positions preserve close lettering layers. The builder welds and reorders meshes, uses Meshopt filter compression and writes SHA-256-named GLBs plus relative filenames, byte counts, ground bounds and portal records in the index.

The Blender 5.3.1 factory-startup build produced 22 GLBs totaling 5,849,976 bytes and 352,484 triangles across all districts. Meridian used 494,196 bytes and 29,737 triangles. These are export totals. Runtime performance, portal traversal and visuals are part of the integrated game QA.
