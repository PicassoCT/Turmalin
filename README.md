# ![Turmalin](docs/images/turmalin.svg)

<p align="center">
  <strong>A first-person team shooter where you build the map mid-match.</strong><br>
  Desktop browser · 5v5 to 25v25 · Public matchmaking, invite links or solo with bots
</p>

<p align="center">
  <a href="#play-solo">Play solo</a> · <a href="#play-with-friends">Play with friends</a> · <a href="#your-first-match">Your first match</a> · <a href="#development">Development</a>
</p>

![Approaching the flag under fire, with a route across the rooftops and lava below](docs/images/fight.jpg)

Two teams start on opposite sides of an empty shaft. Capture the orange flag and the camera pulls back. You can now drop entire buildings into the fight. Do you bridge the lava for your teammates, raise a tower to pull the flag closer to home, or finish a layer your opponents spent half the match building?

## Play solo

If you have the standalone HTML file, open it in a desktop browser with WebGL enabled. You'll need a keyboard and mouse. Choose **Tutorial** to learn the movement or **Quick play** to start a bot match. The tutorial opens with a 15-second memory of your capture. Press **N** to skip it.

The title painting fades into a live exhibition as the arena loads. You can start playing at any time. The exhibition uses the same arena, so the first match starts with an empty shaft and a fresh score.

**Starting from a clone?** Run this from the repository root with Node.js 20 or later.

```sh
node tools/bundle.js --public
```

Open `exports/builds/Turmalin-public.html`. This single file works offline and includes all the art and sound needed to play.

## Play with friends

On a public Turmalin server, choose **Play online**, set your callsign and class, then select **Find a match**. You can start on your own. Bots give up their places as other players arrive.

- Press **P → Copy invite link** to bring a friend into your match. They open the link and choose **Join match**.
- For an unlisted match, choose **Use a room code**. The first player sets the size. Share the code or invite link with your group. Anyone with the code can join.
- Press **Tab** to see the room and teams. Press **L** to change class.

### Run a public server

[Deploy Turmalin on Render](https://render.com/deploy?repo=https://github.com/PicassoCT/Turmalin) to create a cloud playtest server. This is the setup link for the host. Players use the HTTPS address Render assigns after deployment. See [server settings and limits](docs/development.md#host-a-match).

## Your first match

| Take the flag | Defend the builder |
| --- | --- |
| [![DropIn view with a falling piece and its projected landing](docs/images/keeper.jpg)](docs/images/keeper.jpg) | [![A passage through two joined rooms with a hatch in the floor](docs/images/cell.jpg)](docs/images/cell.jpg) |
| Land on **DropIn** to build. Move with `WASD`, turn with `Q` / `E` and press `Space` to drop. | If a teammate has the flag, guard the approaches. Watch the highest roof. The flag moves there as the map grows. |

**Cross the gap.** Hold `Space`, aim at a roof and release to Huntjump. Tap `Space` just before landing to survive a long fall. Stab a settled cube wall with the Fang to leave a foothold; land on any lodged Fang to restore Huntjump energy, and click again with your Fang selected to recall your blade.

**Why is my score negative?** A kill earns one point. Placing a piece costs ten, unless it completes a 10 × 10 layer. Whoever fills the last gap wins 2,000 points for their team, even if the other side built most of it.

Reach the score limit or lead after ten minutes to win. If you block the next piece's spawn at the top of the shaft, your team loses immediately.

Press `L` to change class and `P` for the menu. The [field manual](docs/field-manual.md) covers [controls](docs/field-manual.md#controls), [classes](docs/field-manual.md#classes) and [scoring](docs/field-manual.md#scoring).

## Arena sound and the final spiral

[The Mouth of Stone](design/audio/choir/README.md) includes the four hymns and translations. The opening choir fades in as you leave the base. Switch off **Menu & shaft music** in Settings to keep just the sound effects and voices.

At the end of the round the camera spirals up for the winners and down for the losing team. Press **Esc** for the report or turn off **Camera motion** for a gentler arc. Draws go straight to the report.

## Development

Start the [local server](#play-with-friends) and edit [Turmalin/dist/](Turmalin/dist/) directly. This directory contains the browser source. Refresh the page to see client changes. Restart the server after changing shared rules or server code.

| Area | Where to start |
| --- | --- |
| Movement, weapons, bots or building rules | [sim.js](Turmalin/dist/sim.js) runs the same 60 Hz simulation in solo play and on the server. |
| Input, menus, HUD or graphics | [game.js](Turmalin/dist/game.js) handles the browser and controls. [render.js](Turmalin/dist/render.js) draws the Three.js scene. |
| Multiplayer | [server.js](Turmalin/server.js) serves the client and WebSocket endpoint. [net.js](Turmalin/dist/net.js) handles inputs and snapshots. |

After installing dependencies, run the [test suite](tests/) from the repository root.

```sh
npm --prefix Turmalin test
```

For a gameplay change, add a regression case in [tests/test.js](tests/test.js). For changes to networked behaviour, also [check a room with two browsers](docs/development.md#check-a-room-with-two-browsers). Rebuild the offline file when you're ready to share it.

[Development guide](docs/development.md) · [Chamber modelling](design/cross/README.md) · [Armory](design/lineup/README.md) · [Three.js](Turmalin/dist/Three.txt) · [Font](Turmalin/dist/Font.txt) · [Sound credits](Turmalin/dist/Sound.txt)
