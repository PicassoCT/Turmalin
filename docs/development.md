# Turmalin development guide

[Back to Turmalin](../README.md) · [Build and test](#build-and-test) · [Host a match](#host-a-match) · [Audio](#audio) · [Graphics](#graphics) · [Edit the chamber](#edit-the-chamber)

## Workspace

Use the repository root for the commands in this guide. The local development folder is called `TurmalinDev/`. Keep purchased models, working screenshots and generated exports outside Git. Selected public screenshots and the logo live in `docs/images/`. References to those folders describe local files.

| Folder | Contents |
| --- | --- |
| [Turmalin/](../Turmalin/) | Game runtime. The browser loads `dist/`. The multiplayer host uses `server.js` and `package.json`. |
| [models/](../models/) | The Cradle Max scene, spline source and Bridgehead installer |
| [design/](../design/) | Editable models, textures, concept art, audio and asset tools |
| `boughtModels/` | Purchased packs and their local derivatives |
| `screenshots/` | Captures from play sessions |
| [tools/](../tools/) and [tests/](../tests/) | Build scripts and automated checks |
| `exports/` | Standalone builds, review viewers, packages, video, audio and images |

### Where to make a change

| Area | Entry points |
| --- | --- |
| Input, menus, tutorial, HUD and replay | [game.js](../Turmalin/dist/game.js) |
| Movement, damage, bot routes, placement and scoring | [sim.js](../Turmalin/dist/sim.js), shared by the client and host |
| First-person weapons, effects and architecture | [render.js](../Turmalin/dist/render.js), [ruins.js](../Turmalin/dist/ruins.js) and [cradle.js](../Turmalin/dist/cradle.js) |
| Room geometry and hatches | [Chamber sources and export steps](../design/cross/README.md) |
| Input validation, snapshots and room lifecycle | [net.js](../Turmalin/dist/net.js) and [server.js](../Turmalin/server.js) |
| Offline HTML packaging | [bundle.js](../tools/bundle.js) |

With the host running, refresh the browser after editing a client script. Restart the host after changing shared simulation or server code. Rebuild any standalone files separately.

## Build and test

Run these commands from the repository root with Node.js 20 or later and npm.

```sh
npm --prefix Turmalin install
npm --prefix Turmalin test
node tools/bundle.js --public
```

The test suite covers movement, combat, bot decisions, building, transport, the Cradle and tutorial cues. It loads the default chamber. The public bundle writes `exports/builds/Turmalin-public.html` and needs no installed packages. Keep new exports in the matching subfolder of `exports/`.

Use `node tools/bundle.js` for the personal build at `exports/builds/Turmalin.html`. Keep that file local when it includes purchased art.

The personal standalone build and direct localhost sessions load the optional boughtModels/work/local-art.js for the purchased spear and Atlach. The game uses 17,943, 4,793 or 1,199 triangles for Atlach according to distance and quality. The optional Blender script tools/bake-patina.py writes local-art-next.js with per-vertex occlusion for review. The source archive, public build and LAN clients use the procedural Lance and a skeletal spider. Keep the Max authoring tools and purchased files outside the directory served by the host.

## Host a match

### Public playtest

[Deploy the Blueprint](https://render.com/deploy?repo=https://github.com/PicassoCT/Turmalin) in a Render workspace. Review the single free web service in [render.yaml](../render.yaml). Once the deployment is live, open the assigned HTTPS address and select **Play online → Find a match**. Share that address with players. No player needs a separate server or a port opened on their router.

The service runs one Node process in Frankfurt. It serves the client, accepts secure WebSockets at `/match` and keeps rooms in memory. Keep the instance count at one. A restart loses active matches. Automatic deploys are disabled so a push mid-round won't disconnect players. Deploy new commits between matches. A [free instance](https://render.com/docs/free) can sleep after 15 idle minutes. Allow about a minute for the first visit to wake it up. Monitor outbound bandwidth and CPU before increasing capacity.

| Setting | Blueprint value | Purpose |
| --- | --- | --- |
| `TURMALIN_PUBLIC` | `1` | Enables the online menu and excludes optional local artwork. Browser connections must come from the game site or the explicitly configured `GAME_ORIGIN`. |
| `TURMALIN_PUBLIC_SLOTS` | `10` | Public match size, including bots. Supports 10, 20, 30, 40 or 50. |
| `TURMALIN_MAX_ROOMS` | `2` | Total concurrent rooms, up to 8. Public mode reserves space for at least one public room. |

`GET /healthz` checks the HTTP process. `GET /api/lobby` returns the number of human players in public matches, the number of public matches and the configured public match size. It omits callsigns and room codes. Unlisted codes keep matches out of matchmaking. Anyone with the code can join. Invite links expire when the match ends or the last person leaves.

### Other Node hosts

Use Node.js 20 or later. Set `TURMALIN_PUBLIC=1` in the service environment for a public game. Configure HTTPS and [WebSocket upgrades](https://render.com/docs/websocket) on the same origin. The process listens on `PORT` or 8080. The host needs only the Turmalin folder and its installed dependencies.

```sh
cd Turmalin
npm ci --omit=dev --ignore-scripts
npm start
```

With public mode off, **Multiplayer** accepts codes and lets you set the match server manually. A separately hosted frontend needs its exact origin, including scheme and any non-default port, set in `GAME_ORIGIN`. Use the host’s HTTPS site to join from a browser. Static HTML on its own supports bot play.

Use the same build for the host and all clients. The host validates inputs, advances at 60 ticks per second and sends quantized player states and events at 20 Hz. Clients predict movement, replay unacknowledged input, and interpolate remote actors. A short position history supports hit checks. The simulated 50-client tests cover tick execution, packets and WebSocket framing in memory. They do not measure WAN latency, packet loss, browser frame rates or real host capacity.

### Check a room with two browsers

For an automated deployment check, run `node tools/check-public.cjs https://YOUR-SERVICE.onrender.com` from the repository root with the game’s dependencies installed. Substitute the assigned address. With an empty public lobby the check connects two temporary players, verifies their shared roster and input acknowledgements, then disconnects both.

1. Open the public HTTPS address in two browser profiles. Pick a different callsign in each.
2. Select **Find a match** in the first profile. Press **P → Copy invite link**. Open the link in the second profile and join. In an otherwise empty 5v5 room, **Tab** should show two people and eight bots.
3. Switch class on the base deck, move and fire in one window. Check the other window for the same action. Close the second window and check that a bot takes the empty slot.

If the menu loads but joining fails, check the WebSocket upgrade request to `/match` and the origin of the page. If the browser reports a room asset mismatch, refresh both clients from the same host and rebuild any standalone copy.

### Duel verdicts

[verdict.js](../Turmalin/dist/verdict.js) owns pair tracking, the six-second ballot and the spectator clock. The host tracks reciprocal attacks within 8 m. A gap over 2.1 s, leaving reach, death or entering DropIn breaks the exchange. At least two distinct attack ticks per side and a direct finishing hit are required. The initial qualifying duration is 5 s. Early and repeated contenders raise the threshold, while quiet stretches lower it to a minimum of 3 s. A separate 180 s lockout limits the frequency even in a crowded room.

The server records the finishing direction, duration, victor and first grounded tick in the verdict. The defeated slot stays out of combat. It follows moving surfaces without receiving control inputs. The client animates a kneel and bow from those fields, including for late arrivals. The victim sees the same sequence after their 1.5 s replay. The host snapshots the final pose at the verdict. Life leaves a collapsing echo at the bow and allows immediate respawn. Death recalls the fighter in front of the current victor, then releases the kneel into a ragdoll after 350 ms. The victor is immune from recall through three seconds after contact. A dead, departed or DropIn victor strikes in effigy at the duel site. The clock for the 60 s exile starts at the verdict. A fall into lava uses buoyancy. The two bonus points and six seconds of Haste are granted when voting opens.

[Tribunal](../Turmalin/dist/tribunal.js) projects the two rigs from the host clock over the middle of the shaft. Its base tracks DropIn. The in-world sword and the projection use the same motion, with no attack input, damage trace or second kill. The [plea](../design/audio/verdict/pack.py) uses the pod mixer, including its 26 m cutoff, and leaves room for the Herald.

The client sends bounded manual view deltas with the active ballot number. They are never repeated as held input. The host scores paired travel in opposite directions and keeps one mutable vote per human slot. The local edge colour previews that choice. Snapshots contain totals, the outcome and the spectator deadline. Connection loss drops that vote and the affected slot remains unavailable until the verdict or penalty ends. Rooms have no persistent identity across reconnects.

Run `node tests/verdict.cjs` to check the timing, motion filter, network snapshots and eventual spawn. The [Herald brief](../design/audio/verdict/REQUEST.md) lists the optional recordings. Existing calls play when a key is missing.

## Audio

Falling stones push air through their vents. The low rumble and metallic scrape follow the moving formation, growing as it accelerates and passes nearby. A bass impact and three returning echoes mark contact. The controller hears the drop in the center of the stereo field. The Sound effects setting controls both phases.

Gunfire layers a shot with a bolt and return stroke. A nearby bullet pans to the side where its trajectory passes you. Surface hits can trigger a ricochet. The recordings from Freesound are bundled for offline use. See [Sound.txt](../Turmalin/dist/Sound.txt) for source links, licenses and editing credits.

### Close combat

Open the [listening room](../design/audio/combat/index.html) locally to compare blade materials, the two shields and the harpoon sequence. It uses the same [mixer](../Turmalin/dist/combat.js) and twelve offline samples as the game. The standalone bank is checked in. The optional [packing script](../design/audio/combat/pack.py) reads the original stereo takes from the local sound archive.

The client plays the wielder’s swing immediately. The host supplies the blade contact, direction and target form. A parry produces steel sparks. A cut sends blood, oil or Galerta fluid along the blade’s path. The host also signals the first forced loss of footing on a harpoon line. The cry follows the victim in stereo. Run `node tests/combat-audio.cjs` to check the mixer with a simulated audio clock.

### Tutorial voice

The Cradle guides all eleven lessons. Press B to hear a step again or N to skip. The wall kick cue starts on contact. The drop prompt plays only if you are still placing your first stone after the controls are explained. Movement and input stay live during narration. Pausing or finishing a step fades the line.

The [13 original guide takes](../design/audio/snippets/tutorial/) are 48 kHz mono WAV files. To refresh the offline guide bank, install SoX and run `node design/audio/tutorial/pack.cjs`. Run `node tests/guide-test.js` to check the cue order with a simulated audio clock.

### Arena commentator

[The Herald](../design/audio/herald/README.md) announces changes of team at DropIn, Fast Fall and the collapse of one or more layers. Each event has a distinctive sequence of machine tones and alien syllables. Switch it off independently in Settings under Arena commentator. The tutorial keeps the channel clear for the Cradle.

### The Cradle

The [listening room](../design/pods/index.html) lets you hear all eight takes and switch between four paintings. The [Max model](../models/Turmalin-Cradle01.max), [editing notes](../models/Cradle/README.md) and [sound notes](../design/pods/README.md) share the same design.

## Graphics

### Title artwork

[The Abyss](../design/title/Abyss.png) looks straight down the shaft past two falling duelists. The late spectators still have front-row seats. [Compare the paintings](../design/title/index.html) side by side or drag the divider across them. Select The Abyss (first version) to compare the anatomy of the two falling fighters.

Run `node design/title/bundle.cjs` to create `exports/viewers/Turmalin-Title-Comparison.html`. This offline edition also includes the current menu overlay so you can check the same controls against all four paintings.

### Gallery captures

The [README logo](images/turmalin.svg) uses the title screen lettering and team colours. The README and field manual show staged gameplay from the public 0.5.17 build. Use a public build for repository screenshots so they show the assets players get from a fresh clone.

After making the personal build, run `node tools/gallery-review.cjs` from the project root with Playwright available to Node and Chrome installed at `/usr/bin/google-chrome` (or set `CHROME` to its executable) to capture the thirteen views and write `exports/viewers/Turmalin-0.5.24-Gallery.html`. Run `node tools/gallery-review.cjs Oblique Atlach` to compare the layered edge with the view straight through the glass.

To compare the city art with a previous build, keep its captures in `screenshots/` and run `node tools/gallery-review.cjs --compare 0.5.21` after the new captures. Open `exports/viewers/Turmalin-0.5.24-Cities.html` and drag the divider in any of the six matching views.

The flooded city and ceiling use the paintings in [design/city](../design/city). The game loads their JPEG copies from `dist`. The east wall uses a flat backdrop behind the aqueducts. The sea mirrors the district across Y = −2.36 m in a capped render target when the breach and sea are in view. Only the water material samples animated distortion. Keep the shoreline 19% above the bottom when replacing the painting. The falling shadows and the mask for the leaning tower use coordinates from the 1774 × 887 original. The overhead painting wraps around a curved vault with its eye at the centre.

After building the public HTML, run `node tools/equipment-review.cjs` to create `exports/viewers/Turmalin-0.5.24-Studies.html`. The silent viewer shows the far shaft, wind, planted shields, Crucible, Reflux, sea and carried Aegis. Use the arrow keys to switch views and Space to pause. Open with `#crucible` or `#aegis` for a specific animation, or `#stills` for repeatable comparison frames. Run `node tests/devices.cjs` to check the simulation and multiplayer inputs.

The moving gallery shares a seamless bone material across the skeletal guests and all three Atlach meshes. Pores, shrinkage cracks, mineral stains and traces of gilding follow the rack as it rises. PBR controls the variable surface roughness and metallic flecks. Normal Maps controls the relief independently.

### Railgun impacts

After `node tools/bundle.js --public`, run `node tools/rail-review.cjs` to build `exports/viewers/Turmalin-0.5.24-Obsidian.html`. Use the arrow keys to switch between the gallery floor, a viewing pane and the outer wall. Space replays the shot. Each view uses the game's Railgun and renderer.

The client traces the server's shot segment against the fixed gallery geometry and outer panels. Each exposed face sheds fragments. One instanced mesh holds up to 192 shards across all shots. The debris is cosmetic and adds no network messages.

## Carved galleries and lava

The local effects preview is `exports/video/Turmalin-Standards-and-Fire.mp4`. The fixed wall banners and shorter moving banners show the two teams. Braziers and rocket exhaust use a noise field for the flame volume. Glowing fragments streak along their flight paths. The final shot follows a lava death.

The shared simulation defines the pillar positions for movement, hits, paths and rendering. The network asset version was advanced for the changed collision layout. Use the same build on clients and server.

Distance controls mesh and shader detail even when adaptive detail is off. At a 78° field of view and full scale the lava grid drops from 25,088 to 1,800 triangles above 40 m and to two above 100 m. Fine cracks, small currents and stone normals fade sooner. The controller view uses the flat mesh and the overview shader. The main channels still move. Magnification increases the detail range. The stone piers and ornaments share coarse meshes at distance, with different switch distances on approach and retreat to avoid flicker. Hits and collision are independent of graphics detail.

The game ships with the packed flow field and both stone textures. To rebuild those assets after changing the artwork, run `node design/bake-caldera.cjs` with `@napi-rs/canvas` installed. Then rebuild the standalone game as usual. The flow field is sampled as linear data. The stone texture uses sRGB with tangent-space normals.

Open design/visual-review/lava/index.html to compare the painting with the Chrome capture, watch a five-second clip, or switch between builds from the same camera. The earlier art review remains available. Run `python3 design/bundle-lava.py` to update the offline viewer.

## Graphics and performance

Open Settings from the main menu and choose Benchmark to run 49 simulated opponents plus the camera player with 3,144 of 3,200 cells filled. After warm-up, the 15-second sweep reports average, 99th percentile, slowest frame, frames at or below 30 FPS and actual render size. It tests local gameplay and rendering. Network transport has its own test. Performance varies with hardware and scene.

**Save frame report** exports a chronological CSV. Each interval starts at the listed animation timestamp, in seconds since warm-up ended. X, Y and Z are eye coordinates in metres. The route crosses the crown for six seconds, the gallery for five and the interior for four.

Compare the interval to the CPU time spent inside the callback, including simulation, chamber updates, scene preparation, draw submission and HUD. These times are in milliseconds. The optional GPU timer runs asynchronously and stays blank when unavailable. The callback columns measure the delay between the browser’s animation timestamp and entry to that callback. Look at nearby frames too. A stalled presentation can reflect earlier work.

See [Graphics and performance](field-manual.md#graphics-and-performance) for detail levels and player settings.

## Armor and weapons

Open design/lineup/index.html for the armory. See design/lineup/README.md for the static Max spline studies and animated GLB models. Open design/lineup/cube/index.html to compare the original violet concept and white reference with staged game renders. Use Before / after to compare the previous and current textures at the same gallery exit. The weapon and HUD were hidden for the chamber comparisons.

Run `python3 design/bundle-armory.py` to refresh the offline armory in `exports/viewers/Turmalin-Armory.html`.

The three fighter bodies, ten weapons, sentry, Skyspear and airborne bonuses use the fitted surface maps in Turmalin/dist/relic*.jpg. The color map, normal map and packed roughness and metalness map share a 2048 × 2048 layout. The green channel of the packed map controls roughness and the blue channel controls metalness. The three body studies in design/lineup/models have these maps embedded. The private Lance retains its purchased artwork.

Run `node design/bake-finishes.cjs` with `@napi-rs/canvas` installed to rebuild the maps from design/finishes/metals.png. Run `node design/export-models.cjs` to update the three GLBs. Run `node tools/bundle.js` to rebuild the standalone game.

## Weapon effects

Open design/visual-review/arsenal/index.html for the archived 0.5.7 and 0.5.6 comparison of thirteen weapons and traps. The new materials, full Fang turn and thinner Railgun wake appear in the 0.5.8 armory. Each pairs a painting with staged game clips and stereo sound. Switch between 0.5.7 and 0.5.6 above the clip. Study 12 includes a separate demonstration of all four ways the tether breaks. The Railgun penetration test is the opening view. Use the arrow keys to browse. Choose Still to restore the contact frame. The current Fang adds a directional guard and harmless bullet ricochets to the blade clashes shown in the archive.

The full-resolution concept sheets, prompts, clips and isolated Skyspear demonstration are in the same folder. Run `python3 design/bundle-effects.py` to rebuild the offline viewer.

## Earlier visual review

Open design/visual-review/index.html to compare seven art references with staged offscreen game renders. It shows the empty opening, first stone, gallery, greatsword, Spiral firing from the hip and through the sights, the Railgun charge and beam, and the DropIn HUD.

The shaft and the default chamber use tangent-space normal maps. The stone maps are included in Turmalin/dist. To rebake after changing the 1024 × 1024 source tiles, run `node design/bake-normals.js` with ImageMagick installed, then `node tools/bundle.js`. The chamber uses a separate 1536 × 1536 material atlas shared by its recessed lights, sliding hatches and floor plates. See design/cross/README.md for the bake process and Turmalin-Vault.glb. Custom GLB chambers use their own materials.

## Edit the chamber

Use a numbered copy of Turmalin-Cube02.max and keep the named parts, pivots, scale and parent hierarchy. Leave it open with Bridgehead connected for export. See design/cross/README.md for the model files, preview and build steps.

## Legacy static room importer

Importing a static room replaces the chamber and disables its machinery and panel logic. The chamber tests require the default asset.

Open design/Room-template.glb in a 3D editor. It includes a simple blockout and transparent collision proxies. The default chamber draws its panels from Turmalin/dist/vault.jpg and Turmalin/dist/vault-normal.jpg. The template gives you its dimensions for building your own mesh.

* The glTF origin is floor center, metres, Y up. Fit visible geometry between X and Z ±4 m and Y 0 to 7.62 m. In Blender, use Z up and export with the standard glTF Y-up conversion.
* The legacy importer supplies the 8 m square floor and roof on an 8 m storey. Keep the central 2.4 m of both axes free from floor to ceiling. This makes four aligned openings. Keep the area below the hatch clear.
* Give solid obstacles separate box proxies named COL_ followed by a unique name. Their world-aligned bounding boxes drive collision and ray tests. Include them in the export. They are removed from the rendered scene. Delete unused proxies. Keep the visible artwork clear of the walkable paths too.
* Use a static binary GLB with embedded resources, ordinary materials, no mesh compression, no rigs and no animated nodes. Keep material count low for instancing.
* Keep a copy of your source. The importer replaces Turmalin/dist/room.js. Rebuild, restart the host and refresh clients together. Each import gets a version tag to prevent joining with different collision files.

```sh
node design/import.js path/to/my-room.glb
node tools/bundle.js
```

To restore the moving chamber use `node design/import.js --reset` and rebuild. Run `node design/template.js` to recreate the unmodified GLB template.

Third-party notices are in Turmalin/dist/Three.txt, Turmalin/dist/Font.txt and Turmalin/dist/Sound.txt. The Three.js GLTFLoader and triangle conversion helper are bundled as classic scripts. The server dependency is ws.
