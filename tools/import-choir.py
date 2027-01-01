"""Master the match and menu recordings for Turmalin with Python 3, NumPy, SciPy and FFmpeg.

Run python3 tools/import-choir.py INTRO WIN LOSS [--menu LOOP] [--output DIR].
Each argument is a local audio file. FFmpeg needs loudnorm. This produces
choirbank.js in the same 16 kHz mono PCM16LE format as the Herald.
"""

import argparse
import base64
import json
import math
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d

ROOT = Path(__file__).resolve().parents[1]
RATE = 48000
BANK_RATE = 16000


def throat_filter():
    # Keep only the shared resonances of the captive throat. Discard the
    # relay and pulses, then discard timing, phase and the broad spectral tilt.
    spectra = []
    for path in sorted((ROOT / "design/audio/snippets/herald").glob("*.wav")):
        rate, samples = wavfile.read(path)
        if rate != RATE or samples.ndim != 1:
            raise ValueError(f"{path} must be a mono 48 kHz Herald recording")
        hz, power = signal.welch(samples[rate // 2:], rate, nperseg=4096)
        spectra.append(power)
    if not spectra:
        raise ValueError("Missing Herald voice references")
    power = np.mean(spectra, axis=0)
    contrast = gaussian_filter1d(power, 1.5) / gaussian_filter1d(power, 10)
    # A parallel layer bounded to roughly +/-3 dB, with rumble and sibilants
    # left alone. Its only excitation will be the choir itself.
    band = np.interp(hz, [60, 120, 3100, 4800], [0, 1, 1, 0])
    response = band * np.clip(contrast**0.8 - 1, -0.29, 0.41)
    return signal.firwin2(2049, hz, response, fs=RATE).astype("float32")


def ffmpeg(*args, pcm=None):
    run = subprocess.run(
        ["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-xerror", "-y", *args],
        input=pcm, capture_output=True,
    )
    if run.returncode:
        raise ValueError(run.stderr.decode(errors="replace").strip())
    return run


def measure(pcm, sample_format):
    # Only read the meter. One constant gain keeps the full dynamic range.
    run = ffmpeg("-f", sample_format, "-ar", str(BANK_RATE), "-ac", "1", "-i", "pipe:0",
                 "-af", "loudnorm=print_format=json", "-f", "null", "-", pcm=pcm)
    log = run.stderr.decode(errors="replace")
    stats, _ = json.JSONDecoder().raw_decode(log[log.rfind("\n{") + 1:])
    level, peak = float(stats["input_i"]), float(stats["input_tp"])
    if not math.isfinite(level) or not math.isfinite(peak):
        raise ValueError("No measurable vocal audio")
    return level, peak


def master(cue, source, throat):
    data = ffmpeg("-i", source, "-map", "0:a:0", "-ac", "1", "-ar", str(RATE),
                  "-f", "f32le", "-").stdout
    audio = np.frombuffer(data, dtype="<f4").copy()
    if len(audio) < RATE // 2 or not np.isfinite(audio).all():
        raise ValueError(f"Invalid audio in {source}")
    # All match cues retain their attacks and final note. The menu WAV is
    # already looped, so process across its seam instead of fading to zero.
    looping = cue == "menu"
    pad = 3072  # longer than the FIR half-length, aligned to the 3:1 decimator
    if looping:
        if len(audio) % 3:
            raise ValueError("The menu loop must contain a whole number of 16 kHz samples")
        audio = np.pad(audio, pad, mode="wrap")
    audio += signal.oaconvolve(audio, throat, mode="same")
    audio = signal.resample_poly(audio, 1, RATE // BANK_RATE, window=("kaiser", 8.6))
    if looping:
        trim = pad // 3
        audio = audio[trim:-trim]
    else:
        attack, release = BANK_RATE // 100, round(BANK_RATE * 0.30)
        audio[:attack] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, attack))
        audio[-release:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, release))
    level, peak = measure(audio.astype("<f4").tobytes(), "f32le")
    gain = min(-18 - level, -2.5 - peak)
    samples = np.rint(audio * (32768 * 10 ** (gain / 20)))
    if np.abs(samples).max() >= 32768:
        raise ValueError(f"PCM would clip in {source}")
    pcm = samples.astype("<i2").tobytes()
    level, peak = measure(pcm, "s16le")
    if peak > -2:
        raise ValueError(f"True peak too high in {source}")
    print(f"{cue}  {len(samples)/BANK_RATE:.3f} s  {level:.1f} LUFS  {peak:.1f} dBTP")
    return base64.b64encode(pcm).decode("ascii")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for cue in ("intro", "win", "loss"):
        parser.add_argument(cue, type=Path)
    parser.add_argument("--menu", type=Path, default=ROOT / "design/audio/snippets/choir/menu.wav",
                        help="Pre-looped menu mix, defaults to the bundled menu.wav")
    parser.add_argument("--output", type=Path, default=ROOT / "Turmalin/dist")
    args = parser.parse_args()
    sources = {"intro": args.intro, "win": args.win, "loss": args.loss, "menu": args.menu}
    for path in sources.values():
        if not path.is_file():
            parser.error(f"No input file at {path}")
    throat = throat_filter()
    bank = {cue: master(cue, path.resolve(), throat) for cue, path in sources.items()}
    args.output.mkdir(parents=True, exist_ok=True)
    # Replace the whole bank in one rename only after validating all cues.
    with tempfile.TemporaryDirectory(dir=args.output) as folder:
        stage = Path(folder) / "choirbank.js"
        stage.write_text("// The Mouth of Stone. Mono 16 kHz PCM16LE. See design/audio/choir.\n"
                         "const ChoirBank = " + json.dumps(bank, indent=2) + ";\n", encoding="utf8")
        stage.replace(args.output / stage.name)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error))
