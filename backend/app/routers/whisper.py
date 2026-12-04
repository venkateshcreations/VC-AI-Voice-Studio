"""Optional Whisper speech-to-text transcription endpoint."""

from __future__ import annotations

import asyncio
import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from ..config import settings_manager
from ..engines.whisper_engine import whisper_engine

router = APIRouter(prefix="/api/whisper", tags=["whisper"])


class TranscribePathRequest(BaseModel):
    file_path: str
    model_size: str | None = None
    language: str | None = None


@router.post("/transcribe-path")
async def transcribe_local_path(req: TranscribePathRequest):
    try:
        return await asyncio.to_thread(
            whisper_engine.transcribe,
            req.file_path,
            req.model_size,
            req.language,
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}")


@router.post("/transcribe-upload")
async def transcribe_upload(
    file: UploadFile = File(...),
    model_size: str | None = Form(None),
    language: str | None = Form(None),
):
    tmp_dir = settings_manager.cache_audio_dir / "whisper_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    suffix = Path(file.filename or "audio.wav").suffix or ".wav"
    tmp_path = tmp_dir / f"{uuid.uuid4()}{suffix}"

    try:
        with tmp_path.open("wb") as f:
            shutil.copyfileobj(file.file, f)
        result = await asyncio.to_thread(
            whisper_engine.transcribe,
            tmp_path,
            model_size,
            language,
        )
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}")
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
