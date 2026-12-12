# Decision record

## 2026-12-11 · M0

- Use the timestamp-matched Circle_City_Master_Prompt.md in Downloads. No file was registered on the thread. The file describes the live Blender workflow, city and empty repo. Its §§1, 13–15 define this session as M0.
- Keep project dependencies local and use installed Chrome through Playwright. The installed browser has a hardware GPU and avoids a system-wide browser update. Use a command-scoped Codex git identity because no user identity is configured. No remote exists.
- Build an offline, projected city with Blender instead of sending OSM queries from the game. This keeps a static deploy reproducible and lets us merge geometry before loading. Use simple ribbons and footprints first, preserving road metadata for later lane work.
- Start with closed-form geometry and material colors. Defer texture codecs to textured assets. No dependency on external asset libraries, generators or AI credits.
- Center the projection on the mapped monument at 39.768522 N, 86.158043 W. The prompt's approximate coordinates put the origin about 14.4 m off center. Keep the original road curvature and derive width from tags with minimums for playability.
- Merge the graybox into a small set of vertex-colored meshes. Meshopt filter compression with float positions preserves centimeter paint layers that a district-wide quantization grid could collapse. Defer LOD simplification to the scale milestone. Store the derived data alongside the GLB to support offline rebuilding.
- Use Three 0.187.0, the stable npm version at intake, with RenderPipeline and SkyMesh. [ACES](shots/M0/aces.png) preserves stronger cone and lane separation than [AgX](shots/M0/agx.png) at the same exposure. Keep both for live comparison. The first pass uses a shadow map and a fixed sun. CSM, timed sky, night and rain belong to M3.
- Lock placeholder pitch and roll for predictable flat-ground driving. A car that reaches the circular curb stops there. The old square base proxy let it drive inside the entrance stairs. A new 128-sided proxy and a shorter camera arm fix that and the storefront obstruction. Revisit the curb when M1 introduces on-foot access.
- Keep a single position save so production tests can verify reloads now. Leave the three-slot game schema to M5. The prototype keeps one car, a small prop component list and direct action dispatch. Add the full ECS and event bus when additional gameplay systems need shared queries and events.
- Use the available RTX 5070 for both renderers. Compare the Low workload and fallback there without extrapolating an Iris Xe result. Do not publish a deployment. The owner will connect the remote.
- Set an explicit caching rule for the root URL. Compiling the initial optional pattern with Vercel's routing library showed that it matched index.html but skipped the bare slash. Verify all three short-cache paths independently.
