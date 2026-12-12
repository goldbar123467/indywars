# Project status

M0 complete on 2026-12-11. This is the first playable graybox. M1 is next. The repository had no source, commits or remote at intake. The master brief is preserved verbatim, SHA-256 `c8f15fe1370633745b6bdd6482730fc794d24f230da21300bf1bc3ac84fdeb06`.

## Play

Use [setup instructions](SETUP.md). Run npm run dev and open the local URL. Head north, brake at the circle and turn right. Steer with short taps. R resets the coupe and work zone. Escape opens position save/load, controls and credits. F3 opens live counters, rendering switches, resolution and six viewpoints.

The browser loads a projected OSM district of 763 road ways and 1,021 building outlines including the landmark substitute, 50 interactive props and a striped coupe. Rapier handles four wheel rays, braking, reverse, wall and island impacts. A procedural sky, shadows, TSL road shading, bloom and ACES run through Three's WebGPURenderer. The WebGL2 path can be forced with ?backend=webgl.

## Verification

| Check | Evidence |
| --- | --- |
| DCC | Blender MCP viewport capture and interactive cone, barrel and coupe builds. Temporary review scenes removed. Factory-startup scripts, Meshopt and manifest verified. |
| Reproduction | npm run assets from an isolated Git archive using just the committed map as input and the installed tools reproduced all six public/assets files byte for byte. npm run check:budgets decoded the GLBs, checked names, hashes and triangle totals. Combined assets 4,128,321 bytes. |
| Development | npm run dev from an isolated copy reached WebGPU, loaded both prop types and drove above 4 m/s without errors. A separate probe with navigator.gpu unavailable selected WebGL2 automatically. |
| Logic | TypeScript strict, ESLint and four Vitest tests passed for driving, route tracking, yaw interpolation and save migration. |
| Production | npm run build passed. Vite warns about the 4.33 MB pre-gzip physics chunk with embedded WASM. Both Playwright tests passed without page or console errors. Each checks input, IndexedDB across reload, bloom, reset, curb collision, reverse and the 30-second drive. |
| Hosting | Local Vercel routing-utils 6.6.2 checks passed for /, index.html, manifest, hashed JS, GLB, KTX2 and WASM. No remote, push or deployment. |
| Visual | npm run shots produced eight [1920×1080 PNGs](shots/M0). This is the first baseline. Includes matching ACES and AgX views. |

## Performance

[Recorded JSON](perf/M0.json) on Chrome 158, RTX 5070, production build. Both 30-second runs held 1.0 resolution scale with 3,601 frames each. The 120 Hz cadence limits conclusions about spare capacity. Cold transfer 5.85 MB with 50 Mbps emulation. See [measurement details](ARCHITECTURE.md).

| Renderer | FPS | Mean / p95 / p99 ms | Max draws | Max tris | Peak heap MB | First playable |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| WebGPU High 2560×1440 | 120.0 | 8.33 / 8.40 / 8.50 | 89 | 435,385 | 46.6 | 2.18 s |
| WebGL2 Low 1920×1080 | 120.0 | 8.33 / 8.40 / 8.50 | 41 | 243,991 | 46.3 | 1.86 s |

The Iris Xe floor remains unmeasured. No physical gamepad or cross-browser certification. Streaming, on-foot play, heat and chases are future milestones, so those tests do not apply to this build.

## Play review

The interactive in-app browser session covered turns, countersteering, braking, the work zone, impact, reverse, F3 and bookmarks. A separate 190-second Chrome run included scripted keyboard and mouse checks, then 2.16 km of automatic circling with 0.68 m maximum radial error. After fixes, another 26-second replay repeated the crash and orbit inputs and both production tests repeated the route.

1. At full throttle the original square proxy allowed the car to disappear under the monument steps. The new circular barrier stops the chassis at about 53.3 m from the center.
2. Dragging the camera next to a wall could put the awning across the screen. The shortened camera now stays below it and angles down toward the car.
3. The aerial shot was nearly solid haze and the west camera was inside a block. The overhead fog density now drops to 0.00034 and the west camera sits on Market Street.

Steering is responsive, but holding a key too long cuts across the inside of the turn. The car feels rigid. The camera gets very close when pinned to a wall. The work zone reacts to impacts, but small scenery beyond the island is decorative. Repeated window bays, incomplete paint continuity at OSM way boundaries and sparse outlying blocks are visible.

## Stubs

- Prototype coupe with locked pitch and roll, simplified wheel visuals and no engine audio. The island is closed to vehicles. No driving on the monument steps.
- Presets expose scale, shadows and bloom. Medium and Ultra are starting configurations. No hardware auto-selection, effect-by-effect timings, weather, time simulation, free camera, lane/chunk or collider debugging yet.
- Single loaded district, flat terrain, approximate widths and estimated heights. No lane-level navigation, signal control, crowds, streaming or full material kits. Only LOD0. No texture compression until textured inputs arrive.
- One local vehicle pose, a basic minimap and a pause panel. The full progression schema, gameplay event systems and HUD belong to later sessions. Future IDM, lane, heat and mission tests await those systems.

## Next

M1 focuses on the on-foot controller, enter/exit, a sprung camera, hero vehicle handling, handbrake, recovery, collisions and basic engine sound. Verify a five-minute drive around the Circle and diagonal avenues.
