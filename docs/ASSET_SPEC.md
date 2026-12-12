# Asset contract

Use Blender meters and ground-center pivots. Vehicle origin is the axle midpoint at pavement level. Local forward is +Y in Blender and −Z in glTF. Apply geometry transforms, exclude cameras and lights, export GLB 2.0. Name collision proxies COL_* and emissions EMIS_*. Use the names in master §9 when adding interactive vehicle parts.

Props have a 50–2,000 triangle LOD0 budget. Production vehicles target 20–40k / 8k / 2k and characters 6–12k. Downtown is a merged M0 district. The later chunk budget must fit 4M visible triangles at High and 1M at Low. Only use power-of-two textures and log third-party inputs. No baked maps yet.

## M0 inventory

| Key | Visible triangles | Collision | Origin |
| --- | ---: | --- | --- |
| cone | 860 | COL_cone | foot center |
| barrel | 1,036 | COL_barrel | foot center |
| coupe | 3,828 | COL_chassis | pavement under axle midpoint |
| downtown | 193,454 | COL_ground, COL_walls, COL_island | Monument Circle |

The coupe is a placeholder with body and four rotating wheel hubs. The district cap is 850k at this stage. Repeated props share instance batches by primitive. Use meshops before export only where needed. Keep geometry transforms in meters. The three-dimensional map is flat in elevation except for buildings and scenery.

Each GLB manifest entry provides file, bytes, tris, bounds, lods and colliders. min and max are three-element world vectors. Aggregate bounds include proxies, triangle counts exclude them. Only LOD0 exists. Hashes use the first twelve SHA-256 hex digits. The map entry identifies its ODbL license. The budget check reads every GLB back through Meshopt, checks counts, named proxies, byte sizes and hashes, and rejects unexpected textures. Add the KTX2 stage before introducing textures.

Use npm run previews after worldgen to render the three portable assets in EEVEE and build [the contact sheet](../blender/previews/contact.png). The neutral studio uses two area lights and a constant world, with no downloaded environment.
