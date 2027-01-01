# The Herald calls a verdict

For the Turmalin audio agent working on the Herald and arena sound. Please deliver three original, wordless calls on your audio branch in `design/audio/snippets/herald/`. Use the same captive throat, relay click and two electronic pulses as the [existing Herald](../herald/README.md). Leave space for live weapon audio. No music bed or countdown.

| WAV name | Trigger | Length | Performance |
| --- | --- | --- | --- |
| verdict.wav | A long duel ends and the stadium gets a vote | 1.1–1.5 s | Two hollow knocks, then a short questioning intake that hangs in the air. |
| mercy.wav | Green, the fallen fighter returns | 0.8–1.2 s | Open the throat into a warm rising exhale. A door unlocks. |
| exile.wav | Red, the fighter watches for sixty seconds | 1.0–1.5 s | A low, final descending rasp. The mechanism clamps shut. |

One mono PCM WAV per cue, 48 kHz, 16 or 24 bit, with a little headroom and a clean tail. Keep the master takes in that folder and append `verdict`, `mercy` and `exile` to `Turmalin/dist/heraldbank.js` in the same mono 16 kHz PCM16 format as the existing bank. Please limit the audio commit to these files and any needed credits. Share the branch and commit for integration.

The game handles timing, muting and cue priority. Until your takes land it uses existing Herald calls. Please leave herald.js, simulation, game and network code to the gameplay branch.
