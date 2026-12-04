"""Model Manager endpoints: inspect Kokoro, Whisper, Ollama, dependencies, and hardware."""

from __future__ import annotations

import asyncio
import importlib.util
from pathlib import Path

import onnxruntime as ort
from fastapi import APIRouter

from ..config import detect_default_kokoro_paths, settings_manager
from ..engines.kokoro_engine import kokoro_engine
from ..engines.ollama_engine import ollama_engine
from ..engines.whisper_engine import whisper_engine

router = APIRouter(prefix="/api/models", tags=["models"])


def _check_pkg(name: str) -> bool:
    return importlib.util.find_spec(name) is not None


@router.get("/status")
async def get_models_status():
    s = settings_manager.settings
    kokoro_ok, kokoro_msg = kokoro_engine.is_configured()
    model_path = Path(s.kokoro_model_path) if s.kokoro_model_path else None
    voices_path = Path(s.kokoro_voices_path) if s.kokoro_voices_path else None

    voices_count = 0
    if kokoro_ok:
        try:
            voices_count = len(await asyncio.to_thread(kokoro_engine.list_voices))
        except Exception:
            voices_count = 0

    ollama_status = await ollama_engine.check_status(s.ollama_endpoint)
    whisper_ok, whisper_msg = whisper_engine.is_available()
    providers = ort.get_available_providers()
    has_gpu = any(p in providers for p in ("CUDAExecutionProvider", "DmlExecutionProvider"))

    dependencies = {
        "kokoro_onnx": _check_pkg("kokoro_onnx"),
        "onnxruntime": _check_pkg("onnxruntime"),
        "soundfile": _check_pkg("soundfile"),
        "av_mp3": _check_pkg("av"),
        "faster_whisper": _check_pkg("faster_whisper"),
        "httpx": _check_pkg("httpx"),
        "phonemizer": _check_pkg("phonemizer"),
    }

    warnings = []
    if not kokoro_ok:
        warnings.append(kokoro_msg)
    if not dependencies["av_mp3"]:
        warnings.append("PyAV (av) is missing — MP3 export will be unavailable (WAV/FLAC still work).")
    if not ollama_status["running"]:
        warnings.append("Ollama is not running. Standard Kokoro TTS works normally, but Prompt-to-Speech and Text Enhancement require Ollama.")

    return {
        "kokoro": {
            "ready": kokoro_ok,
            "message": kokoro_msg,
            "model_path": s.kokoro_model_path,
            "model_size_mb": round(model_path.stat().st_size / (1024 * 1024), 1)
            if model_path and model_path.is_file()
            else 0,
            "voices_path": s.kokoro_voices_path,
            "voices_size_mb": round(voices_path.stat().st_size / (1024 * 1024), 1)
            if voices_path and voices_path.is_file()
            else 0,
            "voices_count": voices_count,
            "loaded_in_memory": kokoro_engine._model is not None,
        },
        "ollama": ollama_status,
        "whisper": {
            "available": whisper_ok,
            "message": whisper_msg,
            "model_size": s.whisper_model_size,
        },
        "hardware": {
            "onnx_providers": providers,
            "gpu_available": has_gpu,
            "mode": "GPU" if has_gpu and s.hardware_acceleration == "auto" else "CPU",
        },
        "dependencies": dependencies,
        "warnings": warnings,
    }


@router.post("/auto-detect")
async def auto_detect_models():
    model_path, voices_path = detect_default_kokoro_paths()
    patch = {}
    if model_path:
        patch["kokoro_model_path"] = model_path
    if voices_path:
        patch["kokoro_voices_path"] = voices_path
    if patch:
        settings_manager.update(patch)
        kokoro_engine.unload()
    return {
        "found_model": model_path,
        "found_voices": voices_path,
        "settings": settings_manager.settings.model_dump(),
    }


@router.post("/unload")
async def unload_models():
    kokoro_engine.unload()
    whisper_engine.unload()
    return {"unloaded": True}
