# Turmalin tutorial voice request

Please record the Cradle as the player's guide. Use a single warm adult voice, close and unhurried. Speak to one person who has just woken up. Give each key name a little space. The affection should feel sincere even when the instructions turn violent.

Please deliver individual dry English WAV files under `design/audio/snippets/tutorial/` on the audio branch. Mono PCM, 48 kHz, 16 or 24 bit preferred. Keep peaks below −3 dBFS. Leave a small clean tail on each take. The client supplies the room, the heartbeat and the timing. A single take per line is enough. Please leave the existing captive performances and runtime code in place.

## Recording list

Record only the words in the last column. The lengths are approximate. Say each letter separately. “Zee” and “drop in” are the intended pronunciations.

| File | Cue | Target | Spoken line |
| --- | --- | --- | --- |
| 01-move.wav | Move | 5 s | You're awake. Look around. Use W, A, S, D to move. |
| 02-jump.wav | Jump | 2 s | Tap Space to jump. |
| 03-fire.wav | Fire | 5 s | Aim at the orange android. Left click to fire. R reloads. |
| 04-fang.wav | Fang | 4 s | Two draws the Fang. Tap the left button to stab. |
| 05-sweep.wav | Sweep | 5 s | Hold the left button until the bar fills. Release to sweep all around you. |
| 06-huntjump.wav | Huntjump | 5 s | Aim through the hatch. Hold Space to charge. Release to fly. |
| 07-wall.wav | Wall run | 5 s | Hold Shift and Space. At full charge, release Space. Keep holding Shift. |
| 07-kick.wav | First wall contact | 2 s | Tap Space. Kick off. |
| 08-dropin.wav | DropIn | 4 s | Jump onto the orange flag. The shaft is yours. |
| 09-build.wav | Build | 6 s | Move with W, A, S, D. Q and E turn the stone. R and Z tip it. |
| 09-drop.wav | Still placing the first stone | 4 s | Press Space to drop it. One corner can stop the whole stone. |
| 10-score.wav | Scoring | 7 s | A stone costs ten points. Fill a ten by ten layer for two thousand. Press X to return. |
| 11-ready.wav | Ready | 4 s | You're ready. Press Enter to return to the menu. |

## Playback notes for integration

Use the eleven entries in `Turmalin/dist/game.js` as the cue order. Start a line on entering its step. Interrupt the wall instruction on first wall contact to play the short kick cue once. Play the second build line only if the player is still placing the first stone. Never delay a step for narration.

Fade the current line on completion, skip, restart, pause, death or leaving the tutorial. B repeats the current lesson and its line. N skips ahead. Leave the visual prompts in place. Tutorial narration has priority over the machinery and should never overlap a captive waking.
