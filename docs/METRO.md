# Outer Indianapolis buildings and green space

Built on 2026-12-11. [The streaming index](../public/metro/index.json) identifies 476 occupied 1,600 m tiles. The layer uses the same 1:1 horizontal projection as the roads. Monument Circle is the origin, east is +X, north is −Z and up is +Y. The source rectangle spans 39.63° to 39.93° N and 86.34° to 85.94° W. It follows the [shared project crop](../tools/metro/region.json), so it can include neighboring areas and omit parts of Marion County.

## Coverage

| Output | Build count |
| --- | ---: |
| Building outlines from OpenStreetMap | 324,758 |
| Additional Microsoft building outlines | 42,408 |
| Total outer buildings | 367,166 |
| Buildings with nearby street bearings | 358,999 |
| Green polygons after clipping | 11,395 |
| Mapped green area | 142.314 km² |
| Render triangles across the entire layer | 9,504,398 |
| Separate collision triangles across the entire layer | 5,366,428 |
| Compressed GLBs | 132,569,464 bytes |
| Full public folder including index and license | 132,630,487 bytes |
| Largest tile | 1,188,976 bytes |

The combined extract contains 385,851 solid outlines. The build removes 18,667 centroids inside the four detailed districts and another 18 inside [15 landmark boxes](../tools/metro/sites.json). Buildings crossing a boundary stay whole with their owning tile. Green polygons are cut precisely at the detailed district boundaries. Landmark boxes affect buildings only.

The 142.314 km² figure measures projected polygons after overlap removal. It includes 81.136 km² of woods and scrub, 23.282 of grass and meadow, 18.047 of park and garden, 11.787 of golf course, 5.310 of cemetery and 2.751 of grass sports fields. Some land is private. Mapped water, surface parking, pools and hard courts mask the ground cover. The layer contains no roads, water meshes or general ground plane.

## Rebuild

Run from the repository root with the project's npm dependencies installed, Node 22.23.2 and Blender 5.3. The normal path needs only the committed [regional snapshot](../data/osm/metro/source.json) and tools. It runs Blender in factory background processes and leaves interactive sessions alone.

```sh
node tools/metro/build.mjs
```

Set `BLENDER_BIN` for a custom executable. The default on Windows is Blender 5.3 under Program Files, with `blender` on PATH as a fallback. `METRO_JOBS` limits parallel Blender processes to 1–8, defaulting to at most three. The published build used two. `METRO_DETAIL` defaults to 2 for house doors, glazing and large shopfronts. Level 1 keeps shopfronts only, and 0 generates shells only.

For a source rebuild, `node tools/metro/build.mjs --refresh` uses uv, Python 3.12, osmium 4.4.0 and Shapely 2.2.0. It reuses the cached Indiana PBF and two Microsoft files after SHA-256 checks, downloading missing inputs if still hosted. The dated PBF can expire upstream. The normal build bypasses these downloads. The final production run used `--snapshot` after running the three extractors independently. This mode replaces the compressed snapshot from complete local NDJSON extracts and then runs the normal tile build.

1. [parks.py](../tools/metro/parks.py) assembles OSM polygons and holes, simplifies at 0.4 m, subtracts masks and higher-priority cover on a 5 cm grid and drops fragments below 2 m². It also exports 3,381 land-use polygons ordered smallest first.
2. [buildings.py](../tools/metro/buildings.py) keeps exterior rings whose first vertex falls within the crop. It simplifies at 0.35 m, removes invalid shapes, structures up to 1 m², non-solid classes and outlines intersecting selected at-grade road centerlines. Microsoft additions must clear retained OSM outlines by over 1 m and the selected road centerlines by over 4 m. These heuristics cannot guarantee clearance from every widened road or driveway.
3. [frontage.py](../tools/metro/frontage.py) estimates direction to the nearest selected surface street within 100 m. Only the bearing is retained. No addresses or names enter the shipped models.
4. [source.mjs](../tools/metro/source.mjs) splits compressed inputs at complete record boundaries. Building rows are `[ring, height, buildingType, footprintSource, heightSource, streetBearing]`. Area rows are `[ring, holes, class]`. Rings are unclosed arrays of metre pairs `[x,z]`. Bearings are degrees from east toward south, or null.
5. [partition.mjs](../tools/metro/partition.mjs) applies exclusions, assigns whole footprints by area centroid, infers missing uses and estimates residual heights. [tiles.py](../blender/metro/tiles.py) builds indexed facades, pitched or flat roofs, separate wall proxies and green surfaces in 400 m groups.
6. [pack.mjs](../tools/metro/pack.mjs) rounds horizontal building coordinates to 1/16 m and vertical coordinates to 1/32 m, drops collapsed triangles, packs opaque vertex colors, welds, reorders and compresses. Green surfaces keep 1/64 m horizontal precision at Y = −0.19 m. The nominal building base of −0.28 m rounds to −0.28125 m. The build rejects GLBs of 5 MB or more and a tile set plus index of 140 MB or more. It switches the index after publishing the hashed files.

## Runtime contract

Each entry in `tiles` has a stable `key`, a content-hashed `file` relative to `public/metro/`, `bounds` in the order `[minX,minZ,maxX,maxZ]` and compressed `bytes`. Bounds enclose actual vertices, including footprints that extend beyond their nominal tile. Use the index from the same asset base as the game. Load only nearby tiles.

Render `Metro_*` with the untextured `CC_Metro` standard material, normalized linear RGBA8 colors and flat shading. Positions remain world-space floats. Normal attributes are omitted. Preserve flat shading if reconstructing materials in a worker. Send only the separate `COL_metro_*` meshes to static physics. These transparent open perimeter walls stop at the lower of the eave and 4 m. They provide no floor or roof collision.

## Decisions and limits

- Bulk [Geofabrik Indiana](https://download.geofabrik.de/north-america/us/indiana.html) and two [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) partitions keep acquisition independent of interactive map services. OSM takes priority at overlaps. Microsoft supplies missing geometry and estimated heights from imagery. The two sources can differ in date and alignment.
- Heights use 3 explicit OSM tags, 1,594 floor counts at 3.4 m per level, 326,989 Microsoft estimates and 38,580 deterministic fallbacks. An image estimate can match an OSM outline only when an interior point lies inside it and the area ratio is between 0.5 and 2. Microsoft estimates have a 2.4 m floor. Heights are treated as eaves, with decorative roof peaks above them. The 1:1 scale does not imply surveyed elevations or facades.
- Land-use, footprint size and height guide 299,463 unspecified building types. Frontage hints orient decorative panels. Roof shapes, colors, entrances and windows are procedural. Interior courtyards are filled. Facades can repeat and some sites may be missing, duplicated or misclassified.
- The first package exceeded the size target at 149.13 MB. Rounding to binary grids reduced the cost of world-space positions and made room for house detail. This uses the project's [glTF Transform](https://github.com/donmccurdy/glTF-Transform) 4.5.1 and [meshoptimizer](https://github.com/zeux/meshoptimizer) 1.3.0, both MIT. Local encoder and Three r187 loader source were inspected for [EXT_meshopt_compression](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Vendor/EXT_meshopt_compression/README.md) and flat-shading behavior.
- The figures above are extraction and production packaging results. Game testing, rendered inspection, collision behavior, frame timing, cross-platform reproducibility and streaming memory remain unverified. The next integration pass should drive across district and landmark seams on both backends.

## Attribution

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Geofabrik snapshot dated 2026-12-11, replication timestamp 21:21:20 UTC. The projected regional database, index and derived map geometry are offered under ODbL 1.0. The snapshot manifest records the pinned PBF URL and digest. The processing scripts and compressed regional data are included with this repository.

Microsoft Global ML Building Footprints, 2026-11-12 release, quadkeys `032000103` and `032000121`. Microsoft inputs are available under [CDLA Permissive 2.0](../public/metro/CDLA-Permissive-2.0.txt). The license text ships beside the index. Original procedural meshes and palettes use no external rendering assets.
