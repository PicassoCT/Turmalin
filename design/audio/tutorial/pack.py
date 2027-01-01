"""Pack the two private Sound takes for the Cradle and the falling tower."""
from array import array
from base64 import b64encode
from pathlib import Path
import json
import math
import sys
import wave

root = Path(__file__).resolve().parents[3]
source = root / 'exports/audio/captive-028'
rate = 16000
lines = ["Let me out!","Stop it!","I won't shoot!","Get off me!","No. No!","That's not real.","Wake up!","Don't make me.","Get out of my head!","They're people!","I'm still here."]


def read(name):
    with wave.open(str(source / (name + '.wav'))) as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (48000, 2, 2)
        samples = array('h', f.readframes(f.getnframes()))
    if sys.byteorder != 'little':
        samples.byteswap()
    return [sum(samples[i:i+6]) / 6 for i in range(0, len(samples), 6)]


def bake(samples, voice):
    peak = max(map(abs, samples))
    rms = math.sqrt(sum(x*x for x in samples) / len(samples))
    scale = min(26500 / peak, (4250 if voice else 5100) / rms)
    pcm = array('h')
    for i, x in enumerate(samples):
        fade = min(1, i / 220, (len(samples) - i) / 1400)
        # A breath of the coming word leaks through the pod before the mouth moves.
        if voice and i + 1120 < len(samples):
            x += .088 * samples[i+1120]
        pcm.append(round(x * scale * fade))
    if sys.byteorder != 'little':
        pcm.byteswap()
    return b64encode(pcm.tobytes()).decode()


raw = read('captive')
voices = []
for i, offset in enumerate([.8, .70, .7, .85, .3, .64, .6, .54, .58, .60, .22]):
    start = int(rate * (i*2.2 + offset - .19))
    end = int(rate * (i*2.2 + 1.94))
    voices.append(bake(raw[start:end], True))
assert len(voices) == len(lines)
(root / 'Turmalin/dist/captivebank.js').write_text(
    "'use strict';\nconst ResistanceBank=" + json.dumps(voices) +
    ';\nconst TowerGroan=' + json.dumps(bake(read('groan'), False)) + ';\n')
