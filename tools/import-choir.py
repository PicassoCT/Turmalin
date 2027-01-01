"""Master three vocal renders for Turmalin with Python 3, NumPy, SciPy and FFmpeg.

Run python3 tools/import-choir.py INTRO WIN LOSS [--output DIR].
Each argument is a local audio file. FFmpeg needs loudnorm and libvorbis.
"""

import argparse
import json
import math
from pathlib import Path
import shutil
import subprocess
import tempfile

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d

ROOT = Path(__file__).resolve().parents[1]
RATE = 48000
RAW = ["-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "pipe:0"]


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


def measure(source, pcm=None):
    # Only read the meter. One constant gain keeps the full dynamic range.
    run = ffmpeg(*source, "-af", "loudnorm=print_format=json", "-f", "null", "-", pcm=pcm)
    log = run.stderr.decode(errors="replace")
    stats, _ = json.JSONDecoder().raw_decode(log[log.rfind("\n{") + 1:])
    level, peak = float(stats["input_i"]), float(stats["input_tp"])
    if not math.isfinite(level) or not math.isfinite(peak):
        raise ValueError("No measurable vocal audio")
    return level, peak


def master(source, target, throat):
    data = ffmpeg("-i", source, "-map", "0:a:0", "-ac", "2", "-ar", str(RATE),
                  "-f", "f32le", "-").stdout
    audio = np.frombuffer(data, dtype="<f4").reshape(-1, 2).copy()
    if not audio.size or not np.isfinite(audio).all():
        raise ValueError(f"Invalid audio in {source}")
    # Center the odd-length filter on the original samples to preserve sync.
    # Add the same voice to both channels, leaving the stereo difference intact.
    layer = signal.oaconvolve(audio.mean(axis=1), throat, mode="same")
    audio += layer[:, None]
    pcm = audio.tobytes()
    level, peak = measure(RAW, pcm)
    gain = min(-18 - level, -2.5 - peak)
    for _ in range(2):
        ffmpeg(*RAW, "-af", f"volume={gain:.3f}dB", "-c:a", "libvorbis",
               "-q:a", "6", target, pcm=pcm)
        level, peak = measure(["-i", target])
        if peak <= -1:
            print(f"{target.name}  {len(audio)/RATE:.2f} s  {level:.1f} LUFS  {peak:.1f} dBTP")
            return
        # Account for any overshoot introduced by the Vorbis codec.
        gain -= peak + 2.5
    raise ValueError(f"Encoded peak too high in {target.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for cue in ("intro", "win", "loss"):
        parser.add_argument(cue, type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "Turmalin/dist")
    args = parser.parse_args()
    sources = {"intro": args.intro, "win": args.win, "loss": args.loss}
    for path in sources.values():
        if not path.is_file():
            parser.error(f"No input file at {path}")
    throat = throat_filter()
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output) as folder:
        stage = Path(folder)
        targets = {cue: args.output / f"choir-{cue}.ogg" for cue in sources}
        for cue, target in targets.items():
            master(sources[cue].resolve(), stage / target.name, throat)
            if target.exists():
                shutil.copy2(target, stage / ("old-" + target.name))
        # Publish only a fully validated set. Roll back earlier replacements
        # if a later file is locked or the destination becomes unwritable.
        changed = []
        try:
            for target in targets.values():
                (stage / target.name).replace(target)
                changed.append(target)
        except OSError:
            for target in changed:
                old = stage / ("old-" + target.name)
                if old.exists():
                    old.replace(target)
                else:
                    target.unlink()
            raise


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error))
