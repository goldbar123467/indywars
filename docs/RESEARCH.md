# M0 preflight · 2026-12-11

Decision under test is whether an offline Blender-built OSM district and four suspension rays fit a 25 MB static launch and work on two graphics backends. No prior build existed. No machine learning is required.

| Candidate | Evidence and limit | Decision |
| --- | --- | --- |
| [StreetGen](https://arxiv.org/abs/1801.05741v1), Cura, Perret & Paparoditis, Jan 2018 | Preprint abstract only. Authors describe reconstructing Paris streets from GIS. No evidence here for this map or frame budget. | Retain road centerlines as data distinct from surface meshes. No database dependency or borrowed code. |
| [UrbanWorld](https://arxiv.org/abs/2407.11965), discovery only | Abstract describes learned appearance generation. No reproduction or model use. | Reject for deterministic grayboxes. |
| [Three r187](https://github.com/mrdoob/three.js/tree/r187), MIT | Inspected installed Renderer, RenderPipeline, Info, SkyMesh, GLTFLoader and BloomNode code/examples. npm ships jsm examples without HTML demos. | Use the native output transform after bloom. Assert actual backend, not requested URL. |
| [Rapier JS](https://github.com/dimforge/rapier.js), Apache-2.0, compat 0.21.0 | Inspected installed controller types and [API](https://rapier.rs/javascript3d/classes/DynamicRayCastVehicleController.html). Controller sets velocities, world still needs to step. | Use built-in wheel rays, verify sign and turning via simulation tests before tuning. |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform), 4.5.1, MIT | Project-local CLI and Node API. Compression can quantize coordinates. | Verify in loader and measure bounds. Keep millimeter-scale street markings separate from coarse region quantization. |

Recheck these choices if world size or renderer changes. Actual checks and measurements belong in STATUS and perf, not paper claims.
