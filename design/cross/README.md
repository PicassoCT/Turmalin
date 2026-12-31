# Turmalin chamber

Turmalin-Cube02.max is the editable South walk-through with the mechanism visible. The two original Editable Poly objects are preserved alongside the assembly at X = 10. Standard, Seventh and Sealed are separate Max poses. Cube01, Closed, Guard and Walk are earlier versions with an empty center and can be upgraded once.

## What to send back

Save a numbered MAX copy and leave it open with Bridgehead connected. Keep the 8 m scale and the TM_Shell hierarchy. Preserve the individual object names, pivots, TM_Inlays and the 60 separate shutter leaves. TM_Relic_0 through TM_Relic_3 rotate about the center. A single merged mesh loses the independent parts. Bridgehead can export the MAX scene directly. Without a bridge, send the MAX copy or a Y-up GLB with the same nodes, pivots, materials and scale.

## Doors and mechanism

The shell and cutter were captured from Box001 and Box004. The model uses their world-space shapes with the cutter snapped to the shell's 0.375 m reveal and 8/3 m panel grid. Each of the 24 arms and six center hatches has two sliding leaves. The centers start retracted on their own tracks.

The two world-upright arms open when a wall has solid landings on both sides. Over a drop only the upper arm opens. The sideways pair stays shut. Turn the assembly through a quarter-turn to change which pair is upright. Floor and ceiling arms stay shut. In the FPS a Trapper can aim at the center within 6.5 m and press G to seal the passage. To reopen the center and restore the appropriate arms, keep your footing and hold G on the hatch for 1.5 seconds. Occupied passages refuse to close. Both neighbors share the seal.

The four floating parts appear in every seventh individual chamber, including during descent. These parts are visual and have no collision. The game and GLB viewer animate them independently. The Max copies are editable poses without a running animation controller.

## Bridgehead

Use the installed Bridgehead in edit mode. Run commands from MosaicDev/Tools/maxscripts/automation/bridgehead. Inspect after manual changes. Only run build in a scene without the generated nodes. Run upgrade once after build or on a Cube01 assembly. Skip both on Cube02.

```sh
python3 -B bridge.py inspect
python3 -B bridge.py --wait 240 turmalin build
python3 -B bridge.py --wait 240 turmalin upgrade
```

Choose the pose. Independent arm and center commands let you inspect the tracks separately. To preview the game's full seal, close the arms first.

```sh
python3 -B bridge.py turmalin closed --face South
python3 -B bridge.py turmalin seal --face South
python3 -B bridge.py turmalin reopen --face South
python3 -B bridge.py turmalin guard --face South
python3 -B bridge.py turmalin walk --face South
python3 -B bridge.py turmalin plain
python3 -B bridge.py turmalin relic
```

Each write has its own recovery.max and turmalin-scene.max in the returned folder. The job preserves your working file. In Max the poses are applied on demand. North is Max +Y and South is -Y. Rotate TM_Shell in quarter turns, then set the pose again. Turmalin.ms is the optional standalone loader. Keep TurmalinCore.ms, Turmalin.dat and Additions.dat beside it.

## Browser assets

[Turmalin-Cube.html](../../exports/viewers/Turmalin-Cube.html) previews the GLB with automatic docking. Choose In passage to see both walls. Rotate changes the local pair of panels used for the vertical opening. G toggles the South seal. Choose Interior to look around the room or Relic to inspect the suspended rings.

Turmalin-Vault.glb is the textured chamber for external editors. Its metallic surface, violet emission and tangent-space normals are embedded. The geometry source is Turmalin.glb. Keep the original Max and Blender sources for geometry edits. Turmalin-Circuit.glb and Circuit.png preserve the previous pattern.

The four tiles are the lattice, arched hatch, bronze deck and ribbed window. A shared atlas keeps the moving leaves in one instanced draw in the game. Both halves sample the same design in local coordinates. The game tints the light per piece and marks seals in amber. The GLB uses a fixed violet light. The viewer hides fully parked center leaves. In a separate editor, these remain accessible on their original rails.

To rebake the artwork run `node design/cross/bake-vault.cjs` with `@napi-rs/canvas` installed. This writes Turmalin/dist/vault.jpg, Turmalin/dist/vault-normal.jpg, Vault-metal.jpg and Vault-light.jpg. The maps are included, so this dependency is only needed to edit the pattern.

The GLB contains only the chamber with extras for face, hatch and opening travel. Blender source uses right-handed Z-up coordinates. The GLB is Y-up and the travel metadata is in Max coordinates [X,Y,Z], converted to [X,Z,-Y] by preview.js. Center leaves start open, so subtract the travel to shut them. Arm leaves start shut and add travel to open. For bevel inspection open Turmalin.blend.

The game uses the exported shell and four mechanism meshes from the Max DAE. Its instanced panel leaves and physical apertures follow layout.js. If the panel grid changes, update layout.js and check the matching GLB. The static GLB importer in design/import.js is for the older room format.

From TurmalinDev, refresh the chamber module, run the tests and rebuild the game and viewer.

```sh
python3 design/cross/pack-room.py design/cross/Turmalin.dae
npm --prefix Turmalin test
node tools/bundle.js
python3 design/cross/pack-vault.py
node design/cross/bundle-preview.js
```
