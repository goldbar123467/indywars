# Asset contract

Use Blender meters and ground-center pivots. Vehicle origin is the axle midpoint at pavement level. Local forward is +Y in Blender and −Z in glTF. Apply geometry transforms, exclude cameras and lights, export GLB 2.0. Name collision proxies COL_* and emissions EMIS_*. Use the names in master §9 when adding interactive vehicle parts.

Props have a 50–2,000 triangle LOD0 budget. Production vehicles target 20–40k / 8k / 2k and characters 6–12k. Downtown is a merged M0 district. The later chunk budget must fit 4M visible triangles at High and 1M at Low. Only use power-of-two textures and log third-party inputs. No baked maps yet.
