# Festival vendors

Run `node tools/festival/vendors/build.mjs` from the repo root after worldgen. Add `--preview` for three studio views under `.cache/vendors/`. Both modes start a separate factory Blender process. The exporter refuses to reset an interactive session.

The trucks are static service props. Each has three vertex-color batches and one hidden collision mesh for the chassis, counter and cooler. The runtime assigns its night shader to the `Neon_` batch. Artwork is original procedural geometry with lettering tessellated from Blender's built-in font.

Each location is an array of east metres, south metres and counterclockwise degrees around Blender Z. A heading of zero places the hatch facing south. At Meridian the counter faces east, with the through path on its curb side. Keep the west tree at z=79, planter at z=82 and small cart at z=85 out of this bay when rebuilding adjoining streetscape layers.

The build checks clearance against the locally generated road, trail and water strips and rejects centres inside building footprints. These checks do not cover independently generated street furniture or storefront trim. Placement data uses © OpenStreetMap contributors under ODbL.
