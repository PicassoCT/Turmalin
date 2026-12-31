# ![Turmalin](docs/images/turmalin.svg)

<p align="center">
  <strong>A first-person team shooter where you build the map mid-match.</strong><br>
  Desktop browser · 5v5 to 25v25 · Solo with bots or self-hosted multiplayer
</p>

<p align="center">
  <a href="#play-solo">Play solo</a> · <a href="#play-with-friends">Play with friends</a> · <a href="#your-first-match">Your first match</a> · <a href="#development">Development</a>
</p>

![Approaching the flag under fire, with a route across the rooftops and lava below](docs/images/fight.jpg)

Two teams start on opposite sides of an empty shaft. Capture the orange flag and the camera pulls back. You can now drop entire buildings into the fight. Do you bridge the lava for your teammates, raise a tower to pull the flag closer to home, or finish a layer your opponents spent half the match building?

## Play solo

If you have the standalone HTML file, open it in a desktop browser with WebGL enabled. You'll need a keyboard and mouse. Choose **Tutorial** to learn the movement or **Quick play** to start a bot match.

**Starting from a clone?** Run this from the repository root with Node.js 20 or later.

```sh
node tools/bundle.js --public
```

Open `exports/builds/Turmalin-public.html`. This single file works offline and includes all the art and sound needed to play.

## Play with friends

**Joining a game?** Open the address your host sent you, choose **Multiplayer**, enter the shared room code and select **Join or create**. Bots fill open slots, so two friends can start a match straight away.

**Hosting on your network?** With Node.js 20+ and npm installed, run these commands from the repository root.

```sh
npm --prefix Turmalin install
npm --prefix Turmalin start
```

Open [localhost:8080](http://localhost:8080) on the host. Give friends on the same network the host's LAN address, for example `http://192.168.1.20:8080`. The first player to enter a new code of 3–8 letters or digits chooses the match size.

Use this setup with people you trust. Anyone with the address and room code can join an open slot. For internet play, see [hosting and access controls](docs/development.md#host-a-match).

## Your first match

| Take the flag | Defend the builder |
| --- | --- |
| [![DropIn view with a falling piece and its projected landing](docs/images/keeper.jpg)](docs/images/keeper.jpg) | [![A passage through two joined rooms with a hatch in the floor](docs/images/cell.jpg)](docs/images/cell.jpg) |
| Land on **DropIn** to build. Move with `WASD`, turn with `Q` / `E` and press `Space` to drop. | If a teammate has the flag, guard the approaches. Watch the highest roof. The flag moves there as the map grows. |

**Cross the gap.** Hold `Space`, aim at a roof and release to Huntjump. Tap `Space` just before landing to survive a long fall.

**Why is my score negative?** A kill earns one point. Placing a piece costs ten, unless it completes a 10 × 10 layer. Whoever fills the last gap wins 2,000 points for their team, even if the other side built most of it.

Reach the score limit or lead after ten minutes to win. If you block the next piece's spawn at the top of the shaft, your team loses immediately.

Press `L` to change class and `P` for the menu. The [field manual](docs/field-manual.md) covers [controls](docs/field-manual.md#controls), [classes](docs/field-manual.md#classes) and [scoring](docs/field-manual.md#scoring).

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
