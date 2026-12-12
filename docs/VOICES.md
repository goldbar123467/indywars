# Circle City voices

The game plays pre-rendered MP3s from `public/voices/`. Each [story line](../src/story/scenes.json) uses its scene ID plus a hyphen and zero-based line index. Each [radio segment](../src/universe/broadcasts.json) uses its broadcast ID. Regenerate affected clips whenever text, speakers or line order change.

The [cast definitions](../tools/voices/cast.py) blend pairs of American English voice styles and set speaking rates for fictional characters. The inputs are original game dialogue and numeric style vectors. No reference recordings, cloned speakers or excerpts from other productions are used. Only the resulting audio ships with the game. Model files, voice vectors and Python dependencies stay on the build machine.

The 2026-12-11 render spans 15 scenes and five stations. Ten distinct profiles speak in the script. The passenger profile is reserved for future dialogue. All 143 encoded clips fit their authored cues, with a minimum margin of approximately 0.44 seconds before network and decoding time.

| Source | Clips | Encoded seconds | Bytes |
| --- | ---: | ---: | ---: |
| Story | 93 | 302.85 | 3,732,540 |
| Radio and ads | 50 | 254.67 | 3,108,568 |
| Total | 143 | 557.52 | 6,841,108 |

## Rebuilding the dialogue

From the repository root, use uv with Python 3.12, FFmpeg with libmp3lame and ffprobe on PATH. The original render used Windows x64, Python 3.12.14, a Ryzen 5 7600X and FFmpeg 9.0.1. The normal Vite build only needs the checked-in clips.

```sh
uv run --no-project tools/voices/render.py
node src/cinema/envelopes.mjs
```

The [renderer](../tools/voices/render.py) declares its Python dependencies inline. It downloads the two artifacts below on first use, verifies their hashes, runs ONNX inference on the CPU and caches raw takes in ignored `.cache/voices/`. All dialogue remains local. Use an empty cache when changing the inference stack. Different inference or encoder builds may produce different bytes.

The renderer uses original caption word counts for the cue length in seconds, `max(2.5, 0.9 + 0.435 × words)`. Pronunciation changes affect audio only. Short readings can get a slower second take. Pitch-preserving tempo adjustment fits longer speech without cutting the ending. The encoder targets −17 LUFS and −2.5 dBTP, with extra EQ and compression for radio. The output is mono MP3 at 24 kHz and 96 kb/s. Each clip must end at least 200 ms before its cue expires. Short replies leave a reaction beat. The second command updates the cinema team's jaw animation from the final story audio.

## Playback

The [Voices service](../src/voices/index.ts) shares the game's native Web Audio context. Call `unlock()` from a user gesture and `play(id, volume, elapsedSeconds)` once per line. Pass the final gain including the master and applicable radio controls. The optional third argument defaults to zero and lets a paused scene resume at the current cue time. Call `stop()` on interruption. A new line also cancels the previous one.

Fetching a single clip from `VITE_ASSET_BASE/voices/` at cue time keeps speech out of the initial download. A slow first request can delay the start. Missing audio, blocked playback and stale decode results leave the game's subtitle timing intact. Browser-installed voices vary by device, so playback stays silent when recorded speech is unavailable.

## Sources and terms

Reviewed 2026-12-11.

- Hexgrad publishes [Kokoro-82M v1.0](https://huggingface.co/hexgrad/Kokoro-82M) and its [voice inventory](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) under the repository's [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). The model card describes commercial deployments and credits training sources including Koniwa `tnc` (CC BY 3.0) and SIWIS (CC BY 4.0). Those disclosures come from the publisher. They do not establish individual speaker consent or grant likeness rights.
- The [thewh1teagle model-files-v1.0 release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) packages the full-precision [taylorchu v0.2.0 ONNX export](https://github.com/taylorchu/kokoro-onnx/releases/tag/v0.2.0) and the style archive. The [exporter](https://github.com/taylorchu/kokoro-onnx/blob/v0.2.0/LICENSE) and [kokoro-onnx 0.6.1](https://pypi.org/project/kokoro-onnx/0.6.1/) use the [MIT license](https://github.com/thewh1teagle/kokoro-onnx/blob/main/LICENSE).
- The reviewed terms contain no separate distribution restriction or attribution requirement for synthesized readings of original text. They also provide no CC0 dedication for the output. If distributing model files or inference software, review their redistribution and notice terms separately.

## Local model inputs

SHA-256 values measured with PowerShell `Get-FileHash -Algorithm SHA256` on the downloaded files in `.cache/voices/`. The inspected archive contains 54 styles, including all 20 American English styles. The release description lists only 26.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| [kokoro-v1.0.onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx) | 325,532,387 | `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5` |
| [voices-v1.0.bin](https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin) | 28,214,398 | `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d` |
