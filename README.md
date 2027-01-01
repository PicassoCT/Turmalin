# Turmalin 0.5.12

A desktop-browser prototype of a vertical team blood sport. Three.js r159, WebGL, fixed 60 Hz simulation, and a Node WebSocket host. All artwork, geometry and effects are included locally.

## Start playing

From the repository root, run `node tools/bundle.js --public` with Node.js 20 or later. Open `exports/builds/Turmalin-public.html` in a desktop browser to play against bots. For multiplayer, follow [Host a match](#host-a-match). Keep the host and players on the same build.

## Title screen

The main menu stages a 24-second fight behind the sentry in the original artwork. The battle runs on its own clock, so *While I Still Answer Alone (The Gate)* can play through the visual loop. The four fighters use the in-game combat rig with choreographed volleys, grenades and Huntjumps. No match or network connection starts in the background.

An off-axis projection in [theatre.js](Turmalin/dist/theatre.js) aligns the five decks with the painted gallery. [gantry.js](Turmalin/dist/gantry.js) builds the platforms and banners. [duel.js](Turmalin/dist/duel.js) sets the routes and firing times. The title scene draws at up to 30 fps. It pauses behind dialogs and releases its graphics resources on match entry. Switch off **Camera motion** or enable reduced motion in the operating system to keep the original still. The still also covers unavailable WebGL and a lost graphics context.

## Workspace

Use the repository root for the commands in this guide. The local development folder is called `TurmalinDev/`. Purchased models, screenshots and generated exports are kept outside Git. References to those folders describe local files.

| Folder | Contents |
| --- | --- |
| [Turmalin/](Turmalin/) | Game runtime. The browser loads `dist/`. The multiplayer host uses `server.js` and `package.json`. |
| [design/](design/) | Editable models, textures, concept art, audio and asset tools |
| `boughtModels/` | Purchased packs and their local derivatives |
| `screenshots/` | Captures from play sessions |
| [tools/](tools/) and [tests/](tests/) | Build scripts and automated checks |
| `exports/` | Standalone builds, review viewers, packages, video, audio and images |

Keep new exports in the matching subfolder of `exports/`. Run `node tools/bundle.js` for the personal build or `node tools/bundle.js --public` for a separate public build. Run `python3 design/bundle-armory.py` to refresh the offline armory in `exports/viewers/Turmalin-Armory.html`. Run `npm --prefix Turmalin test` from the full workspace to run the simulation and transport checks.

## Play

Open the standalone build in a desktop browser with WebGL enabled. Choose Tutorial for eleven hands-on steps. B repeats the current lesson and N skips ahead. Choose Quick play, a body, a class and the match size. Click Enter the shaft. If pointer capture is unavailable, drag to aim or use the arrow keys. Esc releases the mouse without an overlay. Press Esc again or click to resume. P opens the menu. Press L during a match or choose Change class in the menu. On your own deck the new class is active immediately. Health, ammunition, reload and cooldowns carry over. Elsewhere, including the killcam and DropIn, the choice takes effect at respawn. Select your current class to cancel a queued change. Online play continues while you choose. Press F8 during play or while paused to download a PNG with the HUD and no menu. Solo games pause, network games continue.

Every match starts with an empty shaft. Bot builders rotate pieces upright to establish towers beside their own base and build lower flanking roofs to defend the flag, then work toward the lowest layer still reachable from above. A possible layer clear takes priority. Snipers use crossfire from the side galleries and Echo to challenge the guards. They share jump routes between galleries and roofs, with new routes after each build. The first competitor to land on DropIn takes the overhead view and controls the first falling stone. Both bot teams send runners at kickoff and contest the flag when it moves. The first team to the score limit wins. The limit is seven times the player count with a minimum of 100. The higher score wins at ten minutes. Blocking the next central spawn loses the match immediately, regardless of score. Killing an opponent scores one. Crushing an enemy with a falling stone and killing an enemy with a thrown spear each score one. The Watcher’s spears and ordinary lava deaths count as environmental deaths. A fatal fall or lava entry within 1.6 seconds of a tether pull credits the Trapper. Tide is blue, Ember is orange. Bodies share hitboxes. The Galerta is a floating, tentacled alien.

| Input | Action |
| --- | --- |
| Mouse, primary and secondary buttons | Look, fire and aim. With a Warrior launcher equipped, right-click uses its secondary attack. |
| WASD, Shift, C | Move, sprint, crouch or slide |
| L | Change class |
| G as Trapper | Aim at a landed center hatch within 6.5 m to seal or reopen it |
| Tap Space | Ordinary jump |
| Hold Space, aim and release | Huntjump up to 23.6 m after 1.5 seconds |
| Hold Shift during a glancing Huntjump | Run along the wall. Tap Space to kick away or release Shift to drop. |
| Space just before landing | Brake with a small hop, even with no charge |
| 1, 2, 3 | Class gun, Fang, Spiral |
| 4 as Trapper | Equip the harpoon, fire to hook and hold to reel |
| 5 as Trapper | Place one sentry on solid ground for 45 rounds |
| 4, 5 as Warrior | Rocket launcher, grenade launcher |
| V | Switch between the Fang and your last gun |
| R, F, T | Reload, class ability, plant mine |
| Tab | Scoreboard |
| In the overhead view | WASD moves the placement, Q and E turn, R and Z tip on two axes, Space commits Fast Fall, left click throws a spear, X returns |

Tap Space for an ordinary jump without spending energy. Hold it past the first 0.17 seconds to bring up the Huntjump bar at the bottom center of the screen. Aim and release to launch. With full energy, one second from the initial press gives about 14.8 m. A 1.5-second hold reaches the maximum of 23.6 m. The powered portion follows your aim and eases off in the last fifth. Level launches skim slightly above the ground. Aim near a window or open roof hatch for assistance. Movement collision contracts to a 16 cm radius and 88 cm height until landing. Enemy fire still uses the normal hitbox. The charge builds to a single latch sound at full power. You hear a quiet turbine while holding the charge. The turbine surges on launch, mixed with a jaguar growl during powered flight. It spins down as thrust ends or you land. The local audio preview is `exports/audio/Turmalin-Huntjump-Jaguar.wav`. The exhaust trail shows your team color. Elevation changes, steering and obstacles affect the landing point.

The line under health shows the available energy. A shorter leap uses proportionally less. A full refill takes eight seconds or one kill. Use WASD to steer in the air. A charged Huntjump protects your next landing. Ordinary drops of one storey are safe. On a longer drop, tap Space in the last fraction of a second above a solid surface for a small free braking hop. This works once per fall, even with an empty meter. Lava and crushing still kill.

**Wall running** is taught in tutorial step 7. The local demonstration is `exports/video/Turmalin-Wall-Run.mp4`. Hold Shift as your Huntjump skims a solid gallery wall or the inside or outside of a settled cube. Carry your speed across adjoining panels while aiming and firing. A full jump gives up to 1.6 seconds of running. Watch the timer above your health. Tap Space to kick away with your forward momentum, even if your jet is empty. Release Shift or crouch to drop. You keep fall protection until landing. An opening at your feet, a head-on corner, loss of speed or a heavy blast breaks contact. Catching another wall requires a new Huntjump. Moving stones retain their sliding and crushing collisions.

With the Fang equipped, tap primary fire for a 105-damage stab. Hold for 0.4 seconds until the lower meter fills and release for one 360° swing. A swing deals 72 damage once per enemy, including enemies behind you. Look around freely while charging. The camera stays under your control throughout the turn. Watch the forward pull near ledges. Walls block blade contact and active blades can clash.

**Heavy rocket assembly** is shown in the local preview `exports/video/Turmalin-Rocket-Assembly.mp4`. The upper shrouds open and the normal rocket slides forward. Three ceramic sleeves and the rear motor lock onto it in the first four seconds. The collar then travels along the stack as the joints charge. When the 3.88 m missile clears the tube, its tail fins unfold. You can intercept it by hitting the head, body or tail.

As a Warrior, equip the rocket launcher with 4. Hold the right mouse button for 10 seconds to fire a single heavy rocket. A full magazine of 30 rounds is required. Release early to cancel for free. A direct, damaging enemy shot during charging ignites the round at your position. The first second carries a normal payload. Peak damage then grows linearly from 185 to 360, and the radius grows from 7.2 m to 12 m. Solid cover blocks both damage and knockback. The pressure wave can hurl survivors off their feet or off a lift.

Watch for the pulsing red flare on the rocket’s nose. It flies at 13 m/s for up to nine seconds. Shoot it down before it gets close. The blast happens at the point of interception and counts for the defender. The defender can still get caught in the blast. Bots can react to visible incoming heavy rockets.

With the grenade launcher on 5, right-click to lob a sticky charge for 15 rounds. The charge arms 0.75 seconds after hitting a solid surface. It rides lifts and rotating stones, detects visible enemies within 2.6 m and deals splash damage within 5 m. Base shields absorb charges. A disappearing support, the shooter's death or disconnection disarms the charge. Left-click retains the normal launcher shot.

The Warrior carries a Vesper rifle and can harden its armor. Use 4 for a rocket travelling at 16 m/s for up to seven seconds, or 5 for a bouncing grenade with a 2.35-second fuse. Each uses six or four rounds respectively. A direct hit or a bullet interception detonates either. Blast radii are 7.2 m and 6 m. Cover blocks damage, and an interceptor owns the resulting blast. Stay clear of your own splash damage. The Trapper has a precise Thorn lance, scans nearby enemies and spends 50 instead of 60 rounds per mine. The Medic’s Bloom fires rapidly and Mend restores 50 health within 11 m. The classes share an 18-second ability cooldown duration. Ride a team base to resupply. Green drops heal, blue shields and yellow boosts speed. Supplies can be buried in a newly placed room.

The Sniper’s Railgun is on 1. Hold primary fire continuously for 5 seconds. At full charge it automatically spends one round and fires exactly along your aim. Release early to cancel for free. While you charge, particles stream into the muzzle from two cubes away (16 m). Other players can see and hear the buildup. Use right click for magnification. Press F for Echo to reveal enemies within 80 m for two seconds. Staying mobile is important because the spear can interrupt the shot.

The beam pierces chamber walls, floors and multiple enemies. Both base fields stop it. It deals 150 body damage or 225 head damage before armor. Teammates and players with active shields take no damage. A narrow white core flashes along the shot. Green filaments drift apart, curl upward and fade over 3.15 seconds. The afterglow is harmless.

Every class also carries Spiral. Tracers overlap as it spins up, and solid impacts scatter sparks. Hold primary fire to spin up the six rails. Over 1.5 seconds the target rate grows exponentially from 240 to 900 RPM. Shots land on simulation ticks. Body hits scale with that rate from 10 to 22 before armor. Aim down the sights to tighten the spread. The purple meter shows your current rate and damage. Release fire, switch weapons or reload to reset. Both guns share a magazine and reserve.

Each shot kicks the player back along the barrel. Bullets push opponents along their path, even on a rotating floor or in midair. Crouch or aim down sights while grounded to reduce recoil. Crouching also reduces knockback. Carapace absorbs 40 percent of incoming force and a shield stops it completely. The Railgun delivers the largest impulse. Spiral force increases with its rate of fire, and sustained fire can push opponents over the rim.

Falling stones push air through their vents. The low rumble and metallic scrape follow the moving formation, growing as it accelerates and passes nearby. A bass impact and three returning echoes mark contact. The controller hears the drop in the center of the stereo field. The Sound effects setting controls both phases.

Gunfire layers a shot with a bolt and return stroke. A nearby bullet pans to the side where its trajectory passes you. Surface hits can trigger a ricochet. The recordings from Freesound are bundled for offline use. See Turmalin/dist/Sound.txt for source links, licenses and editing credits.

The thin rim sits 40 cm above the lava with 1.92 m of standing clearance. Four orange local lifts stop on every level. Four cyan express lifts stop every fourth level. All eight cycle from the lava rim to the top and back independently of the bases. The glass walls separate the arena from two moving fossil displays. Stay mobile under open sky. The first spear misses each competitor deliberately. Later strikes can kill.

Step through the arch and turn left from Tide or right from Ember. Follow the west gallery, passing behind the service lift. Sprint and jump from the lip onto the drifting orange DropIn flag to take control for up to 25 seconds. Only an opponent can take DropIn from the controller. Teammates can stand on the flag and fight without interrupting the turn. Stack 8 × 8 × 8 m rooms up to 32 levels high on a 10 × 10 field. The field spans 80 × 80 × 256 m. The lowest room floor has 2.8 m of open space beneath it above the lava. Low shields and tall backstops alternate with open jump lanes around the galleries. After the first landing the platform cell becomes buildable. DropIn moves to the highest settled roof and both base elevators travel one storey below it. The decks start at 0 m and stay there until the second storey is built. A flag at 256 m brings both bases to 248 m. Huntjump through the ceiling hatch to reach a roof from the lower gallery. The short team banners on the shaft face ride with the two doors. The long banners mark the Tide and Ember walls. Use the BASE bearing to get home through a tower. Beneath each base is a cushioned rescue deck with a central return lift that rises when boarded. Clearing layers can bring the bases back down. Start at the edge for direct access from the galleries or place a stepping stone over open lava. Use the arrow keys to orbit and tilt the perspective camera. Scroll to zoom toward the active stone. The target grid and dashed guides show the destination. The moving formation is already solid. All six center apertures start open, so steer sideways after entering from above. Ride inside or jump onto the rim. A descending floor can crush you against a fixed surface.

Each enemy your descending stone crushes earns you one spear. Your supply stays with you through death or loss of control until you spend it or the match ends. While controlling DropIn, aim at a spot in the shaft and left click once per throw. The spear falls straight down toward that spot. Lead moving targets. Roofs, moving panels and sealed hatches can block the strike. Spear kills score for your team and do not earn further spears.

Space releases the current stone into Fast Fall. Aim the next stone immediately, even while the last one clears the spawn volume. Up to three drops can be committed together. With three slots occupied, the fourth stays in preparation until a slot opens. Press Space again to commit it. The landing guide predicts pending layer clears and the HUD shows all three slots. Committed stones retain their original owner after a takeover.

A quarter-turn takes 2.4 seconds on any axis. The shell, hatches, weapon rays and collision surfaces turn in the same frame. Passengers ride the floor until they jump, step off it or it becomes too steep. A capsule glides along the interior and exterior walls. Press diagonally into a wall to keep moving along it.

The chamber floor is 0.375 m above the bottom face. Gallery doors automatically open where a settled cube meets solid stone. Players step over the threshold in either direction. A lower guard stays in place at lift gaps. Shared upright walls open the upper panel and the lower panel retracts when there is a landing on both sides. A Trapper can seal the whole passage from either side. G also works on the center of the roof and floor. An occupied doorway refuses to shut. Sealing is free and reversible, with a 0.55 s cooldown. Every seventh individual cube carries a floating mechanism. It is decorative and does not obstruct athletes or shots. Its identity survives line clears.

Each new polycube starts in the center of the highest storey with its floor at 248 m and its roof at 256 m. The seven formations keep their own colors on the walls and roofs. Space commits the destination and orientation. Once aligned, the stone accelerates downward from 3.4 m/s under 9.81 m/s² gravity. The first full-height drop from rest at the spawn position takes roughly 6.8 seconds once aligned. If its timer expires on a blocked placement, it seeks the nearest legal position. X returns you to the shaft.

A stone stops as one piece when any part reaches a roof or the bottom of the grid. A beam can bridge two towers or hang from a single support. Empty cells under the beam stay empty, even when completely enclosed. Fighters can move and fire through accessible gaps. Later stones land on top. To fill a buried hole, first clear the layers covering it. The landing outline follows the underside of each column, including raised arms on tipped stones.

A layer clears only when all 100 cells at the same height are occupied. Completed ranks and files stay in place. A non-clearing stone costs its team 10 points. Scores can be negative. A clearing placement pays 20 points per dissolved cube, or 2,000 for a layer, and waives that placement’s cost. After the collapse, the team that played the last stone loses if the next formation overlaps a tower at its spawn. Rooms above descend one storey for each cleared layer. The Railgun pierces rooms without damaging them. Personal eliminations remain separate.

The blue OUT cell starts over open lava. On a return with no room there, hold W immediately to use your launch to reach the east gallery. Build on that cell and the flag moves onto its roof.

## Trapper equipment and pickups

Trappers use a Lance in slot 2. Hold still and release to thrust. Drag and release to sweep. The Lance can parry and cut cables. Press 4 for the harpoon. Fire a bolt at 48 m/s for four rounds, up to 32 m. Release fire to hold the line or keep firing to reel. Move or jump down a shaft to drag your catch. Both fighters can switch weapons and shoot. Cover, shields and builder control suspend the pull. A latched cable has no timer or distance limit. Right-click leaves it attached.

A tether ends when either fighter dies, when a blade strikes the cable or when a Railgun shot crosses it. Aim slightly down at the cable and swing with 2 equipped. Either fighter or another player can sever the line. A wall stops a blade. The Railgun can cut through ordinary cover and multiple lines, up to the base field. A severed cable sparks at the point of contact. Release the reel button before firing a fresh bolt.

Press 5 to deploy a sentry away from lifts, bases and flags. One sentry per Trapper costs 45 rounds. It has 72 health, a 22 m range and a 42-second lifetime. A new target gets a short acquisition delay. Use gunfire, explosives or a melee strike to destroy a sentry.

A green seed restores health. A blue Aegis grants six seconds of shielding. The gold wings grant twelve seconds of haste. A falling Skyspear whistles during flight and clangs on contact. When the tip lodges in a surface, the shaft quivers and a short metallic twang follows the clang for listeners within 12 m. Direct hits on players skip the twang. The first idle punishment is still a near miss.

The base lifts have doors triggered by allies. A field in the threshold blocks incoming and outgoing fire, including rail shots. Enemy ammo goes into the killer's reserve up to the 90-round carrying limit.

## Replay and match results

During the 3.2-second respawn wait the local client replays up to 3.1 seconds of your own view. It holds a short, silent ring of frames in memory. The final 1.15 seconds reconstruct the recorded fatal trajectory and zoom in on contact. Environmental deaths focus on the impact. On lava deaths the camera follows the floating body. Each joint follows the molten surface as the body rolls, chars, smokes and sinks. The body drifts for about six seconds and disappears by eight seconds. Bodies cannot block fire, snag players or cause damage. Articulated death physics are local visual effects. The end screen shows Combat, Arsenal and Shaft breakdowns. Match statistics belong to team slots, so a player who takes over from a bot inherits that slot’s totals.

## Host a match

Run these commands with Node.js 20 or later and npm. The host needs only the Turmalin folder and its installed dependencies.

```sh
cd Turmalin
npm install
npm start
```

Open http://localhost:8080 on the host. On other machines use the host's LAN address and the same port. Choose Multiplayer, enter the same 3–8 character room code, and join. First arrival sets capacity from 10 to 50. Bots fill vacant slots. When a match ends, leave to free the room or use a new code. The optional PORT environment variable changes the listen port.

The included host is for trusted sessions. It serves both the game and /match. For remote hosting, put both behind HTTPS with WebSocket upgrades enabled and access control. GAME_ORIGIN can allow a separate frontend origin. Room codes identify sessions and provide no authentication. No matchmaking or hosted server is included.

Use the same build for the host and all clients. The host validates inputs, advances at 60 ticks per second and sends quantized player states and events at 20 Hz. Clients predict movement, replay unacknowledged input, and interpolate remote actors. A short position history supports hit checks. The simulated 50-client tests cover tick execution, packets and WebSocket framing in memory. They do not measure WAN latency, packet loss, browser frame rates or real host capacity.

## The shaft choir

Black rose petals drift down at kickoff. Rising embers can ignite a petal's edge until rooms divide the two streams. A settled roof catches petals from above and the lowest floor stops sparks from below. Taking DropIn hides the particles for a clear view of the board.

The camera follows the local result. Victors climb in a spiral from the lava to the highest settled roof. Defeated players make the slower descent, even when a top out decided the match against a higher score. After a complete clear, the camera follows the remaining flag platform. Turn off Camera motion for a shorter arc. Esc or Show results skips to the report. Draws go straight to the report.

[The Mouth of Stone](design/audio/choir/README.md) contains the four hymns, translations and audio import instructions. The orchestral menu loop, *While I Still Answer Alone*, resumes when you return to the title screen. If the browser blocks autoplay, use any menu control to enable it. The match entrance song starts at match time zero. It stays silent inside both bases and fades in as you cross the five-metre gallery into the shaft. A late join hears the current passage. The choir recedes under Herald calls. Each ending follows its recording's duration. Like the Herald, the songs play from a local 16 kHz mono PCM bank. Sound effects mutes all audio, and Menu & shaft music controls just the songs. Tutorial and benchmark runs omit the music.

## Arena commentator

[The Herald](design/audio/herald/README.md) announces changes of team at DropIn, Fast Fall and the collapse of one or more layers. Each event has a distinctive sequence of machine tones and alien syllables. Switch it off independently in Settings under Arena commentator. The tutorial keeps the channel clear for the Cradle.

## Elevator pods

Stay on the starting deck for ten seconds in Quick play to hear a fighter wake overhead. The body you pick determines the first voice. Machinery and breathing follow each moving base. Nearby respawns can trigger another voice, with time between lines. Tutorial mode keeps only the machinery. See the [pod studies and audio notes](design/pods/README.md) for all eight takes.

## Cthulhu’s Final Party

Look through the glass at the level of the base elevators. The public build features a skeletal spider. In the personal build, Atlach occupies the middle couch of the east gallery, opposite the tentacled host. The hand holds a wine cup above a platter of dried fruit. The other couches hold a beaked diner, a horned king, a many-armed drinker and a sea creature. Each rides with the viewing gallery. The personal build screenshot is `screenshots/Turmalin-0.5.10-Atlach.jpg`.

## Carved galleries and lava

The local effects preview is `exports/video/Turmalin-Standards-and-Fire.mp4`. The fixed wall banners and shorter moving banners show the two teams. Braziers and rocket exhaust use a noise field for the flame volume. Glowing fragments streak along their flight paths. The final shot follows a lava death.

Twenty solid stone buttresses shield the galleries. Follow the rear lane around them and use the gaps at the front for jumps. They block regular fire and preserve the Railgun’s ability to penetrate stone. The dark crust drifts over the lava and is still lethal.

The shared simulation defines the pillar positions for movement, hits, paths and rendering. The network asset version was advanced for the changed collision layout. Use the same build on clients and server.

Distance controls mesh and shader detail even when adaptive detail is off. At a 78° field of view and full scale the lava grid drops from 25,088 to 1,800 triangles above 40 m and to two above 100 m. Fine cracks, small currents and stone normals fade sooner. The controller view uses the flat mesh and the overview shader. The main channels still move. Magnification increases the detail range. The stone piers and ornaments share coarse meshes at distance, with different switch distances on approach and retreat to avoid flicker. Hits and collision are independent of graphics detail.

The game ships with the packed flow field and both stone textures. To rebuild those assets after changing the artwork, run `node design/bake-caldera.cjs` with `@napi-rs/canvas` installed. Then rebuild the standalone game as usual. The flow field is sampled as linear data. The stone texture uses sRGB with tangent-space normals.

Open design/visual-review/lava/index.html to compare the painting with the Chrome capture, watch a five-second clip, or switch between builds from the same camera. The earlier art review remains available. Run `python3 design/bundle-lava.py` to update the offline viewer.

## Graphics and performance

In first person, visible cubes on the floor at your feet and one level below keep their full geometry, moving hatches and machinery across the entire shaft. On other floors, nearby rooms keep their detail and distant rooms use lighter shells. The overhead view still uses the simplified board.

Choose 100% render scale in Settings for the sharpest image. Adaptive detail trims scenery detail and extra pixels on high-DPI screens. It preserves the selected scale on a standard display. You can still select 80% or 60% manually. PBR shading and normal maps are separate switches.

Fighter detail follows your field of view. Aiming down sights brings back full armor at longer ranges. Distant players retain their body shape, team colors, limb animation and weapon direction. An outlined chevron marks a visible enemy. Teammates have diamonds. The usual scanning abilities can reveal targets through cover.

Open Settings from the main menu and choose Benchmark to run 49 simulated opponents plus the camera player with 3,144 of 3,200 cells filled. After warm-up, the 15-second sweep reports average, 99th percentile, slowest frame, frames at or below 30 FPS and actual render size. It tests local gameplay and rendering. Network transport has its own test. Performance varies with hardware and scene.

Open design/lineup/index.html for the armory. See design/lineup/README.md for the static Max spline studies and animated GLB models. Open design/lineup/cube/index.html to compare the original violet concept and white reference with staged game renders. Use Before / after to compare the previous and current textures at the same gallery exit. The weapon and HUD were hidden for the chamber comparisons.

The personal standalone build and direct localhost sessions load the optional boughtModels/work/local-art.js for the purchased spear and Atlach. The game uses 17,943, 4,793 or 1,199 triangles for Atlach according to distance and quality. The optional Blender script tools/bake-patina.py writes local-art-next.js with per-vertex occlusion for review. The source archive, public build and LAN clients use the procedural Lance and a skeletal spider. Set TURMALIN_PUBLIC=1 when hosting behind a proxy or serving shared clients to disable optional art on all requests. Run `node tools/bundle.js --public` to build without purchased art. Keep the Max authoring tools and purchased files outside the directory served by the host.

## Armor and weapons

The three fighter bodies, ten weapons, sentry, Skyspear and airborne bonuses use the fitted surface maps in Turmalin/dist/relic*.jpg. The color map, normal map and packed roughness and metalness map share a 2048 × 2048 layout. The green channel of the packed map controls roughness and the blue channel controls metalness. The three body studies in design/lineup/models have these maps embedded. The private Lance retains its purchased artwork.

Run `node design/bake-finishes.cjs` with `@napi-rs/canvas` installed to rebuild the maps from design/finishes/metals.png. Run `node design/export-models.cjs` to update the three GLBs. Run `node tools/bundle.js` to rebuild the standalone game.

## Weapon effects

Open design/visual-review/arsenal/index.html for the archived 0.5.7 and 0.5.6 comparison of thirteen weapons and traps. The new materials, full Fang turn and thinner Railgun wake appear in the 0.5.8 armory. Each pairs a painting with staged game clips and stereo sound. Switch between 0.5.7 and 0.5.6 above the clip. Study 12 includes a separate demonstration of all four ways the tether breaks. The Railgun penetration test is the opening view. Use the arrow keys to browse. Choose Still to restore the contact frame. The parry plate proposes a bullet ricochet. In this build, parrying works between blades.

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
