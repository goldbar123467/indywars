# Circle City landmark tiles

Five optional streaming tiles extend the outer metro. Read [the manifest](../public/sites/index.json) and resolve each `file` relative to its directory, under the configured asset base. Bounds use `[minX, minZ, maxX, maxZ]` in meters rounded outward. The GLBs contain world positions, with east along X, height along Y and south along Z. Use distance to the bounds for streaming. A center-only cutoff would lose the ends of the airport tile.

## Rebuild

Run `node tools/sites/build.mjs` after the project's usual dependency setup. This standalone entry point uses Blender background factory startup and the existing shared mesh helpers. Set `BLENDER_BIN` to override Blender on PATH or the standard Blender 5.3 Windows install. Node 22.23.2 and Blender 5.3.1 produced the committed tiles. No live Blender connection, network access, raw PBF or new dependencies are required.

1. The [site catalog](../data/osm/sites/landmarks.json) stores the OSM source, way IDs, labels and 15 building replacement rectangles. `node tools/sites/build.mjs --exclusions-only` writes just `.cache/sites-exclude.json`. The metro builder also has a copy in [tools/metro/sites.json](../tools/metro/sites.json). Keep it synchronized when footprints change. Filter building centroids inside any rectangle and retain roads, parks and water.
2. [The exporter](../blender/sites/export.py) runs each script's `build(s)` in a fresh scene. It converts the projected plan to Blender coordinates `(x, -z, y)`. The +Y-up GLB export restores the game axes. Raw GLBs stay under `.cache/sites/`.
3. [The packer](../tools/sites/build.mjs) strips proxy materials and normals, deduplicates, prunes, welds and reorders geometry. Meshopt FILTER preserves float positions for thin layers at long distances from the origin. The first 12 hex digits of SHA-256 identify the content. A tile at or above 5,000,000 bytes fails the build.
4. Render `Site_*` with vertex colors and normals. Use only the indexed `COL_site_*` companion for static trimesh collision. Each tile has one visible primitive and one proxy. The buildings use a single level of detail, passive exterior scenery and opaque colored glazing. No textures or logos ship with these models.

## Export on 2026-12-11

Counts are from the factory build before compression. Byte counts are for the compressed GLBs and exclude the index. The points below are reference coordinates for locating the sites.

| Tile | Reference X, Z (m) | Visible triangles | Proxy triangles | Bytes |
| --- | --- | ---: | ---: | ---: |
| [Crosswind International](../blender/sites/airport.py) | −11905, 5899 | 27,612 | 2,224 | 453,004 |
| [Ribbon Mile Fairgrounds](../blender/sites/fairgrounds.py) | 2097, −6655 | 22,110 | 300 | 323,224 |
| [Southside Glasshouse & Sunken Gardens](../blender/sites/garfield.py) | 1367, 4047 | 23,632 | 884 | 397,468 |
| [Lake Road Observatory & Redbrick Fieldhouse](../blender/sites/campus.py) | −1141, −8107 and −787, −8344 | 25,412 | 48 | 389,060 |
| [Riverbend Museum & Sculpture Gardens](../blender/sites/gallery.py) | −2294, −6379 | 30,476 | 624 | 462,868 |
| **Combined** | | **129,242** | **4,080** | **2,025,624** |

## Map basis and interpretation

© OpenStreetMap contributors (ODbL). The [Geofabrik Indiana extract](https://download.geofabrik.de/north-america/us/indiana.html) dated 2026-12-11 supplied the mapped plans. The catalog records its SHA-256. The projected coordinates, footprint selections, derived layout data and exclusion boxes are available under [ODbL 1.0](https://www.openstreetmap.org/copyright). The original architecture scripts use simplified plans at ground scale. The projection is `x = (lon + 86.158043) × 111320 × cos(39.768522°)` and `z = (39.768522 − lat) × 111132`. Heights, facade subdivisions, planting and ornaments are artistic estimates unless specified. Reference material informed the shapes only. All meshes, decorative motifs and lettering were built in Python.

- **Airport.** Two concourses, circular skylight, garage, elevated pedestrian bridge, tower and annex. The tower uses 340 ft from [way 604370022](https://www.openstreetmap.org/way/604370022). The two curb roads share one grade. The script recesses the facade and leaves 7.3 m below the bridge. The apron covers only the central area. No functional airport operations or parking decks.
- **Fairgrounds.** [The state fair venue directory](https://www.indianastatefairgrounds.com/p/facilityrental/venues) and [Visit Indy](https://www.visitindy.com/directory/indiana-state-fairgrounds-and-event-center/) informed the covered stand, arena and two show halls. The clay oval follows the OSM raceway centerline. Ground-level road surfaces take precedence at crossings.
- **Garfield Park.** The [city park plan](https://parks.indy.gov/wp-content/uploads/2024/05/Garfield-Park-Master-Plan.pdf#page=14) and [conservatory history](https://www.garfieldgardensconservatory.org/aboutus) informed the framed glasshouse, nursery wings, formal beds, urns and three pools. The gardens use shallow relief on flat terrain. Water jets are static.
- **Campus.** The [observatory](https://indyencyclopedia.org/holcomb-observatory-and-planetarium/) has a faceted dome with a meridian slot, limestone wings and an original bronze star pattern. The [fieldhouse](https://stories.butler.edu/the-history-of-hinkle-fieldhouse/) has a ribbed barrel roof, brick piers, high window arches and a west annex.
- **Museum.** The [entrance pavilion](https://www.visitindy.com/things-to-do/museums-attractions/newfields/) and [aerial layout](https://indyencyclopedia.org/art-association-of-indianapolis/) informed the round glazed entrance, gallery block and tiered outdoor theater. A circular fountain and original twisted ribbon sculptures mark the garden approach.

## Remaining integration work

Collision approximates the main structures, major basins and selected obstacles. Fine furnishings, roof shells, stairs, garden ornaments and vegetation may extend beyond the proxies. The global map supplies the ground. Update the streaming client and check both renderers, grade transitions, duplicate shells, proxy clearance, pop-in, actual draws and frame times in the game. The asset build alone provides no in-game measurements.
