# Outdoor advertising

The four first-block stores have illustrated, double-sided blades on North Meridian Street. A cantilevered 8.8 × 4.4 m display looks south toward the starting car from the west side of Meridian just below Court Street. Two 10 × 5 m displays stand on roofs above Washington Street and northwest of Monument Circle. Ten upper-wall prints cover downtown, Mass Ave, Fountain Square, Broad Ripple and the Canal.

## Integration

Construct `new Advertising(view, game)` once and call `sync(dt)` each frame with simulation seconds. Pass zero when paused. This is a decorative scene layer with no HUD elements, colliders, game-state changes or additional lights. Hardware loads asynchronously. If the file is unavailable, the upper-wall prints remain and the suspended signs stay hidden.

The three displays share a 27-second cycle of Crossroads 500 Race Week, Gridwear and WLOP 93.1. A diagonal wipe occupies the last 0.72 seconds of each nine-second slot. Reduced motion uses a direct cut. The material brightens at dusk using the same solar elevation thresholds as the sky. The animation updates uniforms, so the browser paints each illustration only once.

## Art and placement

- Original Canvas artwork lives in [blades.ts](../src/advertising/blades.ts), [sky.ts](../src/advertising/sky.ts) and [posters.ts](../src/advertising/posters.ts). These files include all paths and lettering. No external artwork, logos, font files or image requests. Local system fonts can change the glyph outlines.
- [locations.ts](../src/advertising/locations.ts) lists the projected facade segments and source building IDs. Coordinates are in meters from Monument Circle, east along X and north along negative Z. The segment direction runs from left to right when looking at the wall from the street. Use the actual building tangent when placing the brackets. Doorway headings are approximate. The blade faces start at 4.72 m. Five downtown wall prints clear the street layer's brick cornices at 12.84 m.
- The location data derives from the project's projected map, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). New map snapshots may require adjusting the segments and rooftop elevations.

## Hardware and cost

Run `node tools/advertising/build.mjs` from the repository root. The script uses the project's Blender command resolution, starts from factory settings, exports [hardware.py](../blender/advertising/hardware.py) and applies glTF Transform and Meshopt. Commit the generated [manifest](../src/advertising/manifest.json) and matching GLB under `public/advertising/`. Asset hosting follows the streamed street layers, with `advertising/` a sibling of the directory specified by `VITE_ASSET_BASE`.

The Blender 5.3.1 export was 45,244 bytes. The bracket pair contains 436 triangles, the cantilever 1,192 and the rooftop rack 708. Three 2048 × 1024 sRGB Canvas textures require approximately 32 MiB total for RGBA8 with mipmaps, excluding browser canvas backing stores. Geometry is frustum culled. Distance cutoffs are 155 m for the blades, 230 m for murals and 275 m for the cabinets, multiplied by 0.72 on Low. Counting submissions from the source gives two for the blade row, two per cabinet and one per mural before culling and additional render passes.

## Review

The artwork was inspected in isolation. For integrated QA, inspect the first driving view at 16:10 and 16:9, walk the same block in reverse to check the text orientation, then check dusk and night on both renderers. Pause during the wipe and confirm the sign resumes without skipping an ad. Check the upper walls after street and storefront meshes have streamed in. Main-session QA owns game and performance measurements.
