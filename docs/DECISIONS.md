# Decision record

## 2026-12-11 · M0

- Use the timestamp-matched Circle_City_Master_Prompt.md in Downloads. No file was registered on the thread. The file describes the live Blender workflow, city and empty repo. Its §§1, 13–15 define this session as M0.
- Keep project dependencies local and use installed Chrome through Playwright. The installed browser has a hardware GPU and avoids a system-wide browser update. Use a command-scoped Codex git identity because no user identity is configured. No remote exists.
- Build an offline, projected city with Blender instead of sending OSM queries from the game. This keeps a static deploy reproducible and lets us merge geometry before loading. Use simple ribbons and footprints first, preserving road metadata for later lane work.
- Start with closed-form geometry and material colors. Defer texture codecs to textured assets. No dependency on external asset libraries, generators or AI credits.
