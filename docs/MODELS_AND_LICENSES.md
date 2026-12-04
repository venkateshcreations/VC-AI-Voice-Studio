# Models & Licenses Audit

VC - AI Voice Studio keeps model weights separate from the application installer so users download and manage models transparently according to each model's license.

## Application Code
- **VC - AI Voice Studio**: MIT License (`LICENSE`).

## AI Models (External / User-Managed)
- **Kokoro v1.0 ONNX (`kokoro-v1.0.onnx`, `voices-v1.0.bin`)**: Apache-2.0 License (via `hexgrad/Kokoro-82M` / `thewh1teagle/kokoro-onnx`).
  - Supports 54 voices across American English (`af_*`, `am_*`), British English (`bf_*`, `bm_*`), Spanish (`ef_*`, `em_*`), French (`ff_*`), Hindi (`hf_*`, `hm_*`), Italian (`if_*`, `im_*`), Japanese (`jf_*`, `jm_*`), Brazilian Portuguese (`pf_*`, `pm_*`), and Mandarin Chinese (`zf_*`, `zm_*`).
  - Does **not** support arbitrary voice cloning or arbitrary emotion synthesis.
- **Ollama Models** (e.g., `qwen3:4b`, `gemma3:4b`, `llama3.2:1b`): Governed by each model's respective open-weight license (Apache-2.0, Gemma Terms, Llama Community License, etc.).
- **Faster-Whisper / Whisper**: MIT License.

## Core Python & Node Dependencies
- `fastapi`, `pydantic`, `uvicorn`, `httpx`, `aiosqlite`, `soundfile`, `numpy`, `kokoro-onnx`, `onnxruntime`, `faster-whisper`, `av` (PyAV — LGPL/BSD-compatible wheels; `libmp3lame` LGPL).
- `react`, `react-dom`, `lucide-react`, `vite`, `electron`, `electron-builder` (MIT).
