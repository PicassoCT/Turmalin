"""Pack the private close-mic take and original cradle stems into one short cue."""
import base64
import math
import sys
import wave
from array import array
from pathlib import Path

root = Path(__file__).resolve().parents[3]
sources = root / 'exports/audio'
folder = sources / 'duel-027'
hz = 16000
buf = [0.] * int(4.95 * hz)


def pcm(data):
    a = array('h', data)
    if sys.byteorder == 'big':
        a.byteswap()
    return a


def mono(path):
    with wave.open(str(path), 'rb') as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth()) == (48000, 2, 2)
        a = pcm(f.readframes(5 * 48000))
    return [sum(a[i:i+6]) / 6 for i in range(0, len(a), 6)]


def layer(samples, start, end, at, volume, speed=1):
    length = round((end-start)*hz/speed)
    for i in range(length):
        k = round(at*hz)+i
        if k >= len(buf):
            break
        f = min(1., i/180, (length-i)/430)
        buf[k] += samples[round(start*hz+i*speed)] * volume * f


dry = mono(folder / 'mercy3.wav')
bed = mono(sources / 'Cradle/Mother.wav')
with wave.open(str(folder / 'wakeup.wav'), 'rb') as pod:
    lock = pcm(pod.readframes(3400))
# Keep the gasps up front. The capsule lock and reversed timing of the
# last reflection tie the kneel to the fighter's first moments in the pod.
layer(bed, 0, 4.95, 0, .66)
layer(lock, 0, .186, 0, .28, .81)
layer(dry, .015, 4.68, .18, 15)
layer(dry, .015, 4.68, .23, 1.65, .993)
layer(dry, 2.71, 3.98, 2.68, 1.94, .97)
layer(dry, 2.79, 3.83, 3.08, 1.23, .912)
out = array('h', (round(29600*math.tanh(s/21500)) for s in buf))
if sys.byteorder == 'big':
    out.byteswap()
with wave.open(str(folder / 'Plea.wav'), 'wb') as wav:
    wav.setparams((1, 2, hz, 0, 'NONE', ''))
    wav.writeframes(out.tobytes())
packed = base64.b64encode(out.tobytes()).decode('ascii')
(root / 'Turmalin/dist/pleabank.js').write_text(
    "// Mono PCM16 at 16 kHz. See design/audio/verdict/pack.py\nconst PleaBank='" + packed + "';\n")
