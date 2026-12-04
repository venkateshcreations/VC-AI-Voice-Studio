# Architecture — VC - AI Voice Studio

## Overview
VC - AI Voice Studio uses a modular two-process desktop architecture:

1. **Electron + React + TypeScript Frontend (`electron/`, `frontend/`)**
   - Renders the studio UI (Dashboard, Text to Speech, Prompt to Speech, Voice Library, Projects, History, Model Manager, Settings, About).
   - Manages native Windows file/folder dialogs via IPC (`electron/preload.js`).
   - Automatically spawns and terminates the local Python backend (`electron/main.js`) on `127.0.0.1:<free_port>`.

2. **Local Python FastAPI Engine (`backend/app/`)**
   - **KokoroEngine (`app/engines/kokoro_engine.py`)**: Lazy-loaded singleton around `kokoro_onnx.Kokoro`. Splits long inputs into paragraph-preserving chunks (`split_text_into_chunks`), synthesizes each chunk on background worker threads (`app/jobs.py`) with cancellation support, computes waveform peaks, and exports WAV/FLAC (`soundfile`) or MP3 (`av` / `libmp3lame`).
   - **OllamaEngine (`app/engines/ollama_engine.py`)**: Async `httpx` client communicating with local Ollama (`http://127.0.0.1:11434`) for Prompt-to-Speech voice matching and script enhancement.
   - **WhisperEngine (`app/engines/whisper_engine.py`)**: Optional lazy-loaded `faster-whisper` transcription module.
   - **Database (`app/database.py`)**: Local SQLite (`aiosqlite`) storing Projects, History, and Favorite Voices in `%APPDATA%\VC-AI-Voice-Studio\studio.db`.
   - **Settings (`app/config.py`)**: Persists user preferences locally in `%APPDATA%\VC-AI-Voice-Studio\settings.json`.
