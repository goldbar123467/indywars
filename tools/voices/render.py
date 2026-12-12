# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = [
#     "kokoro-onnx==0.6.1", "onnxruntime==1.32.0", "numpy==2.5.5",
#     "espeakng-loader==0.2.4", "phonemizer==3.6.0",
# ]
# ///
"""Render the game's dialogue locally. Run with uv run --no-project tools/voices/render.py."""

import hashlib
import json
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro
from numpy.typing import NDArray

from cast import CAST, DELIVERY, spoken_text

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache/voices"
OUTPUT = ROOT / "public/voices"
RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
RATE = 24_000
Audio = NDArray[np.float32]


@dataclass(frozen=True)
class Line:
    key: str
    speaker: str
    text: str
    radio: bool = False

    @property
    def slot(self) -> float:
        return max(2.5, 0.9 + len(self.text.split()) * 0.435)


def read_lines() -> list[Line]:
    scenes = json.loads((ROOT / "src/story/scenes.json").read_text(encoding="utf-8-sig"))
    radio = json.loads((ROOT / "src/universe/broadcasts.json").read_text(encoding="utf-8-sig"))
    lines = [
        Line(f"{scene['id']}-{i}", row["speaker"], row["text"])
        for scene in scenes
        for i, row in enumerate(scene["lines"])
    ]
    if not lines or not radio:
        raise ValueError("Both the story and the broadcast script must contain lines")
    lines.extend(Line(row["id"], row["speaker"], row["text"], True) for row in radio)
    seen: set[str] = set()
    for line in lines:
        if not re.fullmatch(r"[A-Za-z0-9_-]+", line.key) or line.key.lower() in seen:
            raise ValueError(f"Invalid or duplicate line ID: {line.key}")
        if line.speaker not in CAST or not line.text.strip():
            raise ValueError(f"Missing voice or text for {line.key}")
        seen.add(line.key.lower())
    return lines


def model_file(name: str, digest: str) -> str:
    path = CACHE / name
    source = path if path.exists() else CACHE / (name + ".part")
    if source != path:
        with urlopen(RELEASE + name, timeout=90) as response, source.open("wb") as out:
            shutil.copyfileobj(response, out)
    with source.open("rb") as data:
        if hashlib.file_digest(data, "sha256").hexdigest() != digest:
            raise ValueError(f"Unexpected SHA-256 for {source}")
    if source != path:
        source.replace(path)
    return str(path)


def load_model() -> Kokoro:
    model = model_file(
        "kokoro-v1.0.onnx",
        "7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5",
    )
    voices = model_file(
        "voices-v1.0.bin",
        "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
    )
    options = ort.SessionOptions()
    options.intra_op_num_threads = 4
    session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])
    return Kokoro.from_session(session, voices)


def take(tts: Kokoro, line: Line, speed: float) -> Audio:
    a, b, weight, _ = CAST[line.speaker]
    text = spoken_text(line.text)
    # Cache unprocessed speech so changing the mix doesn't repeat inference.
    key = json.dumps(["v1.0", text, a, b, weight, speed]).encode()
    path = CACHE / (hashlib.sha256(key).hexdigest() + ".npy")
    if path.exists():
        samples = np.load(path, allow_pickle=False)
    else:
        # Style tables are [phoneme count, 1, 256]. Kokoro selects the row.
        style = tts.get_voice_style(a) * weight + tts.get_voice_style(b) * (1 - weight)
        samples, rate = tts.create(text, voice=style, speed=speed, lang="en-us")
        if rate != RATE:
            raise ValueError(f"Unexpected sample rate {rate}")
    if samples.dtype != np.float32 or samples.ndim != 1 or len(samples) < RATE // 5:
        raise ValueError(f"Unexpected PCM for {line.key}")
    if not np.isfinite(samples).all() or np.max(np.abs(samples)) < 0.01:
        raise ValueError(f"Invalid or silent speech for {line.key}")
    if not path.exists():
        np.save(path, samples)
    return samples


def synthesize(tts: Kokoro, line: Line) -> Audio:
    speed = DELIVERY.get(line.key, CAST[line.speaker][3])
    samples = take(tts, line, speed)
    # Very fast readings leave actors waiting in silence. Ask the model for
    # another take before applying any pitch-preserving tempo correction.
    fraction = len(samples) / (RATE * line.slot)
    if fraction < (0.56 if line.radio else 0.63) and len(line.text.split()) >= 4:
        slower = max(0.80, speed * max(0.82, fraction / 0.71))
        samples = take(tts, line, round(slower, 3))
    return samples


def encode(line: Line, samples: Audio) -> float:
    # Allow room for the cue to arrive and for a listener to take a breath.
    # Keep short replies natural. Never crop speech just to meet the deadline.
    seconds = len(samples) / RATE
    tempo = max(0.92, seconds / (line.slot - 0.45))
    filters = []
    if abs(tempo - 1) > 0.01:
        filters.append(f"atempo={tempo:.6f}")
    if line.radio:
        filters.extend([
            "highpass=f=125", "lowpass=f=8300",
            "equalizer=f=2800:t=q:w=1.2:g=1.6",
            "acompressor=threshold=0.09:ratio=3:attack=8:release=105",
        ])
    else:
        filters.append("highpass=f=65")
    filters.extend(["loudnorm=I=-17:TP=-2.5:LRA=8", f"aresample={RATE}"])
    path = CACHE / f"{line.key}.mp3"
    subprocess.run(
        [
            "ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE),
            "-ac", "1", "-i", "pipe:0", "-af", ",".join(filters),
            "-c:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", str(path),
        ],
        check=True, input=samples.astype("<f4", copy=False).tobytes(),
    )
    length = float(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path),
    ]))
    if not 0.2 <= length <= line.slot - 0.20:
        raise ValueError(f"{line.key} encoded length {length:.3f}s vs {line.slot:.3f}s cue")
    dest = OUTPUT / path.name
    if not dest.exists() or dest.read_bytes() != path.read_bytes():
        path.replace(dest)
    else:
        path.unlink()
    return length


def main() -> None:
    lines = read_lines()
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            raise FileNotFoundError(f"Add {tool} to PATH before rendering")
    CACHE.mkdir(parents=True, exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    tts = load_model()
    duration = 0.0
    for i, line in enumerate(lines, 1):
        length = encode(line, synthesize(tts, line))
        duration += length
        print(f"{i}/{len(lines)} {line.key} {line.speaker} {length:.3f}/{line.slot:.3f}s", flush=True)

    if read_lines() != lines:
        raise RuntimeError("Script changed during synthesis. Run the renderer again.")
    files = set(OUTPUT.glob("*.mp3"))
    extra = files - {OUTPUT / f"{line.key}.mp3" for line in lines}
    if extra:
        raise ValueError(f"Review obsolete clips: {sorted(p.name for p in extra)}")
    total = sum(p.stat().st_size for p in files)
    print(f"{len(files)} clips, {duration:.3f}s, {total:,} bytes")
    if total > 14_000_000:
        raise ValueError("Voice payload exceeds 14 MB")


if __name__ == "__main__":
    main()
