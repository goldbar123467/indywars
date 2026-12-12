# Circle City

A small, driveable Indianapolis prototype for desktop browsers. Start on North Meridian and turn right onto Monument Circle. Keep the monument on your left. The orange drums and cones move on impact.

```powershell
npm ci
npm run dev
```

Use **W / S** to drive and reverse, **A / D** to steer, **Space** to brake and **R** to reset. Drag to look around. Arrow keys work too. **Esc** opens pause, position save/load and credits. **F3** opens telemetry, presets, bloom, tone mapping, wireframe and camera bookmarks. The standard gamepad mapping uses triggers, sticks and A. A movement input returns a bookmark camera to chase mode.

Try [free drive](http://127.0.0.1:5173/), [forced WebGL2](http://127.0.0.1:5173/?backend=webgl), [aerial](http://127.0.0.1:5173/?shot=circle_noon) or [the scripted drive](http://127.0.0.1:5173/?bench=downtown_drive). Open the exact URL printed by Vite if the default port is occupied.

See [setup](docs/SETUP.md), [status](docs/STATUS.md), [performance](docs/perf/M0.json) and [source brief](docs/MASTER_PROMPT.md). The app uses [OpenStreetMap](https://www.openstreetmap.org/copyright) data under ODbL. See [licenses](docs/ASSET_LICENSES.md).
