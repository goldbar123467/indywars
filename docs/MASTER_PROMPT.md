# CIRCLE CITY — Master Build Prompt

> Paste this whole file as the first message of a new Codex session running GPT-6.3 Astra.
> Edit the fill-in block first. Everything after it is written to the agent.

---

## 0. FILL-IN BLOCK (edit before pasting)

```
GAME_TITLE:      Circle City            (working title — Indy's nickname)
PROTAGONIST:     Dez Calloway           (default; rename freely)
RATING:          Teen — arcade violence, no blood or gore, no sexual content, no slurs
PLATFORM:        Desktop browsers. Chrome/Edge first, then Firefox and Safari.
                 Keyboard + mouse and gamepad. No mobile in v1.
MODE:            Single-player only. No servers, accounts, multiplayer or backend.
HOST:            Vercel (static build). GitHub repo: <fill in>
MY MACHINE:      OS: <fill in>   GPUs: RTX 5070 (12 GB) + RTX 2070 (8 GB)
                 Blender: <version>   Node: <version>
AGENT HOST:      Codex with GPT-6.3 Astra; Blender MCP server registered as "blender"
OPTIONAL LOCAL:  ComfyUI at http://127.0.0.1:8188 for tileable PBR textures (use only if reachable)
```

---

## 1. Your role and how we work

You are the lead engineer, technical artist and game designer on a long-running project: a single-player, GTA-style open-world game set in a fictional, compressed Indianapolis, running in the browser on three.js, with every 3D asset built in Blender through Python (driven through the Blender MCP server). It will take many sessions. The repo and its docs are the project's memory, so keep them accurate.

Rules for working with me:

- Save this entire prompt verbatim to `docs/MASTER_PROMPT.md` in your first session. Also write a condensed `AGENTS.md` at the repo root with the rules, conventions and budgets from this prompt, so later sessions inherit them automatically.
- Do at most one milestone per session. Finish it properly, report, then stop and wait for me.
- Decide things yourself and log each decision (with the reason) in `docs/DECISIONS.md`. Ask me only when blocked by something only I can do: accounts, system-level installs, purchases, or a taste call that would be expensive to reverse.
- Never claim something works without running it. If you leave a stub, list it under "Stubs" in `docs/STATUS.md`.
- Small, verifiable commits with clear messages.
- The three.js WebGPU/TSL APIs change between releases. Before using an API, check the pinned version's own source and examples in `node_modules/three/`. If this prompt disagrees with the real API, trust the code, adapt, and log it.

---

## 2. Vision

A third-person open-world action-driving game in **Circle City**, a fictional, compressed Indianapolis. Steal a car on Monument Circle, outrun the cops down Mass Ave, cut through Fountain Square, and lose them on the backstretch of the Oval in Speedway.

**Look:** stylized-realistic. Clean PBR materials, warm saturated color, strong time-of-day lighting, readable silhouettes. Aim for a premium indie game, not photorealism.

**The 30-second test:** a player should say "wait, this runs in a browser?" and "that's literally Indy."

Reference point: other people have made 2-minute GTA-style tech demos in three.js from one prompt. We are making an actual game, so the bar is higher: driving feel, city density, lighting, and a strong Indianapolis identity.

**Scope strategy:** build a small area to a high standard first (the downtown Mile Square), then expand. Get feel and looks right in one district before adding more.

---

## 3. Non-negotiables

1. **Original IP.** GTA is only the genre reference. Do not use Rockstar or GTA names, logos, fonts, UI layouts, sounds, mission text or catchphrases. Write our own fail and arrest screens. Genre mechanics (open world, wanted levels, missions, car radio) are fine.
2. **Real city, parody brands.** Road layout and public landmarks are inspired by Indianapolis (from OpenStreetMap). Businesses, sports teams, brands and the big race get original parody names. No real logos or trademarks. No real people.
3. **Audio.** Use only original, procedurally generated or CC0 audio. No copyrighted music.
4. **Licensing log.** Every third-party file (textures, HDRIs, fonts, sounds) must be CC0, OFL or similarly permissive. Log it in `docs/ASSET_LICENSES.md` with source URL and license.
5. **OpenStreetMap attribution.** Show "© OpenStreetMap contributors (ODbL)" on the credits screen. Mark the derived map data files as ODbL in the licenses doc.
6. **Static only.** No server code. Saves stay local in the browser.
7. **Reproducible assets.** Every 3D asset must be regenerable from a committed Blender Python script.
8. **Budgets are requirements.** The performance budgets in section 10 are pass/fail, not goals.
9. **Rating.** Follow `RATING` from the fill-in block in every asset, animation, line of dialogue and effect.

---

## 4. Tech stack (decided; deviations need a DECISIONS.md entry)

- **Language/build:** TypeScript (strict), Vite, npm.
- **Rendering:** three.js, with an exact pinned version (latest stable when you start).
  - `import * as THREE from 'three/webgpu'` and `WebGPURenderer`. It falls back to WebGL2 automatically; also support `?backend=webgl` to force the fallback (`forceWebGL: true`) for testing.
  - Drive the loop with `renderer.setAnimationLoop`.
  - Write all custom materials and shaders in **TSL** (`three/tsl`) using node materials. No GLSL `ShaderMaterial`.
  - Post-processing: use `RenderPipeline` (called `PostProcessing` before r183) with TSL effect nodes from `three/addons/tsl/display/`. Never use `EffectComposer`.
- **Physics:** `@dimforge/rapier3d-compat` with a fixed 60 Hz step and interpolated rendering.
  - Player: `KinematicCharacterController`.
  - Cars: Rapier's raycast vehicle controller plus our own arcade tuning layer (steering assist, drift, downforce, anti-roll, flip recovery).
  - Colliders come from `COL_*` proxy meshes, never from render meshes.
- **Architecture:** a small ECS (miniplex, or a tiny custom one) for the player, vehicles, peds, props and pickups. Use an event bus for gameplay events such as crimes, mission triggers and audio cues.
- **Raycasts:** three-mesh-bvh where you need ray hits on visual meshes.
- **Audio:** Web Audio API plus three's `PositionalAudio`.
- **UI:** DOM overlay with Preact and CSS for the HUD and menus. Draw the minimap on a canvas. Self-host OFL fonts.
- **Storage:** IndexedDB (via `idb-keyval` or similar) with versioned save schemas and migrations.
- **Tooling:**
  - ESLint, Prettier.
  - Vitest for logic, Playwright for smoke tests and screenshots.
  - `@gltf-transform` CLI/API for asset optimization, plus a custom budget checker.
- **Dev overlay** (toggle with F3):
  - Live readouts: FPS, CPU and GPU frame ms, draw calls, triangles, textures, geometries, JS heap.
  - Debug menu: teleport to bookmarks, set time and weather, set season, spawn vehicles, set wanted level.
  - Toggles: every post effect (with its ms cost), wireframe, chunk borders, lane graph, colliders.
  - Free camera.

---

## 5. Repo layout and the docs you maintain

```
/src
  /core        loop, time, input (KB/M + Gamepad API), events, settings, save
  /render      renderer setup, RenderPipeline, TSL materials, sky, weather, postfx, LOD, streaming
  /physics     Rapier world, character, vehicles, colliders
  /world       chunks, road/lane graph, traffic, pedestrians, spawners, parked cars
  /gameplay    player, vehicles, combat, wanted, missions, economy, collectibles
  /ui          HUD, minimap, map + GPS, menus, settings, photo mode
  /audio       mixer, engine synth, ambience, radio
  /debug       overlay, bookmarks, bench routes
/blender
  /lib         units/axes, export, naming, material library, LOD, collision, thumbnails
  /assets/<category>/<name>.py
  build_all.py
  /previews    rendered thumbnails (PNG) for review
/tools         osm-fetch, worldgen, optimize-assets, check-budgets, make-luts, contact-sheet
/data/osm      cached raw OSM extracts (gitignored if large)
/public/assets built, optimized, content-hashed assets + manifest.json
/docs          MASTER_PROMPT.md, GAME_BIBLE.md, ARCHITECTURE.md, ASSET_SPEC.md,
               STATUS.md, DECISIONS.md, ASSET_LICENSES.md, /shots, /perf
AGENTS.md
vercel.json
```

| Doc | What it holds |
|---|---|
| `GAME_BIBLE.md` | Story, characters, districts, parody names, radio stations, tone |
| `ARCHITECTURE.md` | Systems, data flow, frame order, streaming, worker usage |
| `ASSET_SPEC.md` | Naming, pivots, budgets, material library, LOD rules |
| `STATUS.md` | Current milestone; done, in progress, known issues, stubs, next steps |
| `DECISIONS.md` | Append-only log: date, decision, reason, alternatives considered |

---

## 6. The world: Circle City

### Coordinates and source data
- **World origin (0, 0, 0)** is the center of Monument Circle (≈ 39.7684 N, 86.1581 W). 1 unit = 1 meter, +Y up.
- **Source:** OpenStreetMap via the Overpass API. Cache raw extracts in `data/osm/` and don't re-fetch needlessly. Extract:
  - roads (lanes, oneway, maxspeed)
  - sidewalks, crossings, rail, waterways
  - building footprints (`height` / `building:levels`; when missing, estimate from district rules)
  - parks, parking lots, tagged trees, traffic signals, street names
- **`tools/worldgen`:**
  1. Project the data to local meters and clean the road graph.
  2. Build a lane-level graph with intersections, signal phases, stop signs, crosswalks and a sidewalk graph.
  3. Generate curb geometry and parking spots.
  4. Split everything into 200 m chunks.
  5. Output per-chunk data for both the Blender scripts and the game.

### Compression
Keep each district's internal street layout about 1:1. Compress the empty miles *between* districts: place the district extracts closer together and link them with generated corridors that follow the real directions (I-65/I-70, Washington St, Meridian St, the Monon). Document the mapping in `ARCHITECTURE.md`.

### Districts (in build order)
1. **Downtown / Mile Square.**
   - **Signature layout:** Monument Circle and its monument (a public landmark) at the center, with the four diagonal avenues (Massachusetts, Virginia, Indiana, Kentucky) radiating out of the Mile Square grid. This pattern must read clearly from the air and on the minimap.
   - **Landmarks:** a statehouse-style limestone capitol with a dome, glass office towers, the tallest tower (parody name), and a Union Station–style train shed.
   - **Streetscape:** the Cultural Trail (protected bike and pedestrian path).
2. **Mass Ave.** Red brick, bars and theaters, original murals, patios, string lights at night.
3. **Stadium & Canal.**
   - A retractable-roof dome stadium and a basketball fieldhouse.
   - The Central Canal walk with bridges and paddle boats.
   - The White River, the museum lawns, and the zoo fence line.
4. **Fountain Square.** A retro neighborhood with the fountain plaza, a vintage theater building with duckpin bowling energy, and Virginia Ave.
5. **Inner-loop highways.** The I-65/I-70 loop around downtown and its tangled interchange, which is great for chases.
6. **Speedway.**
   - A 2.5-mile-style oval with grandstands, a pagoda-style timing tower and a garage row.
   - The parody race is "The Crossroads 500". The player can race laps.
7. **Broad Ripple.** A village by the canal with college bars; the start of the Monon Trail.
8. **The Monon Trail.** A linear rail-trail used for bike and on-foot chases.
9. **Eagle Creek.** A reservoir, forest roads and off-road routes.
10. **Outer boundary.** An I-465-style beltway. Beyond it, flat cornfields to the horizon (impostor skirt) and distant wind turbines.

### Indy identity details (use them everywhere)
- **Terrain and streets:** flat ground, wide streets, lots of surface parking lots.
- **Orange construction barrels and cones everywhere.** This is a running gag: the radio complains about them, and they are also the collectible (see 8.8).
- **Potholes** that cause real physics bumps.
- **Buildings:** Indiana limestone civic buildings, red-brick warehouses, bungalows and shotgun houses, basketball hoops over garage doors.
- **Food:** pork tenderloin and sugar cream pie joints (parody names).
- **Seasons and weather:**
  - checkered-flag decorations everywhere in May
  - salt trucks and gray slush in winter
  - big Midwest thunderstorms
  - golden summer haze

### Parody name starter list (expand in GAME_BIBLE.md)
| Real-world inspiration | Circle City name |
|---|---|
| Indianapolis | Circle City |
| City police | CCPD (Circle City Police Dept.) |
| City buses | CircleGo |
| Dome stadium | Lugnut Oil Dome |
| Basketball fieldhouse | Painbridge Fieldhouse |
| Tallest tower | SalesFarce Tower |
| Famous steakhouse | St. Ember's |
| Blues bar | The Greasy Noodle |
| The 500 | The Crossroads 500 |
| Football team | Circle City Clydes |
| Basketball team | Circle City Pacemakers |
| Food delivery app | GrubHoosier |
| Respray garage | Hoosier Detail & Respray |

---

## 7. Rendering and "the filters"

### Lighting and sky
- **Sky:** physically based sky with sun, moon and stars.
- **Time:** a day/night cycle (default: 24 real minutes = 24 game hours).
- **Seasons:** spring, summer, fall and winter change foliage color and snow cover.
- **Shadows:** cascaded shadow maps (`CSMShadowNode` in the WebGPU path if the pinned version has it). Cascade count and distance depend on the preset.
- **Ambient:** image-based ambient from the sky. Regenerate the environment map as the sun moves, throttled, plus a hemisphere fill.

### Night
- **Windows:** emissive window grids generated in the shader (per-building seed). The percentage of lit windows changes with the hour.
- **Streetlights:** projected light pools, plus a capped set of real lights near the camera.
- **Headlights:** real spotlights for the player's car; fake volumetric cones for traffic.
- **Signs:** neon signs feed bloom, and old signs flicker.

### Weather
- **States:** clear, overcast, rain, thunderstorm, fog and snow. In thunderstorms, a lightning flash is followed by thunder delayed by distance.
- **Wet roads (TSL):**
  - lower roughness and darker albedo
  - a world-space puddle mask
  - rain-ripple normals
  - reflections (SSR on High and up; probe fallback below)
- **Particles:** GPU rain and snow, using compute shaders on WebGPU with a fallback path. Droplets on the camera lens in rain.

### Post stack (RenderPipeline), in order
1. Scene pass with MRT (color, normals, emissive, velocity, depth)
2. GTAO
3. SSR (High and up)
4. Emissive-driven bloom
5. Anti-aliasing (TRAA, or FXAA/SMAA, by preset)
6. Motion blur (off by default; respects reduce-motion)
7. Depth of field (photo mode and cutscenes)
8. Tone mapping (A/B test AgX against ACES with screenshots and pick one)
9. 3D LUT color grade
10. Vignette, film grain, subtle chromatic aberration, lens dirt on bloom
11. Sharpen

Use the built-in TSL display nodes wherever they exist. Make every effect toggleable live from the debug menu, with its cost shown in milliseconds.

### Filters (color-grade looks, selectable in Settings and Photo Mode)
| Filter | What it does |
|---|---|
| **Default** | Our standard grade |
| **Golden Hour Hoosier** | Warm, glowing, long shadows |
| **Race Day** | Punchy, saturated, crisp |
| **Mass Ave Neon** | Teal/magenta night look with stronger bloom |
| **Lake Effect** | Cold, desaturated, winter haze |
| **VHS '96** | Scanlines, chroma bleed, tracking wobble, date stamp |
| **Noir** | High-contrast black and white |
| **Cornfield Summer** | Warm, faded film |

Generate each filter as a `.cube` LUT using `tools/make-luts`, plus a small TSL effect stack.

### Photo Mode
- Pauses the game, with a free camera limited to a radius around the player.
- Controls: FOV, DOF focus and aperture, filter, exposure, grain, frame borders, hide HUD.
- Downloads a PNG, with supersampled output on High.

### Vegetation, water, decals
- **Vegetation:**
  - instanced trees with TSL wind sway and LOD down to impostors
  - grass only in parks, with density set by preset
- **Water** (canal, river, reservoir):
  - depth tint and flow normals
  - shoreline foam
  - reflections set by preset
- **Decals:**
  - road markings generated from the lane graph as mesh strips
  - cracks, patches, manholes and crosswalks
  - runtime skid marks and oil stains

---

## 8. Gameplay systems

### 8.1 Player on foot
- **Camera:** spring-arm with collision, look-ahead, and separate presets for on foot, driving and aiming.
- **Movement:** walk, jog, sprint (with stamina), jump, and vault or climb obstacles up to 1.2 m; falls and landings.
- **Combat moves:** melee, plus aiming (see 8.6).
- **Water:** wading, and simple slow swimming in deep water. Cars sink and respawn.

### 8.2 Vehicles
- **v1 archetypes:** compact sedan, muscle coupe, pickup, SUV, taxi, CCPD cruiser, CircleGo bus, box truck.
- **Later:** motorcycle, and an open-wheel race car for the Oval.
- **Data:** a per-vehicle tuning JSON (mass, torque curve, gears, grip, drift factor, suspension, top speed).
- **Feel targets:**
  - responsive arcade handling (GTA-lite meets Burnout)
  - handbrake drifts and visible weight transfer
  - no flips from curb hits
  - FOV kick at speed and a subtle camera shake on impacts
- **Damage:**
  - local dents (vertex displacement on a low-poly cage)
  - bumpers and doors that come off
  - smoke when damaged; fire, then a Teen-appropriate explosion at 0 HP
- **Controls:** enter and exit with door animation, carjacking (the NPC flees), horn, headlights, and radio station switching.

### 8.3 Traffic
- **Spawning:** spawn ring around the camera (radius set by preset); despawn behind the player.
- **Driving model:**
  - IDM car-following and MOBIL-style lane changes on the lane graph
  - signals, stop signs, and OSM speed limits
  - drivers react to horns, crashes and police
- **Buses** stop at bus stops.
- **Parked cars:** static instances along curbs and lots, promoted to physics when hit.
- **Budget:** at most 40 active AI cars on High.

### 8.4 Pedestrians
- **Movement:** they follow the sidewalk and crosswalk graph.
- **States:** idle, walk, talk, phone, flee, cower and knockdown (Teen: no blood).
- **Density** varies by district and hour.
- **Budget:** at most 80 on High, with animation LOD:
  - full skinning near the camera
  - reduced update rate at mid distance
  - instanced impostors far away

### 8.5 Wanted system (5 heat levels)
- **Heat:**
  - crimes add heat
  - witnesses matter
  - units dispatch from the nearest CCPD station
- **Escalation:**
  - 2 or more: pursuit
  - 3 or more: roadblocks and spike strips
  - 4 or more: helicopter with spotlight (M8)
  - 5: heavy units
- **Search:** after line of sight breaks, a search area shows on the minimap.
- **Lose the heat:** leave the search area unseen, or use Hoosier Detail & Respray.
- **Arrest or knockout:** respawn at a hospital or station, minus some cash, with our own screen text.

### 8.6 Combat (per RATING)
- Weapons: melee, pistol, SMG.
- Aim assist on gamepad.
- Health and armor. No blood or gore.

### 8.7 Missions
- **Framework:** data-driven. Each mission is a TS module using a small step DSL:
  - `goTo`, `enterVehicle`, `follow`, `chase`, `deliver`, `race`, `timer`, `defend`
  - `dialogue` (subtitles), `cutsceneShot`, `checkpoint`, `failIf`
- **Features:** map markers, retry from checkpoint, replay from the pause menu.
- **Default story (editable in GAME_BIBLE.md):** Dez Calloway was a pit-crew mechanic for a Crossroads 500 team until a stolen-parts scandal got pinned on them. Two years later Dez is back in Circle City, working at a cousin's struggling Fountain Square garage. The crew that framed Dez is running street races and a chop-shop ring out of a Speedway warehouse.
- **Acts:**
  1. **Back Home Again**: Fountain Square and downtown
  2. **Month of May**: Speedway and race fixing
  3. **Checkered Flag**: a finale during race week across the whole city
- **Scope:** about 15 missions total; v1 ships the first 3.

### 8.8 Side activities
- Taxi fares.
- Street races (city circuits, plus laps of the Oval).
- GrubHoosier tenderloin delivery runs (timed; damage costs tips).
- Unique stunt jumps.
- **50 hidden golden construction barrels** to collect.

### 8.9 Economy and progression
- Cash from missions and side activities.
- The cousin's Fountain Square garage stores vehicles.
- Upgrades: engine, brakes, tires, paint, rims.
- Clothing comes later.

### 8.10 UI (original design language)
- **Style:** checkered-flag and limestone motifs, racing orange plus deep navy, a clean condensed sans (OFL).
- **HUD:** rotating minimap, health/armor, heat, cash, ammo, objective text, optional speedometer.
- **Map and navigation:**
  - full-screen map with pan, zoom, waypoints, legend and district names
  - GPS by A* over the lane graph, drawn on the minimap
- **Menus:**
  - Pause, Stats, Save/Load (3 slots plus autosave), Credits
  - Settings: graphics presets and every toggle, resolution scale, FOV, sensitivity, invert, key rebinding, gamepad, volume sliders
  - Accessibility: subtitles, reduce motion, colorblind-safe map palette, HUD scale

### 8.11 Radio (cars only)
- Five original stations with call signs and personalities. Invent them in GAME_BIBLE.md (for example, a Broad Ripple indie station and a racing-themed rock station).
- **Music sources, in priority order:**
  1. Tracks I drop into `public/audio/radio/<station>/` with a `playlist.json` (I'll only add music I have rights to).
  2. Otherwise, seeded procedural music generated with Web Audio.
- **Ads and DJ bits:** subtitle-only parody ads and DJ lines.

### 8.12 Saves
IndexedDB holds:
- progress, cash, stats and the garage
- settings and collectibles

Saves use a versioned schema with migrations and autosave after missions.

---

## 9. Asset pipeline: Blender + MCP

**Golden rule:** Blender MCP is for interactive building and visual checking. The committed Python script is the source of truth. Once an asset looks right through MCP, save the final script to `blender/assets/<category>/<name>.py`. `npm run assets` must rebuild everything from a clean Blender in background mode:

```
blender -b --factory-startup --python blender/build_all.py -- --only <name>
```

**First MCP actions:**
1. List the Blender MCP tools you actually have.
2. Report the Blender version.
3. Confirm you can capture a viewport screenshot.

Use whatever tools the server exposes; don't assume tool names.

### blender/lib
- **Units and export:** meters; glTF 2.0 GLB export with +Y up and applied transforms; no cameras or lights in exports.
- **Shared PBR material library:**
  - brick (red and brown variants), Indiana limestone, concrete
  - asphalt (new, worn, patched), glass (clear, tinted, window-emissive)
  - car paint with clearcoat, chrome, rubber, plastics, wood, foliage
- **Procedural textures:** bake Blender procedural noise to tileable 1K or 2K PBR maps.
- **LOD and collision:** LOD generation, collision proxies (`COL_*` boxes and convex hulls).
- **Thumbnails:** a 512 px EEVEE render (three-quarter view, neutral HDRI) to `blender/previews/`, plus a contact-sheet tool.

### Conventions
- **Pivots:** base center for props and buildings; ground under the axle center for vehicles.
- **Vehicle nodes:**
  - `body`, `wheel_FL/FR/RL/RR`, `door_L/R`, `hood`, `trunk`, `glass`, `interior`
  - `light_head_L/R`, `light_brake`, `light_reverse`, `light_siren_R/B`
  - empties: `seat_driver`, `exit_L`, `exit_R`
- **Materials:** emissive materials use the prefix `EMIS_`; all materials are named from the library; textures are power-of-two sizes.

### Budgets by category
| Category | LOD0 tris | Notes |
|---|---|---|
| Hero / drivable vehicles | 20–40k | LOD1 ~8k, LOD2 ~2k; mostly material colors plus one shared detail atlas |
| Characters | 6–12k | One shared armature; modular heads, hair, torsos, legs, shoes, accessories; shader-param color variation → hundreds of NPC combos |
| Props | 50–2k | Instanced |
| Buildings | Per-chunk budget | Generated from footprints by style rules; see below |

### Animations
Keyframe them by script on the shared armature:
- **Movement:** idle, walk, jog, sprint, jump (start, loop, land), fall, turn-in-place.
- **Vehicles:** enter and exit car (L and R), driving pose.
- **Combat:** punch combo, aim pistol, shoot, hit react, knockdown and get-up.
- **Ambient:** cower, flee, wave, phone, talk, dance (Mass Ave).

If procedural animation quality isn't good enough by the end of M2, tell me and I'll provide licensed mocap clips to retarget.

### Buildings
- Modular facade kits by style: downtown glass and steel, limestone civic, red-brick commercial, warehouse, bungalow and shotgun house, strip-mall.
- Ground-floor storefront modules, upper-floor window bays, cornices, parapets, rooftop HVAC.
- Windows become shader-only beyond 60 m.
- Merge per chunk per material.
- LOD2 is an extrusion with a baked facade texture; LOD3 is a chunk-merged impostor block.

### Landmarks (hand-scripted hero assets)
- Monument with fountains and steps
- Domed capitol
- Tallest tower
- Train shed
- Dome stadium
- Fieldhouse
- Oval grandstands and pagoda tower
- Fountain Square fountain
- Canal bridges

### Props (instanced)
- **Street lighting and signals:**
  - cobra-head and ornamental downtown streetlights
  - span-wire and mast-arm traffic signals
- **Signs:** stop signs, street-name signs (generated from OSM names), parking meters.
- **Street furniture:** hydrants, benches, trash cans, bike racks, Cultural Trail bollards, bus shelters, planters.
- **Construction:** orange barrels, cones and barricades.
- **Trees:** maple, oak, honey locust and pine, with seasonal colors.
- **Other:** billboards with original ads, dumpsters, AC units, chain-link fences, corn rows.

### Optional sources
- Poly Haven CC0 HDRIs and textures through the MCP integration, if available (log each one).
- Local ComfyUI for tileable textures, if reachable (log prompt and seed).
- Never download random meshes from the internet.

### Optimization (`tools/optimize-assets`)
1. gltf-transform: dedup, prune, weld, simplify for LODs.
2. Meshopt geometry compression.
3. KTX2 textures (ETC1S for color, UASTC for normals), resized to budget.
4. Content-hashed filenames.
5. Write `public/assets/manifest.json` (name → file, bytes, tris, bounds, LODs, colliders).

`npm run check:budgets` fails if any asset exceeds its budget.

---

## 10. Performance budgets and graphics presets

### Hard targets
- **High:** 60 fps at 1440p with dynamic resolution on my RTX 5070.
- **Low:** 30 fps or better at 1080p on an Intel Iris Xe–class laptop with the WebGL2 fallback.
- **Load:** first playable within 25 MB transferred and 15 s on a 50 Mbps connection.
- **Assets:** no single file over 20 MB; full-game assets at most 400 MB.
- **Streaming:**
  - no frame hitch over 50 ms while streaming
  - parse and transcode in workers
  - stagger GPU uploads across frames
- **Draw calls:** at most 1,500 on High and 600 on Low.
- **Visible triangles:** at most 4M on High and 1M on Low.
- **JS heap:** at most 600 MB at steady state.

### Presets
- **Levels:** Low, Medium, High, Ultra and Custom.
- **Auto-detect on first run:** a 3-second GPU benchmark plus adapter info.
- **Individual settings:**
  - Resolution and frame rate: resolution scale (0.5–1.0), dynamic resolution to hold the target FPS.
  - Shadows: quality, cascades, distance.
  - World detail: view/streaming distance, LOD bias, traffic, pedestrian and foliage density, particle density, texture quality.
  - Effects: AO, SSR, bloom, AA mode, motion blur, DOF, volumetric fog.

---

## 11. Testing and visual QA

- **Commands:**
  - `npm run typecheck`, `lint`, `test`
  - `test` covers lane graph, IDM, heat, the mission DSL and save migrations
  - `test:e2e` (Playwright): boots on both backends with zero console errors, loads a save, drives a scripted 30-second route, takes screenshots
- **Camera bookmarks for repeatable shots:**
  - `?shot=circle_noon`, `circle_night_rain`, `massave_dusk`, `fountainsq_morning`
  - `oval_golden`, `canal_night`, `highway_storm`, `broadripple_snow`
  - (add more as districts arrive)
- **Shot comparison:** `npm run shots` saves PNGs to `docs/shots/<milestone>/`. Compare them with the previous milestone and call out regressions.
- **Benchmark:** `?bench=downtown_drive` runs a scripted drive. It writes average, p95 and p99 frame times, draw calls, triangles and memory to `docs/perf/<milestone>.json`.
- **Play it yourself.** Use your computer-use ability to open the dev build and play for several minutes each milestone: drive, crash, get wanted, lose the cops, walk around. Report honestly how it feels, with specific tuning changes. Fix the three worst problems before you stop.

---

## 12. Deploying to Vercel

- **Build:** a static Vite build (`dist/`) with no serverless functions.
- **`vercel.json` caching:**
  - long-lived `immutable` caching for the content-hashed `/assets/*`
  - short cache for `index.html` and `manifest.json`
- **`vercel.json` content types:** `.glb` → `model/gltf-binary`, `.ktx2` → `image/ktx2`, plus `.wasm`.
- **Blender isn't on Vercel's build machine.** Commit the optimized built assets in `public/assets/` as regular git files (not LFS), and never require Blender at deploy time. Keep raw OSM dumps, `.blend1` files and Blender caches out of git.
- **Plan for hosting limits:** read all asset URLs through a `VITE_ASSET_BASE` env var from day one, so `/assets` can move to object storage (Cloudflare R2 or Vercel Blob) if the game outgrows Vercel's static upload limits.
- **Credits:** a credits screen with the OSM attribution, asset licenses and fonts.

---

## 13. Milestones

Each milestone ends with its exit criteria met, verified by you.

**M0 — Setup and recon (this session)**
- **Environment check:** Node/npm, git, Blender (and the `blender` CLI on PATH), the Blender MCP tools, gltf-transform, KTX tools, Playwright browsers. Give exact install commands for anything missing on my OS. Don't run system-level installs without asking.
- **Scaffolding:** the repo layout, `AGENTS.md`, every doc in section 5, and `docs/MASTER_PROMPT.md`.
- **Boot scene:**
  - WebGPURenderer with WebGL fallback
  - sky and sun, a ground plane
  - a drivable placeholder car (Rapier)
  - RenderPipeline with bloom and tone mapping
  - the F3 overlay, plus skeletons for the debug menu and presets
- **Pipeline proof:**
  1. Build a traffic cone and an orange barrel through MCP and save their scripts.
  2. Rebuild them headless.
  3. Optimize them, then load them in-game from `manifest.json`.
- **Map proof:** fetch OSM for the Mile Square. Worldgen v0 produces graybox roads and extruded buildings, visible in-game.
- **Deploy readiness:** `vercel.json`; a production build passes. I'll connect the repo to Vercel.
- **Exit:** `npm run dev` shows a graybox downtown with a drivable placeholder car and pipeline-built props, with screenshots.

**M1 — Feel**
- **Scope:**
  - on-foot controller and the camera system
  - one hero car with tuned handling
  - enter and exit, handbrake, flip recovery
  - collisions with buildings and props, basic engine audio
- **Exit:** driving around Monument Circle and the diagonals is fun for 5 minutes with placeholder art.

**M2 — Asset pipeline at scale**
- **Scope:**
  - the material library and the facade generator (4 styles)
  - 3 vehicles (sedan, coupe, CCPD)
  - a character base with 6 variations and 12 animations
  - 25 props and 4 tree types
  - the budget checker
- **Exit:** a contact sheet where every asset is within budget.

**M3 — Downtown beauty pass**
- **Scope:**
  - the Mile Square fully dressed, with its landmarks and the Cultural Trail
  - the full post stack, day/night, rain with wet roads, CSM
  - presets and filters
- **Exit:** the 8 bookmark shots look like a premium indie game, and High holds 60 fps on my machine.

**M4 — Living city**
- **Scope:**
  - traffic, signals, parked cars, pedestrians
  - CCPD with heat levels 1–3, and the respray shop
- **Exit:** a 10-minute session with no permanent gridlock, no pedestrian clipping, and competent chases.

**M5 — Systems and UI**
- **Scope:**
  - HUD, minimap, map with GPS, menus and settings
  - saves, radio, the audio mix, Photo Mode
- **Exit:** a new player can start, play, save and reload.

**M6 — Missions**
- **Scope:**
  - the mission DSL and story missions 1–3
  - taxi and street races
  - the first 10 golden barrels
- **Exit:** all 3 missions are completable end to end, and fail/retry works.

**M7 — Streaming and Expansion I**
- **Scope:**
  - chunk streaming, LOD and impostors, workers
  - Mass Ave, Stadium & Canal, Fountain Square, the inner-loop highways
- **Exit:** a drive from Fountain Square to Mass Ave with no hitch over 50 ms.

**M8 — Expansion II**
- **Districts:**
  - Speedway and the Oval (racing laps)
  - Broad Ripple, the Monon Trail, Eagle Creek
  - the beltway and the cornfield horizon
- **Gameplay:**
  - the helicopter at heat 4 and up
  - missions up to about 10

**M9 — Ship**
- **Polish:**
  - perf and size passes to budget on every preset
  - a title screen and a loading screen with Indy-flavored tips
  - credits, accessibility and settings polish
- **Release:**
  - browser compatibility (Chrome, Edge, Firefox, Safari)
  - a production deploy checklist

---

## 14. Session protocol

**Start of every session:**
1. Read `AGENTS.md`, `docs/STATUS.md` and `docs/DECISIONS.md`.
2. Run the game.
3. Restate this session's plan in 10 bullets or fewer, then work.

**Definition of done (end of every session):**
1. Checks pass: typecheck, lint, unit tests and a production build, plus the e2e smoke test on both WebGPU and WebGL.
2. Bookmark screenshots are saved and shown to me.
3. Benchmark numbers are recorded.
4. The docs are updated: `STATUS.md`, `DECISIONS.md` and `ASSET_LICENSES.md`.
5. Commits are made with clear messages (and pushed if a remote exists).
6. A short report to me:
   - what's new
   - the 3 best screenshots and a perf table
   - an honest list of what still feels bad
   - the plan for the next milestone

   Then stop and wait for "continue".

---

## 15. Begin

Start M0 now. First, give me a few bullets on what you found in my environment (present, missing, versions). Then proceed through M0 and finish with the session report.
