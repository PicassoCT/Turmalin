# The Cradle

Open [Turmalin-Cradle01.max](../Turmalin-Cradle01.max) in 3ds Max 2018 or newer. This is the scene saved by Bridgehead. One Max unit represents one metre. In Max, +Z is up and +Y leads out of the doorway. Stand near the opening and look back at the amber capsule. Turn on shaded materials to check the grain. If the original VMware share is unavailable, point Asset Tracking at [Turmalin/dist](../../Turmalin/dist) to resolve the six JPG files. The basalt, idol and relic textures each have a matching normal map.

## Editing the model

The 38 egg layers hold 13 humans, 12 androids and 13 Galerta. Layer names include the species. The sleeping sockets and their occupants use instanced splines. Make a part unique before changing a single sleeper. In the modifier stack, open the spline under **Cradle live Surface** and enable Show End Result. Use area selection to move the coincident section and rail knots together. The UV modifier stays live. Surface steps are zero for editing on the shared machine.

The Awakening layer holds a horizontal capsule with a waking fighter. The floor seal sits beneath it. The West and East layers are separate door leaves. Slide the whole West layer 2.74 m toward −X and the East layer 2.74 m toward +X to preview full travel. Save edits under a new number. Max holds the static poses. The moving lift, glass shaders and heartbeat run in the browser.

## Rebuilding

From this checkout, run `node models/Cradle/export.cjs` to refresh the shape data and inventory from [cradle.js](../../Turmalin/dist/cradle.js). The exporter never reads changes back from a saved Max scene. Use `node tests/cradle.cjs` to check the geometry, material inventory, hatch travel and both base orientations.

With an empty Max scene, run `Build_Cradle.ms` beside the data and keep the checkout layout. For the local Bridgehead installation run `python3 -B models/Cradle/install.py` from this repository. It installs the fixed cradle operation in the local MOSAIC Max tools and stages the data and texture maps in the VMware share. In the Bridgehead directory run `python3 -B bridge.py inspect`, then `python3 -B bridge.py turmalin cradle` against an empty scene with editing enabled. The worker checks the full list of names, live surfaces and material assignments. Copy the returned turmalin-scene.max to a new numbered file in models.
