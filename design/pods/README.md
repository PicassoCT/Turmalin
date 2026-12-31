# The next fighter

[Open the listening room](index.html) locally to audition each pod against the elevator. Select a take to hear it. Use the distance slider to step out of earshot or turn the machinery off to isolate the voice.

[The stack](Stack.png) hangs over the brass floor seal. Its deepest sockets look empty until a face moves. The selected cell descends on a cable. Two optical arms swing close to the captive’s eyes, and the diagrams flicker too quickly to follow. [From inside](Inside.png), one of the sleepers across the gap is already looking back. The listening room pairs these two paintings with the [vault](../cradle/Turmalin-Cradle.png) and the [waking capsule](../cradle/Turmalin-Awakening.png). In the game the waking lens changes color and the capsules stay suspended.

| Take | Length | Last words |
| --- | ---: | --- |
| Human 01 | 9.43 s | I’m so dead. |
| Human 02 | 9.77 s | Okay. Give me the Fang. |
| Human 03 | 9.41 s | I remember this part. |
| Human 04 | 9.37 s | It’s her turn to sleep. |
| Android 01 | 9.59 s | Consent updated. |
| Android 02 | 8.95 s | Replace lost units. |
| Galerta 01 | 9.78 s | I can breathe. |
| Galerta 02 | 9.81 s | I see them now. |

The valve snaps open. Panic gives way to a lesson, first legible, then running too fast for the mouth. The ratchet stops. A faint reflection of the last phrase slips out before the captive says it.

## In the game

The first human deployment starts with “Where am I? No! No, no!” Each body cycles through all its takes before repeating. The client schedules the voice 0.3 seconds after an eligible spawn. Combat starts immediately. Local respawns take priority over other fighters on the same frame. A playing line excludes other voices. Nearby fighters can trigger the next one after a random 18–30 seconds. Missed lines are discarded.

The 19-second loop follows the nearest base, 6.6 m above the deck. A low-pass filter closes as the listener moves away. The mix holds steady out to 8 m and falls silent at 26 m. Moving the listener, rotating the camera or raising the base updates the mix. The tutorial keeps both ambient loops and mutes captive dialogue. The class menu, pause, death, DropIn and leaving the match silence both sources.

The closer stereo heartbeat follows the home deck. The seal and the amber light follow the clip’s paired beats. In the listening room, turn off Life support to hear the pulse alone. The eight original decoded takes are in [the wake-up folder](../audio/snippets/wakeup/).

The browser decodes mono PCM16LE at 16 kHz once per clip, as needed. The bank lives in Turmalin/dist/podbank.js. To extract the packed takes or rebuild them from edited files, run the commands below from the repository root with Node.js 20+ and FFmpeg on the path.

```sh
node design/pods/bank.js unpack exports/audio/pods
node design/pods/bank.js pack exports/audio/pods
npm --prefix Turmalin test
node tools/bundle.js --public
```

Keep the filenames. The packer accepts a longer ambience loop and rejects any wake-up over ten seconds. Edit at the source sample rate and resample only on export. Check the loop seam after replacing the ambience.
