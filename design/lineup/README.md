# Turmalin 0.5.8 armory

Open index.html to see the in-engine studio studies. Compare both builds under identical lighting in Before and after. The Fang and Railgun demonstrations include sound. Pick a body and class for front and back plates. Choose Held by fighters to compare poses. The two painted sheets establish body and class direction. The ten weapon plates are renders from the game geometry. Open cube/index.html for the violet chamber study and the original white lattice reference.

The models directory contains three GLB rig studies. Each has a skin, embedded PBR maps, an idle clip and a movement clip. The runtime generates body and class combinations with the same joint layout. The GLBs are representative bodies rather than a full animation library.

## Max 2018

In an empty scene choose Scripting → Run Script → max/Build_Turmalin_Lineup.ms. Leave the data files beside the script. It builds 27 asset layers, with 1,014 live cage objects in the verified lineup. It does not save over an existing scene. Work in a new copy. Open the base spline in the modifier stack, enable Show End Result and use area selection so shared ring and rail knots move together. Keep the Surface, Mesh Select and Normal modifiers enabled. Render with a key light and a rim light to see the neutral metal finishes. These poses are editable static reference geometry. They have no skin controller or texture atlas. The browser uses its own materials.

Human, Android and Galerta hold Spiral, Railgun and Bloom. Rifleman, Sentry, Gunner, Bomber, Duelist, Lancer and Fisher carry the other seven weapons. The Bracers layer belongs to Duelist. SentryGun is the deployable turret. The Patron layer is a reclining skeleton. Seed, Aegis and Haste are the bonuses. The long falling weapon is Skyspear. The Trapper's hand weapon is Lance.

Run node design/export-cages.cjs from TurmalinDev to regenerate the coordinate files from the game. This overwrites the generated data files in this directory. The script does not read Max edits back into the game. Run node design/export-models.cjs to export updated GLBs.
