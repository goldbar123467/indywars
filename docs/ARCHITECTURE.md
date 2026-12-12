# Runtime and build

Static Vite app. No server. Node tools process cached OpenStreetMap extracts offline. Blender reads a projected map and generates meshes in meters. The optimization step publishes a manifest last. Commit it with every referenced file. Restore them together on rollback.

World coordinates use (0,0,0) at the mapped monument center, 39.768522 N, 86.158043 W. East is X, north is negative Z. The local projection scales longitude by 111320 cos(latitude) and latitude by 111132 meters per degree. Centimeter rounding is for storage only. Blender uses Z up with north on Y. Districts currently retain local scale. Future remote districts keep their internal scale and translate along radial corridors, shortening only connecting roads. No streaming or workers in the M0 slice.

## Data path

1. tools/osm-fetch.mjs queries Overpass for 39.7592 to 39.7776 N, 86.1705 to 86.1457 W. The gzipped response is ignored by Git. A partial answer or remark fails the fetch. Cached raw data takes precedence. Without a cache, worldgen copies the pinned, public derived database.
2. tools/worldgen.mjs emits map v1 with snapshot, origin, license, road point arrays, names, oneway, lanes, width and speed tags, plus closed building footprints without the repeated end point. Height precedence is meters or feet, levels × 3.7 m, then a deterministic district estimate. Roof and bridge ways are excluded. Monument way 339773760 gets a hand-scripted substitute.
3. Blender bakes the static world, vehicle and props. Node publishes compressed GLBs, the map and a manifest. The game fetches the manifest, loads the map and decodes four GLBs in parallel. The same map drives a cached north-up minimap raster, rotated under the player's marker. No runtime OSM, external content or account calls.
4. A missing file or incompatible map fails boot with a visible error. Restoring the last complete manifest and its payloads recovers the game. Rebuild before publishing. Retire unreferenced hashes only after old clients have aged out.

## Frame order

- Poll actions once per animation frame. W/S or triggers drive, A/D or left stick steer. Drag or right stick orbits. Menus gate the simulation. Reset clears velocities, restores props and snaps the camera.
- Accumulate at most 100 ms. In each 1/60 s tick apply throttle, speed-sensitive steering and brakes to four raycast wheels, then step Rapier. A fixed proxy supports the wheels. Static wall and island proxies and dynamic prop boxes resolve chassis contacts. A 965 m square half-extent guards the end of the district.
- Interpolate X/Z and shortest-path yaw. Props use the latest rigid-body transforms. Animated wheel hubs are separate glTF nodes. The chase camera ray tests the static proxies. Its short-arm position remains below the awning.
- A sky dome, hemisphere fill and shadowed sun feed a scene pass. TSL road noise, optional bloom and the output tone transform run on both backends. High and Low sample frame cost over 1.35 s windows after 90 frames. Scale drops by 0.10 or recovers by 0.05 with hysteresis. Custom scale is fixed. This is an initial preset surface.
- Capture CPU submission time, GPU timestamps when available, renderer counters and supported heap telemetry. Preact refreshes the HUD about 20 times per second. IndexedDB key cc:position contains a version 1 car pose only. No rendering objects enter storage.

## Measurement

The production runner records requestAnimationFrame intervals over 30 seconds after two seconds of warm-up. The controller aims 0.255 rad ahead on the nominal 59 m ring and actuates the same inputs as free drive. Route distance and maximum radial error include warm-up. Frame percentiles use nearest ranks. Draws, triangles and JS heap are peaks. The cold run disables caching and emulates 50 Mbps down with 35 ms latency on loopback. Its ready threshold is five rendered frames, including asset fetch, decode and initialization. The GPU field in F3 is the backend query duration, not end-to-end frame time.
