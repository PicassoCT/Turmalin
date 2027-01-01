# Turmalin field manual

[Back to Turmalin](../README.md) · [Controls](#controls) · [Huntjump](#huntjump) · [DropIn](#dropin) · [Scoring](#scoring) · [Combat](#combat) · [The inverted city](#the-inverted-city)

## Your first match

Open the standalone build in a desktop browser with WebGL enabled. Choose Tutorial for eleven hands-on steps. **B** repeats the current lesson and **N** skips ahead. Choose Quick play, a body, a class and the match size. Click Enter the shaft.

If pointer capture is unavailable, drag to aim or use the arrow keys. Esc releases the mouse without an overlay. Press Esc again or click to resume. P opens the menu.

Press **L** during a match or choose Change class in the menu. On your own deck the new class is active immediately. Health, ammunition, reload and cooldowns carry over. Elsewhere, including the killcam and DropIn, the choice takes effect at respawn. Select your current class to cancel a queued change. Online play continues while you choose.

Press **F8** during play or while paused to download a PNG with the HUD and no menu. Solo games pause, network games continue.

## Controls

| Input | Action |
| --- | --- |
| Mouse, primary and secondary buttons | Look, fire and aim. With a Warrior launcher equipped, right-click uses its secondary attack. |
| WASD, Shift, C | Move, sprint, crouch or slide |
| E | Take DropIn while standing beside its flag |
| L | Change class |
| G as Trapper | Aim at a settled hatch within 6.5 m. Tap to seal. Hold for 1.5 seconds with solid footing to unseal. |
| Tap Space | Ordinary jump |
| Hold Space, aim and release | Huntjump up to 23.6 m after 1.5 seconds |
| Hold Shift during a glancing Huntjump | Run along the wall. Tap Space to kick away or release Shift to drop. |
| Space just before landing | Brake with a small hop, even with no charge |
| 1, 2, 3 | Class gun, close combat, Spiral |
| 4 as Trapper | Equip the harpoon, fire to hook and hold to reel |
| 5 as Trapper | Place one sentry on solid ground for 45 rounds |
| 6 as Trapper | Hold in a settled floating-core chamber, then release to arm a Crucible |
| 2 as Medic | Hold right-click toward incoming fire to catch it. Left-click to return it. |
| 6 as Medic | Raise, plant or recall the blue Aegis. Look up while carrying it to cover your head |
| 7 as Medic | Plant a red mirror facing the direction you look |
| 4, 5 as Warrior | Rocket launcher, grenade launcher |
| V | Switch between your close combat weapon and your last gun |
| R, F, T | Reload, class ability, plant mine |
| Tab, P, Esc, F8 | Scoreboard, menu, release or recapture mouse, save a PNG |
| In the overhead view | WASD moves the placement, Q and E turn, R and Z tip on two axes, Space commits Fast Fall, left click throws a spear, X returns |

## Huntjump

Tap Space for an ordinary jump without spending energy. Hold it past the first 0.17 seconds to bring up the Huntjump bar at the bottom center of the screen. Aim and release to launch. With full energy, one second from the initial press gives about 14.8 m. A 1.5-second hold reaches the maximum of 23.6 m. The powered portion follows your aim and eases off in the last fifth. Level launches skim slightly above the ground. Aim near a window or open roof hatch for assistance. Movement collision contracts to a 16 cm radius and 88 cm height until landing. Enemy fire still uses the normal hitbox.

The charge builds to a single latch sound at full power. You hear a quiet turbine while holding the charge. The turbine surges on launch, mixed with a jaguar growl during powered flight. It spins down as thrust ends or you land. The local audio preview is `exports/audio/Turmalin-Huntjump-Jaguar.wav`. The exhaust trail shows your team color. Elevation changes, steering and obstacles affect the landing point.

The line under health shows the available energy. A shorter leap uses proportionally less. A full refill takes eight seconds or one kill. Use WASD to steer in the air. A charged Huntjump protects your next landing. Ordinary drops of one storey are safe. On a longer drop, tap Space in the last fraction of a second above a solid surface for a small free braking hop. This works once per fall, even with an empty meter. Lava and crushing still kill.

**Wall running** is taught in tutorial step 7. The local demonstration is `exports/video/Turmalin-Wall-Run.mp4`. Hold Shift as your Huntjump skims a solid gallery wall or the inside or outside of a settled cube. Carry your speed across adjoining panels while aiming and firing.

A full jump gives up to 1.6 seconds of running. Watch the timer above your health. Tap Space to kick away with your forward momentum, even if your jet is empty. Release Shift or crouch to drop. You keep fall protection until landing. An opening at your feet, a head-on corner, loss of speed or a heavy blast breaks contact. Catching another wall requires a new Huntjump. Moving stones retain their sliding and crushing collisions.

## DropIn

Step through the arch and turn left from Tide or right from Ember. Follow the west gallery, passing behind the service lift. Sprint and jump from the lip onto the drifting orange DropIn flag to take control for up to 25 seconds. You can also press E within reach of the flag. Only an opponent can take DropIn from the controller. Teammates can stand on the flag and fight without interrupting the turn.

Stack 8 × 8 × 8 m rooms up to 32 levels high on a 10 × 10 field. The field spans 80 × 80 × 256 m. The lowest room floor has 2.8 m of open space beneath it above the lava. Low shields and tall backstops alternate with open jump lanes around the galleries.

After the first landing the platform cell becomes buildable. DropIn moves to the highest settled roof and both base elevators travel one storey below it. The decks start at 0 m and stay there until the second storey is built. A flag at 256 m brings both bases to 248 m. Huntjump through the ceiling hatch to reach a roof from the lower gallery.

The short team banners on the shaft face ride with the two doors. The long banners mark the Tide and Ember walls. Use the BASE bearing to get home through a tower. Beneath each base is a cushioned rescue deck with a central return lift that rises when boarded. Clearing layers can bring the bases back down.

Start at the edge for direct access from the galleries or place a stepping stone over open lava. Use the arrow keys to orbit and tilt the perspective camera. Scroll to zoom toward the active stone. The target grid and dashed guides show the destination. The moving formation is already solid. All six center apertures start open, so steer sideways after entering from above. Ride inside or jump onto the rim. A descending floor can crush you against a fixed surface.

DropOut is the blue flag inside the lowest settled room. You land on a solid corner of its floor, clear of the hatch. If more rooms land above it, the exit stays put. When a layer clears, look for the blue OUT marker again. While the shaft is empty, DropOut hangs over the lava. Hold W on return to reach the east gallery.

### Steering a stone

Each new polycube starts in the center of the highest storey with its floor at 248 m and its roof at 256 m. The seven formations keep their own colors on the walls and roofs. Space commits the destination and orientation. Once aligned, the stone accelerates downward from 3.4 m/s under 9.81 m/s² gravity. The first full-height drop from rest at the spawn position takes roughly 6.8 seconds once aligned. If its timer expires on a blocked placement, it seeks the nearest legal position. X returns you to the shaft.

A quarter-turn takes 2.4 seconds on any axis. The shell, hatches, weapon rays and collision surfaces turn in the same frame. Passengers ride the floor until they jump, step off it or it becomes too steep. A capsule glides along the interior and exterior walls. Press diagonally into a wall to keep moving along it.

Space releases the current stone into Fast Fall. Aim the next stone immediately, even while the last one clears the spawn volume. Up to three drops can be committed together. With three slots occupied, the fourth stays in preparation until a slot opens. Press Space again to commit it. The landing guide predicts pending layer clears and the HUD shows all three slots. Committed stones retain their original owner after a takeover.

Each enemy your descending stone crushes earns you one spear. Your supply stays with you through death or loss of control until you spend it or the match ends. While controlling DropIn, aim at a spot in the shaft and left click once per throw. The spear falls straight down toward that spot. Lead moving targets. Roofs, moving panels and sealed hatches can block the strike. Spear kills score for your team and do not earn further spears.

### Bridges, holes and hatches

A stone stops as one piece when any part reaches a roof or the bottom of the grid. A beam can bridge two towers or hang from a single support. Empty cells under the beam stay empty, even when completely enclosed. Fighters can move and fire through accessible gaps. Later stones land on top. To fill a buried hole, first clear the layers covering it. The landing outline follows the underside of each column, including raised arms on tipped stones.

The chamber floor is 0.375 m above the bottom face. Gallery doors automatically open where a settled cube meets solid stone. Players step over the threshold in either direction. A lower guard stays in place at lift gaps. Shared upright walls open the upper panel and the lower panel retracts when there is a landing on both sides. A Trapper can seal the whole passage from either side. G also works on the center of the roof and floor. An occupied doorway refuses to shut. Sealing is instant and costs no ammo.

To unseal, stand on a surface and hold **G** for 1.5 seconds while aiming at the same hatch. The orange bar shows your progress. If you release the key, look away, move out of reach or lose your footing, you must start again. You can reopen a hatch from either side.

Every seventh individual cube carries a floating mechanism. It is decorative and does not obstruct athletes or shots. Its identity survives line clears.

## Scoring

A layer clears only when all 100 cells at the same height are occupied. Completed ranks and files stay in place. A non-clearing stone costs its team 10 points. Scores can be negative. A clearing placement pays 20 points per dissolved cube, or 2,000 for a layer, and waives that placement’s cost.

After the collapse, the team that played the last stone loses if the next formation overlaps a tower at its spawn. Rooms above descend one storey for each cleared layer. The Railgun pierces rooms without damaging them. Personal eliminations remain separate.

Every match starts with an empty shaft. Bot builders rotate pieces upright to establish towers beside their own base and build lower flanking roofs to defend the flag, then work toward the lowest layer still reachable from above. A possible layer clear takes priority. Snipers use crossfire from the side galleries and Echo to challenge the guards. They share jump routes between galleries and roofs, with new routes after each build.

The first competitor to land on DropIn takes the overhead view and controls the first falling stone. Both bot teams send runners at kickoff and contest the flag when it moves.

The first team to the score limit wins. The limit is seven times the player count with a minimum of 100. The higher score wins at ten minutes. Blocking the next central spawn loses the match immediately, regardless of score.

Killing an opponent scores one. Crushing an enemy with a falling stone and killing an enemy with a thrown spear each score one. The Watcher’s spears and ordinary lava deaths count as environmental deaths. A fatal fall or lava entry within 1.6 seconds of a tether pull credits the Trapper.

Tide is blue, Ember is orange. Bodies share hitboxes. The Galerta is a floating, tentacled alien.

## Combat

### Ammunition and recoil

The base lifts have doors triggered by allies. A field in the threshold blocks incoming and outgoing fire, including rail shots. Enemy ammo goes into the killer's reserve up to the 90-round carrying limit.

Each shot kicks the player back along the barrel. Bullets push opponents along their path, even on a rotating floor or in midair. Crouch or aim down sights while grounded to reduce recoil. Crouching also reduces knockback. Carapace absorbs 40 percent of incoming force and a shield stops it completely. The Railgun delivers the largest impulse. Spiral force increases with its rate of fire, and sustained fire can push opponents over the rim.

Every class also carries Spiral. Tracers overlap as it spins up, and solid impacts scatter sparks. Hold primary fire to spin up the six rails. Over 1.5 seconds the target rate grows exponentially from 240 to 900 RPM. Shots land on simulation ticks. Body hits scale with that rate from 10 to 22 before armor. Aim down the sights to tighten the spread. The purple meter shows your current rate and damage. Release fire, switch weapons or reload to reset. Both guns share a magazine and reserve.

### Blades

![An android raises the Fang for a duel on a narrow roof](images/duel.jpg)

**Fang.** Tap left-click for a 105-damage thrust. The blade pulls you one cube (8 m) in the direction you aim at release. A wall or a parry can stop you short. The thrust uses no Huntjump energy and offers no fall protection. Watch your footing near ledges. Hold for 0.4 seconds to haul the blade over your shoulder. Your footwork slows as you load the swing. Release for a single 360° cut. You can look around freely.

**Watch your teammates.** A charged sweep deals 110 damage once to each fighter in its path, including allies. A lethal sweep splits the ragdoll along the blade’s path. Friendly kills award no points, ammo, energy or kill credit. Armor reduces damage and shields still protect their wearers. The stab and Trapper’s Lance spare allies.

**Block.** Hold right-click with the Fang. Face within 55° of the incoming shot or attacker. Normal bullets, including Spiral and sentry fire, glance off harmlessly. A successful melee block stops the entire attack, protecting everyone farther along the swing. Drawing or striking opens the guard. Railgun beams, explosives and attacks outside the guard angle still get through. Active blades can clash.

### The arena judges

A long close-range duel can put the fallen fighter’s fate to a six-second vote. The fight continues. Everyone at a keyboard can vote, including the duelists and the DropIn controller. Bots abstain.

| Move the view | Rim | Outcome |
| --- | --- | --- |
| Shake left and right | Green | Life. The fighter returns when the vote closes. |
| Nod up and down | Red | Death. The fighter spends the next 60 seconds watching allies. |

Use the mouse or arrow keys. You need to reverse direction. A single turn or gun kick won’t count. A stronger gesture on the other axis can change your choice. The rim shows your own choice until the result appears. Only votes cast count. Ties and silence grant life.

The winner earns **two extra team points and six seconds of Haste** immediately. The original kill counts once, whatever the crowd decides. The Combat report records duels won.

Look toward the middle of the shaft at DropIn height to see both fighters projected above the stonework. On **Life**, the kneeling fighter falls over and respawns normally. On **Death**, the arena teleports them in front of the victor for an automatic Fang strike. The victor can move, aim and shoot throughout, with protection from the recall until three seconds after the blow.

If you lose, your replay cuts to a view of your fighter kneeling and bowing toward the victor. The screen names your opponent, shows how long you fought and explains the vote. You can vote on your own fate. If you have to watch, click to cycle through living teammates. **L** still lets you choose your next class.

Only a sustained exchange between opponents within eight metres qualifies. At least one duelist must be human. The arena waits at least three minutes between votes. It asks for longer exchanges during frequent fights and relaxes that requirement during quiet periods.

### Classes

The Warrior carries a Vesper rifle and can harden its armor. Use 4 for a rocket travelling at 16 m/s for up to seven seconds, or 5 for a bouncing grenade with a 2.35-second fuse. Each uses six or four rounds respectively. A direct hit or a bullet interception detonates either. Blast radii are 7.2 m and 6 m. Cover blocks damage, and an interceptor owns the resulting blast. Stay clear of your own splash damage.

The Trapper has a precise Thorn lance, scans nearby enemies and spends 50 instead of 60 rounds per mine. The Medic’s Bloom fires rapidly and Mend restores 50 health within 11 m. The classes share an 18-second ability cooldown duration. Ride a team base to resupply. Green drops heal, blue shields and yellow boosts speed. Supplies can be buried in a newly placed room.

### Warrior launchers

As a Warrior, equip the rocket launcher with 4. Hold the right mouse button to charge a heavy rocket. Release at any point to fire it with the charge you have built up. At 10 seconds it fires automatically. Each shot uses a full magazine of 30 rounds. A direct, damaging enemy shot during charging ignites the round at your position. The first second carries a normal payload. Peak damage then grows linearly from 185 to 360, and the radius grows from 7.2 m to 12 m. Solid cover blocks both damage and knockback. The pressure wave can hurl survivors off their feet or off a lift.

Watch for the pulsing red flare on the rocket’s nose. It flies at 13 m/s for up to nine seconds. Shoot it down before it gets close. The blast happens at the point of interception and counts for the defender. The defender can still get caught in the blast. Bots can react to visible incoming heavy rockets.

With the grenade launcher on 5, right-click to lob a sticky charge for 15 rounds. The charge arms 0.75 seconds after hitting a solid surface. It rides lifts and rotating stones, detects visible enemies within 2.6 m and deals splash damage within 5 m. Base shields absorb charges. A disappearing support, the shooter's death or disconnection disarms the charge. Left-click retains the normal launcher shot.

**Heavy rocket assembly** is shown in the local preview `exports/video/Turmalin-Rocket-Assembly.mp4`. The upper shrouds open and the normal rocket slides forward. Three ceramic sleeves and the rear motor lock onto it in the first four seconds. The collar then travels along the stack as the joints charge. When the 3.88 m missile clears the tube, its tail fins unfold. You can intercept it by hitting the head, body or tail.

### Sniper Railgun

![Charging a Railgun while aiming across a rooftop under fire](images/roof.jpg)

The Sniper’s Railgun is on 1. Hold primary fire continuously for 5 seconds. At full charge it automatically spends one round and fires exactly along your aim. Release early to cancel for free. While you charge, particles stream into the muzzle from two cubes away (16 m). Other players can see and hear the buildup. Use right click for magnification. Press F for Echo to reveal enemies within 80 m for two seconds. Staying mobile is important because the spear can interrupt the shot.

The beam pierces chamber walls, floors and multiple enemies. Both base fields stop it. It deals 150 body damage or 225 head damage before armor. Teammates and players with active shields take no damage. A narrow white core flashes along the shot. Green filaments drift apart, curl upward and fade over 3.15 seconds. Falling black glass marks where the beam punched through a gallery or struck the outer wall. The shards and afterglow are harmless.

### Trapper equipment

Trappers use a Lance in slot 2. Hold still and release to thrust. Drag and release to sweep. The Lance can parry and cut cables. Press 4 for the harpoon. Fire a bolt at 48 m/s for four rounds, up to 32 m. Release fire to hold the line or keep firing to reel. Move or jump down a shaft to drag your catch. Both fighters can switch weapons and shoot. Cover, shields and builder control suspend the pull. A latched cable has no timer or distance limit. Right-click leaves it attached.

A tether ends when either fighter dies, when a blade strikes the cable or when a Railgun shot crosses it. Aim slightly down at the cable and swing with 2 equipped. Either fighter or another player can sever the line. A wall stops a blade. The Railgun can cut through ordinary cover and multiple lines, up to the base field. A severed cable sparks at the point of contact. Release the reel button before firing a fresh bolt.

Press 5 to deploy a sentry away from lifts, bases and flags. One sentry per Trapper costs 45 rounds. It has 72 health, a 22 m range and a 42-second lifetime. A new target gets a short acquisition delay. Use gunfire, explosives or a melee strike to destroy a sentry.

**Crucible.** Look for the suspended machine inside every seventh room. Inside a settled room with a machine, hold 6 for up to two seconds and release. A bomb costs 60 rounds. You can have one live at a time. Listen for six seconds of accelerating pulses. Leave the line of fire before the last one.

Each open hatch fires a straight ray **one cube wide**. Step one room sideways to escape it. A longer charge increases damage, which falls with distance. Fire passes through ordinary walls and hurts enemies and the Trapper who placed the bomb. A closed hatch farther down the path stops the ray.

Use G before the last pulse to change the reach. The fuse display shows the maximum distance beyond the core room. The hatches on that room determine the result at detonation.

| Open hatches | Maximum reach per ray |
| --- | --- |
| 1 | 10 cubes |
| 2 | 5 cubes each |
| 3 to 6 | 3 cubes each |
| 0 | Contained demolition |

If **all six hatches** are shut when the fuse expires, the blast destroys the core room. Any open hatch saves the structure. Normally the rooms directly above it drop one level.

**Felling a tower.** Hold 6 for the full two seconds and trap the blast under a single column of one to six rooms. A gap or a sideways connection above the core prevents a clean break. With a clear landing, the stack tears loose and leans toward the enemy base if it can.

The current DropIn player gets **2.6 seconds** to redirect the fall. Use WASD to slide, Q/E to turn and Space to commit early. Once the tower clears the stump, R or Z switches between tipping and standing upright somewhere else. The amber cells show the landing. The red cell is forbidden even under the end of a fallen tower. Turning takes time. Stones already falling stay in motion. As soon as steering ends, you can drop new formations outside the amber cells. If DropIn changes hands at the new highest roof, the new keeper inherits any steering time left. Moving existing rooms costs nothing. A full layer still pays the Trapper’s team.

### Medic equipment

**Reflux** replaces the blade in slot 2. Face the shooter and hold right-click. Each bullet you catch lights one of eight ports. Left-click to fire the stored pellets in a spread. An empty Reflux can catch one incoming rocket or grenade instead. Its original fuse keeps running, even if you switch weapons. Throw it before it detonates in your hands. Rail beams and melee attacks go through your guard.

**Aegis** is the crystalline blue shield. Tap 6 to carry it. It follows your aim as you run. Look straight up to cover your head against shots and falling spears. That leaves your front exposed. Tap 6 on clear ground to plant it upright, then again to recall it. Your squad can fire through it. Aegis has 300 HP and takes 200 damage from a spear. If it breaks, a new shield is ready after 18 seconds.

**Mirror** is the blood-red shield. Face the angle you want and press 7 on clear ground. It reflects shots from both teams, including Railgun beams. Watch the ripples to spot impacts. A melee strike or a charged rocket shatters it. Each Medic can have one Aegis and one mirror. Planted shields block both teams. Huntjump over the top or go around the edge.

**Impact.** A carried Aegis passes the hit’s momentum to you. Crouch on solid ground to brace. A charged rocket can throw you off a ledge even if the shield takes all the damage. Behind a planted shield, leave a gap. Pressing against the panel transfers the shove to you. A mirror kicks hardest on a head-on reflection.

**Shelter from a Crucible.** Turn the broad face of either shield into the fire to stop one ray, even if the shield breaks. A carried Aegis can also tilt to intercept a vertical ray. It takes one hit scaled by charge and distance. An undamaged Aegis survives a single bomb. The mirror ripples and stays intact.

## Navigating the shaft

The thin rim sits 40 cm above the lava with 1.92 m of standing clearance. Four orange local lifts stop on every level. Four cyan express lifts stop every fourth level. All eight cycle from the lava rim to the top and back independently of the bases. The glass walls separate the arena from two moving fossil displays. Stay mobile under open sky.

A green seed restores health. A blue Aegis grants six seconds of shielding. The gold wings grant twelve seconds of haste. Draw the Fang and look at least 60° upward to knock a Skyspear aside. No block input is needed. A falling Skyspear whistles during flight and clangs on contact. When the tip lodges in a surface, the shaft quivers and a short metallic twang follows the clang for listeners within 12 m. Direct hits on players skip the twang.

Twenty solid stone buttresses shield the galleries. Follow the rear lane around them and use the gaps at the front for jumps. They block regular fire and preserve the Railgun’s ability to penetrate stone. The dark crust drifts over the lava and is still lethal.

## The Cradle

![The suspended cells above the team spawn deck](images/cradle.jpg)

Solo play begins with a brief look up at the cells if camera motion is enabled. Move or aim to take over immediately. A human, android or Galerta wakes inside one of 38 hanging cells. Its lens turns amber as the first voice plays. Turn back from the exit to see a longer capsule above the floor seal. The seal pulses in time with a resting heartbeat. Follow the team-colored veins through the protective door. The sound recedes as you leave the base.

The [listening room](../design/pods/index.html) lets you hear all eight takes and switch between four paintings. The [Max model](../models/Turmalin-Cradle01.max), [editing notes](../models/Cradle/README.md) and [sound notes](../design/pods/README.md) share the same design.

## Cthulhu’s Final Party

Look through the glass at the level of the base elevators. The public build features a skeletal spider. In the personal build, Atlach occupies the middle couch of the east gallery, opposite the tentacled host. Dried sinews bind the joints. Cobwebs stretch from the wine cups and bones to the upholstery and the window frame. The other couches hold a beaked diner, a horned king, a many-armed drinker and a sea creature. Each rides with the viewing gallery.

At the start of a match, look past the spider through the split in the east wall. One gallery up, look between the lanterns on the broken bridge to see the drowned cathedral and its waterfalls. The cavern stays behind the glass as the banquet rises.

## The inverted city

Ride a side lift to the last stop at 256 m, then Huntjump up one more gallery. Stand at the midpoint of any side, on the inner lip of the 264 m ring. Look inward and aim about 61° up at the hanging gate. Charge for the full 1.5 seconds and release. A shallow launch catches the underside.

Only the four narrow sills at 283.65 m are reachable. Once you land, look up and inward to see the eye above the hanging city. A strip underneath each sill lights up in the occupying team's colour. Both colours show during a fight. The sky spears still hunt stationary players here. A second jump stops below the spires.

## Replay and match results

During the 3.2-second respawn wait, you see the last 1.5 seconds of your own view. For a fatal gunshot, the camera follows the shot backwards to the shooter’s firing position, even if they have moved on. Melee and environmental deaths focus on the impact. On lava deaths the camera follows the floating body. Each joint follows the molten surface as the body rolls, chars, smokes and sinks. The body drifts for about six seconds and disappears by eight seconds. Bodies cannot block fire, snag players or cause damage. Articulated death physics are local visual effects. The end screen shows Combat, Arsenal and Shaft breakdowns. Match statistics belong to team slots, so a player who takes over from a bot inherits that slot’s totals.

## Graphics and performance

Choose 100% render scale in Settings for the sharpest image. Adaptive detail trims scenery detail and extra pixels on high-DPI screens. It preserves the selected scale on a standard display. You can still select 80% or 60% manually. PBR shading and normal maps are separate switches.

In first person, visible cubes on the floor at your feet and one level below keep their full geometry, moving hatches and machinery across the entire shaft. On other floors, nearby rooms keep their detail and distant rooms use lighter shells. The overhead view still uses the simplified board.

Fighter detail follows your field of view. Aiming down sights brings back full armor at longer ranges. Distant players retain their body shape, team colors, limb animation and weapon direction. An outlined chevron marks a visible enemy. Teammates have diamonds. The usual scanning abilities can reveal targets through cover.

Open Settings from the main menu and choose Benchmark to run 49 simulated opponents plus the camera player with 3,144 of 3,200 cells filled. After warm-up, the 15-second sweep reports average, 99th percentile, slowest frame, frames at or below 30 FPS and actual render size. It tests local gameplay and rendering. Network transport has its own test. Performance varies with hardware and scene.
