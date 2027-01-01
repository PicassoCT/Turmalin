"""Mix the two private Sound renders. Run from any directory with Python 3."""
import wave
import sys
from array import array
from base64 import b64encode
from pathlib import Path

root = Path(__file__).resolve().parents[2]
rate = 16000
target = [0.] * (15 * rate)


def add(name, start, gain):
    with wave.open(str(root / 'exports/audio/capture' / (name + '.wav'))) as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (48000, 2, 2)
        samples = array('h', f.readframes(f.getnframes()))
    if sys.byteorder != 'little':
        samples.byteswap()
    offset = round(start * rate)
    for i in range(min(len(target) - offset, len(samples) // 6)):
        target[offset + i] += sum(samples[i*6:i*6+6]) * gain / 6


add('uplink', 0, .85)
add('beam', 8.55, .91)
scale = 29400 / max(map(abs, target))
pcm = array('h', (round(x * scale * max(0, min(1, i / 180, (14.76*rate-i) / 2300)))
                  for i, x in enumerate(target)))
if sys.byteorder != 'little':
    pcm.byteswap()
(root / 'Turmalin/dist/memorybank.js').write_text(
    "'use strict';\nconst CaptureAudio='" + b64encode(pcm.tobytes()).decode() + "';\n")
