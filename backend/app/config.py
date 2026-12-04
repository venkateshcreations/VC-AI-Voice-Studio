"""Local configuration and settings persistence for VC - AI Voice Studio."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Literal
from pydantic import BaseModel, Field


def get_app_data_dir() -> Path:
    """Return the local application data directory (never cloud-synced)."""
    override = os.environ.get("VC_VOICE_STUDIO_DATA_DIR")
    if override:
        app_dir = Path(override)
        app_dir.mkdir(parents=True, exist_ok=True)
        return app_dir

    if sys.platform == "win32":
        base = Path(os.environ.get("APPDATA", Path.home() / "AppData" / "Roaming"))
    else:
        base = Path.home() / ".config"
    app_dir = base / "VC-AI-Voice-Studio"
    try:
        app_dir.mkdir(parents=True, exist_ok=True)
        return app_dir
    except PermissionError:
        fallback = Path.cwd() / ".vc_studio_data"
        fallback.mkdir(parents=True, exist_ok=True)
        return fallback


def get_default_output_dir() -> Path:
    """Return default audio output directory: Documents/LocalAIStudio/GeneratedAudio."""
    out_dir = Path.home() / "Documents" / "LocalAIStudio" / "GeneratedAudio"
    try:
        out_dir.mkdir(parents=True, exist_ok=True)
        return out_dir
    except PermissionError:
        fallback = get_app_data_dir() / "GeneratedAudio"
        fallback.mkdir(parents=True, exist_ok=True)
        return fallback


def detect_default_kokoro_paths() -> tuple[str, str]:
    """Auto-detect installed Kokoro ONNX model and voices binary in standard local caches."""
    candidates = [
        Path.home() / ".cache" / "kokoro-onnx",
        get_app_data_dir() / "models" / "kokoro",
        Path.cwd() / "models" / "kokoro",
    ]
    model_names = ["kokoro-v1.0.onnx", "kokoro-v0_19.onnx", "kokoro.onnx"]
    voices_names = ["voices-v1.0.bin", "voices.bin", "voices.json"]

    found_model = ""
    found_voices = ""

    for folder in candidates:
        if not folder.exists():
            continue
        if not found_model:
            for name in model_names:
                p = folder / name
                if p.is_file():
                    found_model = str(p)
                    break
        if not found_voices:
            for name in voices_names:
                p = folder / name
                if p.is_file():
                    found_voices = str(p)
                    break
        if found_model and found_voices:
            break

    return found_model, found_voices


class AppSettings(BaseModel):
    """User-configurable local settings."""

    default_voice: str = "af_heart"
    default_language: str = "en-us"
    default_output_format: Literal["wav", "mp3", "flac"] = "wav"
    audio_output_folder: str = Field(default_factory=lambda: str(get_default_output_dir()))
    default_playback_speed: float = Field(default=1.0, ge=0.5, le=2.0)
    theme: Literal["dark", "light"] = "dark"
    python_environment: str = Field(default_factory=lambda: sys.executable)
    kokoro_model_path: str = ""
    kokoro_voices_path: str = ""
    ollama_endpoint: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen3:4b"
    whisper_model_size: str = "base"
    hardware_acceleration: Literal["auto", "cpu"] = "auto"
    audio_quality: Literal["standard", "high"] = "high"
    launch_minimized: bool = False
    auto_save_history: bool = True


class SettingsManager:
    """Loads and saves AppSettings to local JSON storage."""

    def __init__(self, settings_path: Path | None = None) -> None:
        self.app_data_dir = get_app_data_dir()
        self.settings_path = settings_path or (self.app_data_dir / "settings.json")
        self.db_path = self.app_data_dir / "studio.db"
        self.cache_audio_dir = self.app_data_dir / "audio_cache"
        self.cache_audio_dir.mkdir(parents=True, exist_ok=True)
        self._settings = self._load()

    def _load(self) -> AppSettings:
        detected_model, detected_voices = detect_default_kokoro_paths()
        if self.settings_path.is_file():
            try:
                raw = json.loads(self.settings_path.read_text(encoding="utf-8"))
                settings = AppSettings(**raw)
            except Exception:
                settings = AppSettings()
        else:
            settings = AppSettings()

        changed = False
        if not settings.kokoro_model_path and detected_model:
            settings.kokoro_model_path = detected_model
            changed = True
        if not settings.kokoro_voices_path and detected_voices:
            settings.kokoro_voices_path = detected_voices
            changed = True
        if not settings.audio_output_folder:
            settings.audio_output_folder = str(get_default_output_dir())
            changed = True

        if changed or not self.settings_path.is_file():
            self.save(settings)
        return settings

    @property
    def settings(self) -> AppSettings:
        return self._settings

    def save(self, new_settings: AppSettings) -> AppSettings:
        Path(new_settings.audio_output_folder).mkdir(parents=True, exist_ok=True)
        self.settings_path.write_text(
            new_settings.model_dump_json(indent=2), encoding="utf-8"
        )
        self._settings = new_settings
        return self._settings

    def update(self, patch: dict) -> AppSettings:
        merged = self._settings.model_dump()
        merged.update({k: v for k, v in patch.items() if v is not None})
        return self.save(AppSettings(**merged))


settings_manager = SettingsManager()
