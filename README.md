# VC - AI Voice Studio

**Your Private AI Voice Generation Studio.**

VC - AI Voice Studio is a free, open-source, 100% offline-first Windows desktop application for converting text into natural speech, matching voices from natural-language prompts, auditioning local voices, and exporting high-quality audio.

- **Website**: https://venkateshcreations.github.io/VC-AI-Voice-Studio/
- **Repository**: https://github.com/venkateshcreations/VC-AI-Voice-Studio
- **Releases (Windows Installer)**: https://github.com/venkateshcreations/VC-AI-Voice-Studio/releases

![VC - AI Voice Studio Dashboard](webpage/images/dashboard.png)

## Key Features
- **100% Local & Private**: No cloud servers, no accounts, no API keys, no telemetry, no usage limits.
- **Kokoro ONNX Text-to-Speech**: Fast local synthesis across all 54 Kokoro v1.0 voices with paragraph-preserving automatic chunking for unlimited text lengths and 8 studio presets.
- **Prompt-to-Speech (via Local Ollama)**: Describe a narrator style in plain English and let Ollama recommend the closest supported Kokoro voice and pacing—with honest capability notes.
- **Ollama Text Enhancement**: Rewrite scripts for narration, YouTube, audiobooks, grammar, or punctuation with a side-by-side preview (never overwrites original text without approval).
- **Voice Library & Comparison**: Filter by accent/gender, favorite voices, preview samples, and compare multiple voices side-by-side.
- **Professional Audio Player & Export**: Interactive waveform seek, speed/volume controls, individual chunk export, and export to **WAV**, **MP3**, and **FLAC** (`Documents/LocalAIStudio/GeneratedAudio/`).
- **Batch TXT & Whisper Integration**: Batch-generate audio from multiple `.txt` files, or transcribe audio into the editor using local `faster-whisper`.
- **Projects & History**: Local SQLite persistence for saved projects and generation history.
- **Dark & Light Themes**: One-click theme switching with Adobe-inspired eye-friendly typography.

## Installation & Setup

### Prerequisites
- Python 3.11+ (`pip install -r backend/requirements.txt`)
- Node.js 20+
- Kokoro ONNX model files (`kokoro-v1.0.onnx` and `voices-v1.0.bin`) placed in `%USERPROFILE%\.cache\kokoro-onnx\` (or configured in **Model Manager**).
- Optional: [Ollama](https://ollama.com/) running locally for Prompt-to-Speech and Text Enhancement.

### Development Mode
```powershell
git clone https://github.com/venkateshcreations/VC-AI-Voice-Studio.git
cd VC-AI-Voice-Studio
pip install -r backend/requirements.txt
npm install
npm --prefix frontend install
npm run dev
```

### Building the Windows Installer
See [docs/BUILD_WINDOWS.md](docs/BUILD_WINDOWS.md) for full instructions on bundling the Python engine with PyInstaller and building the NSIS installer with `electron-builder`.

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Models & Licenses](docs/MODELS_AND_LICENSES.md)
- [Windows Build Guide](docs/BUILD_WINDOWS.md)

## Creator
Created by **Venkatesh Ammireddy** — *Creative UX Director · AI-Native UX Architect · Design Director*  
Portfolio: https://venkateshcreations.github.io/portfolio/

## License
MIT License — see [LICENSE](LICENSE).
