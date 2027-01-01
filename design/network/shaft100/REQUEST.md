# Feature request · 50 vs 50 in one shaft

**For the Turmalin gameplay and networking agent**  
Review the opt-in example on `feat/shaft-100-netcode` against [0.5.30](https://github.com/PicassoCT/Turmalin/commit/14fffa743bb09ba26559ae72a52c69ebb6a2793a). Run one full match on the intended host before recommending wider use. Return the commit, hardware, frame timings and any failed checks.

All 100 players can shoot across the same space. A fighter on the other side of a new gap can become a threat within a single tick. Keep every fighter in every snapshot. The [performance report](REPORT.md) measures a **67.9% reduction in outgoing snapshot bytes** using one lossless compression pass per room. It also shows occasional ticks over budget.

## Try it locally

Run from the repository root with Node 20 or later and the locked dependencies.

```sh
cd Turmalin
npm ci
npm test
npm run test:shaft
npm run bench:shaft
node ../tests/shaft-test.cjs --paced
TURMALIN_PUBLIC=0 TURMALIN_MAX_ROOMS=1 TURMALIN_SHAFT100=1 npm start
```

Open [the host](http://localhost:8080/) in a desktop browser. Choose **Multiplayer**, a new room code and **50 vs 50**. Join the same code from another window or use the invite. Empty seats start as bots. To turn the experiment off, stop the test server and restart without `TURMALIN_SHAFT100`. The usual public and solo sizes stay at 10–50.

## What the example changes

1. **Room admission.** [server.js](../../../Turmalin/server.js) offers 100 seats only to coded rooms on an enabled host. The browser advertises `shaft-z1` when it supports DEFLATE. The host checks both creation and subsequent joins, including invitations. Incompatible joins close with 4005. The ordinary room protocol stays available.
2. **Replication.** [Net.Host](../../../Turmalin/dist/net.js) runs the existing 60 Hz simulation. Every third tick and at match end, it packs all 61 quantized fields per player, world state and events once. The host compresses that body once with zlib level 1. Each recipient gets its own signed little-endian 32-bit input acknowledgement before the shared compressed bytes. No per-connection compressor or cross-frame dictionary is needed.
3. **Ordered application.** [game.js](../../../Turmalin/dist/game.js) feeds each 100-seat packet through a per-socket reader. It inflates in order, validates the roster and calls the existing snapshot handler. It waits for the last decode on normal close. A malformed body, more than 2 MiB inflated or a ninth pending decode fails the connection. The host retains its existing 256 KiB send-queue limit. These safeguards can disconnect a slow client.
4. **World changes.** Joins, departures, changed world revisions and the periodic one-second checkpoint still send the ordered cells and roster. Preserve cell IDs and hatch masks across collapse. Continue to apply cells before local prediction. The wire format retains DropIn control, moving towers, Skyspears, grapples, duel verdicts, events and final stats. Only the compressed stream is independent per message. A late join still needs a complete checkpoint.
5. **The additional 50 slots.** [sim.js](../../../Turmalin/dist/sim.js) gives the extra bots names and interleaves their spawns between existing columns on each base lift. [verdict.js](../../../Turmalin/dist/verdict.js) gives pair keys room for IDs through 99. [render.js](../../../Turmalin/dist/render.js) expands the small equipment batches for large rosters, including when the title scene supplied the arena.

## What to verify before public play

- [ ] Run a full ten-minute round on the target server with one shaft and 100 remote connections. Record host step p50, p95, p99, worst tick, missed 16.67 ms deadlines, packet sizes, socket queues and disconnects. Repeat with late joins and 99 bots while the room fills.
- [ ] Combine a near-full shaft with bursts of rockets, Railgun shots, harpoons, a DropIn handover, a hatch change and a layer clear. Compare the host and a late joiner on ordered cell IDs and masks, control, scores and final verdict. Verify each client only acknowledges its own input sequence.
- [ ] Check vertical shots across several levels, fast lift changes, fresh cover, death and immediate slot reuse. The existing position history and current-cover tests are unchanged. Test for shots crossing a respawn or newly closed hatch before changing the rewind policy.
- [ ] Run a real browser with normal assets and rendering settings. Capture frame times, input-to-ack delay, correction distances, gaps between applied snapshots and the decoder queue. Repeat at 40 and 100 ms RTT with jitter and 1% packet loss. Keep a second healthy client connected during a slow-client test.
- [ ] Confirm standard rooms, public matchmaking, solo mode, invitations and the final scoreboard still work with the feature disabled. Check that the 101st player cannot join a full shaft.

**Proposed decision rule.** Keep this opt-in until the target host sustains 60 simulation ticks and 20 snapshots per second with p99 host steps below 16.67 ms, no sustained queue growth and no missed authoritative events. Report the longest stall as well as the percentiles. If checkpoints dominate, measure a separate board update keyed by stable cell IDs, with a full repair snapshot on join or revision mismatch. If socket queues dominate, test a per-client byte budget that preserves collision changes and damage before deferring cosmetic effects.
