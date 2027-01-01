"""Trim the four local Sound takes into the mono in-game effects bank."""
from pathlib import Path
from array import array
from base64 import b64encode
import json
import sys
import wave

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / 'exports/audio/combat-025'
OUTPUT = ROOT / 'Turmalin/dist/combatbank.js'
# Times in the original recordings, with a little lead before each transient.
CUTS = {
    'duel': [('rush', .145, .607), ('edge', 1.418, 2.227)],
    'steel': [('weight', .346, 1.148), ('stab', 2.546, 3.151), ('slice', 5.297, 6.079)],
    'relics': [('launch', .225, 1.439), ('barb', 1.442, 2.416), ('winch', 2.530, 3.54),
               ('aegis', 4.206, 4.712), ('mirror', 4.660, 5.465), ('break', 5.47, 6.933)],
    'fall': [('panic', .142, 1.44)]
}


def trim(src, start, end):
    src.setpos(round(start * 48000))
    raw = array('h', src.readframes(round((end-start)*48000)))
    if sys.byteorder == 'big':
        raw.byteswap()
    # Downmix and low-pass before halving the sample rate.
    mono = [l+r for l, r in zip(raw[::2], raw[1::2])]
    pcm = [mono[i-3] + 6*mono[i-2] + 15*mono[i-1] + 20*mono[i] +
           15*mono[i+1] + 6*mono[i+2] + mono[i+3] for i in range(3, len(mono)-3, 2)]
    scale = 28300 / max(map(abs, pcm))
    out = array('h', (round(s*scale*min(1, i/72, (len(pcm)-1-i)/1200)) for i, s in enumerate(pcm)))
    if sys.byteorder == 'big':
        out.byteswap()
    return b64encode(out).decode('ascii')


bank = {}
for take, cuts in CUTS.items():
    with wave.open(str(SOURCE / (take+'.wav'))) as wav:
        assert wav.getparams()[:3] == (2, 2, 48000)
        for key, start, end in cuts:
            bank[key] = trim(wav, start, end)
OUTPUT.write_text('// Mono signed PCM16 at 24 kHz. See Sound.txt and design/audio/combat/pack.py\n'
                  'const CombatBank='+json.dumps(bank, separators=(',\n', ':'))+';\n', encoding='ascii')
print(f'{len(bank)} combat cues, {OUTPUT.stat().st_size} bytes')
