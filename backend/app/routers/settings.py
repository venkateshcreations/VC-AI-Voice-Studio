"""Local settings endpoints."""

from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

from ..config import settings_manager

router = APIRouter(prefix="/api/settings", tags=["settings"])


class SettingsPatch(BaseModel):
    default_voice: str | None = None
    default_language: str | None = None
    default_output_format: str | None = None
    audio_output_folder: str | None = None
    default_playback_speed: float | None = None
    theme: str | None = None
    python_environment: str | None = None
    kokoro_model_path: str | None = None
    kokoro_voices_path: str | None = None
    ollama_endpoint: str | None = None
    ollama_model: str | None = None
    whisper_model_size: str | None = None
    hardware_acceleration: str | None = None
    audio_quality: str | None = None
    launch_minimized: bool | None = None
    auto_save_history: bool | None = None


@router.get("")
async def get_settings():
    return settings_manager.settings.model_dump()


@router.patch("")
async def update_settings(patch: SettingsPatch):
    updated = settings_manager.update(patch.model_dump())
    return updated.model_dump()
