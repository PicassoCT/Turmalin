# Turmalin 50 vs 50 · Network performance report

**1 January 2027 · [Feature request](REQUEST.md) · [Raw measurements](measurements.jsonl)**

**Recommendation — run a controlled playtest.** One shared compression pass cut outgoing snapshot traffic by 67.9% while preserving the game state byte for byte. The paced local tests delivered every snapshot, but 21 of 1,800 host steps exceeded the 16.67 ms simulation budget. Keep public matchmaking at its current sizes.

## Why the current build needs changes

In [0.5.30](https://github.com/PicassoCT/Turmalin/commit/14fffa743bb09ba26559ae72a52c69ebb6a2793a), the server and browser cap matches at 50. Forcing a 100-seat host directly exposed 50 missing bot names and 50 starts beyond the lift. After one idle tick the 100 players occupied only 60 distinct horizontal positions. The example preserved 100 distinct positions, all on their own lift.

The existing 60 Hz simulation, 20 Hz replication, movement prediction and hit checks can stay. Replicating 61 two-byte fields for 100 players already costs 12,208 bytes per recipient after the four-byte state header and four-byte acknowledgement. At 20 Hz across 100 recipients, that is **195.3 Mbit/s before world data and events**.

## Same fight, same decoded bytes

Three paired trials replayed the same 30 simulated seconds in a single shaft. All 100 slots supplied input. Each trial produced 27,531 shots, 18,451 hits and 4,109 kills under forced rapid respawns. Both paths used the patched roster. The baseline uses the original uncompressed packet format. Every run produced the same digest across 600 decoded bodies.

| Measure | Original format | Shared DEFLATE, level 1 |
| --- | ---: | ---: |
| Aggregate outbound payload | 302.71 Mbit/s | **97.08 Mbit/s** |
| Per client | 378,389 B/s | **121,344 B/s** |
| 95th percentile packet | 21,358 B | 6,715 B |
| Largest packet | 24,762 B | 7,274 B |
| Median of three p99 step times | 4.83 ms | 4.54 ms |
| Steps above 16.67 ms | 1 / 5,400 | 1 / 5,400 |

Compression took a median **0.19 ms per snapshot** across the trial medians. The small differences in step time do not establish a CPU speedup. At this traffic level, a nominal 100 Mbit/s uplink leaves very little room for protocol overhead or bursts.

The [fixture](../../../tests/shaft-fixture.cjs) puts everyone on one 48 m square roof, strafing and firing with the Warrior, Trapper and Medic classes. It repositions fallen players, keeps them away from flag control, raises the score limit and repeatedly adds and removes an adjacent room. This deliberately exaggerates sustained combat. It does not model natural match pacing or every weapon.

The [paired benchmark](../../../tests/shaft-bench.cjs) times input handling, simulation, packing, optional compression and 100 packet copies into memory. It excludes fixture setup, scripted respawns and board edits, socket I/O, JSON input parsing, decoding and rendering. Rates include acknowledgements and exclude WebSocket, TLS, TCP and IP overhead. Decimal units throughout.

## Paced loopback with 100 WebSockets

The [socket test](../../../tests/shaft-test.cjs) used a real listener on 127.0.0.1. In each paced run, the harness scheduled 600 steps over ten seconds and delivered 200 snapshots to each connection. All clients checked their own acknowledgements. One decoded every snapshot. A separate controlled run decoded all 4,000 deliveries on all 100 connections over 120 steps.

| Paced trial | Delivered | Step p50 | Step p95 | Step p99 | Longest step | Over budget | Longest gap at sampled client |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 20,000 | 3.22 ms | 7.67 ms | 24.24 ms | 60.77 ms | 10 | 187.65 ms |
| 2 | 20,000 | 2.65 ms | 6.74 ms | 22.60 ms | 84.03 ms | 7 | 182.08 ms |
| 3 | 20,000 | 2.70 ms | 6.65 ms | 13.11 ms | 83.67 ms | 4 | 190.56 ms |

All three runs finished in about 10.01 seconds with zero empty input queues on the measured ticks. Host steps include the WebSocket send calls. Clients and server shared one Node process. The harness delivers inputs in three-tick batches, yields between ticks and measures decoded arrival gaps on slot 0. Gaps reached **191 ms**, beyond the client's 84 ms interpolation delay. This can cause visible pauses even when average throughput is adequate.

## Other checks and limits

- **Board checkpoint.** A separate static 3,144-cell checkpoint shrank from 97,195 to 22,390 bytes. Across 30 samples, packing plus compression took 2.62 ms at the median and 4.71 ms at p95, with one 43.64 ms outlier. This excludes rebuilding, drawing and sending the board. Profile simultaneous collapse and combat next.
- **Filling the room.** With one scripted socket and 99 simulation bots, a ten-second simulation had a 3.50 ms p99 step. This run used an initially empty shaft and an in-memory sink.
- **Browser.** One headless Chromium 158 page with software WebGL joined 99 scripted peers. An early asynchronous Blob reader fell behind at startup. Feeding the received buffer directly fixed that startup failure. A later heavily loaded browser run disconnected with code 1006. A concurrent load test also hit the decoder queue limit. The final isolated 480 × 320 browser check processed 321 snapshots and saw zero bots, but its latest acknowledged input was only 24. This was a connection check with reduced graphics and missing texture assets. It cannot establish playable frame rates.
- **Regression tests.** The original npm suite and the 100-seat test passed, including disabled mode, incompatible clients, full rooms, late joins, changed boards, decoder errors, distinct spawns and room cleanup.

## Reproduce

Use the [commands in the request](REQUEST.md#try-it-locally). Run the paced command three times separately from graphics tests. The recorded environment was Linux x86-64, AMD EPYC 9V45, nine logical CPUs available, Node 24.24.0 and ws 8.23.4. The seeded benchmark uses 20270101 and 180 warm-up ticks per format. The raw paced arrays list p50, p95, p99 and maximum in milliseconds. The browser check was manual instrumentation outside the benchmark scripts.

A full ten-minute round, a hardware-rendered client, deployment hardware, Internet latency, packet loss and TLS remain unmeasured. Use those tests to decide whether to promote the feature.
