"""Text-to-Speech generation, progress, cancellation, export, comparison, and batch endpoints."""

from __future__ import annotations

import asyncio
import re
from pathlib import Path
from typing import Literal

import soundfile as sf
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from ..config import settings_manager
from ..engines.kokoro_engine import export_audio_file, kokoro_engine
from ..jobs import job_manager

router = APIRouter(prefix="/api/tts", tags=["tts"])


class GenerateRequest(BaseModel):
    text: str = Field(..., min_length=1)
    voice: str = "af_heart"
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    language: str | None = None
    sentence_pause: float = Field(default=0.25, ge=0.05, le=1.5)
    clause_pause: float = Field(default=0.1, ge=0.02, le=0.8)
    save_chunks: bool = True
    title: str | None = None
    project_id: str | None = None
    source: str = "tts"


class ExportRequest(BaseModel):
    job_id: str | None = None
    source_audio_path: str | None = None
    filename: str = "voice_studio_output"
    format: Literal["wav", "mp3", "flac"] = "wav"
    output_folder: str | None = None
    quality: Literal["standard", "high"] | None = None


class CompareRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    voices: list[str] = Field(..., min_length=2, max_length=6)
    speed: float = Field(default=1.0, ge=0.5, le=2.0)


class BatchItem(BaseModel):
    filename: str
    text: str = Field(..., min_length=1)


class BatchRequest(BaseModel):
    items: list[BatchItem] = Field(..., min_length=1)
    voice: str = "af_heart"
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    language: str | None = None
    format: Literal["wav", "mp3", "flac"] = "wav"
    output_folder: str | None = None


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*]+', "_", name).strip()
    return cleaned or "generated_audio"


@router.post("/generate")
async def start_generation(req: GenerateRequest):
    ok, msg = kokoro_engine.is_configured()
    if not ok:
        raise HTTPException(status_code=400, detail=msg)
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    loop = asyncio.get_running_loop()
    job = job_manager.create_job(
        text=req.text,
        voice=req.voice,
        speed=req.speed,
        language=req.language,
        sentence_pause=req.sentence_pause,
        clause_pause=req.clause_pause,
        save_chunks=req.save_chunks,
        title=req.title,
        project_id=req.project_id,
        source=req.source,
        loop=loop,
    )
    return {"job_id": job.job_id, "status": job.status}


@router.get("/jobs/{job_id}")
async def get_job_status(job_id: str):
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Generation job not found.")
    return {
        "job_id": job.job_id,
        "status": job.status,
        "current_chunk": job.current_chunk,
        "total_chunks": job.total_chunks,
        "progress": job.progress,
        "message": job.message,
        "result": job.result,
        "error": job.error,
    }


@router.post("/jobs/{job_id}/cancel")
async def cancel_job(job_id: str):
    ok = job_manager.cancel_job(job_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Generation job not found.")
    return {"job_id": job_id, "cancelled": True}


@router.get("/audio/{job_id}")
async def stream_job_audio(job_id: str):
    audio_file = settings_manager.cache_audio_dir / job_id / "output.wav"
    if not audio_file.is_file():
        raise HTTPException(status_code=404, detail="Generated audio file not found.")
    return FileResponse(path=str(audio_file), media_type="audio/wav", filename=f"{job_id}.wav")


@router.get("/audio-file")
async def stream_audio_by_path(path: str):
    target = Path(path).resolve()
    if not target.is_file():
        raise HTTPException(status_code=404, detail="Audio file not found.")
    media = "audio/mpeg" if target.suffix.lower() == ".mp3" else "audio/flac" if target.suffix.lower() == ".flac" else "audio/wav"
    return FileResponse(path=str(target), media_type=media, filename=target.name)


@router.get("/chunks/{job_id}/{chunk_index}")
async def download_chunk_audio(job_id: str, chunk_index: int):
    chunk_file = settings_manager.cache_audio_dir / job_id / "chunks" / f"chunk_{chunk_index + 1:03d}.wav"
    if not chunk_file.is_file():
        raise HTTPException(status_code=404, detail="Chunk audio file not found.")
    return FileResponse(
        path=str(chunk_file),
        media_type="audio/wav",
        filename=f"chunk_{chunk_index + 1:03d}.wav",
    )


@router.post("/export")
async def export_audio(req: ExportRequest):
    if req.job_id:
        source = settings_manager.cache_audio_dir / req.job_id / "output.wav"
    elif req.source_audio_path:
        source = Path(req.source_audio_path)
    else:
        raise HTTPException(status_code=400, detail="Either job_id or source_audio_path is required.")

    if not source.is_file():
        raise HTTPException(status_code=404, detail=f"Source audio file not found: {source}")

    out_dir = Path(req.output_folder or settings_manager.settings.audio_output_folder)
    out_dir.mkdir(parents=True, exist_ok=True)
    safe_name = _safe_filename(req.filename)
    if safe_name.lower().endswith(f".{req.format}"):
        safe_name = safe_name[: -(len(req.format) + 1)]
    dest = out_dir / f"{safe_name}.{req.format}"

    # Avoid overwriting silently by appending counter if file exists
    counter = 1
    while dest.exists():
        dest = out_dir / f"{safe_name}_{counter}.{req.format}"
        counter += 1

    samples, sr = sf.read(str(source), dtype="float32")
    quality = req.quality or settings_manager.settings.audio_quality
    try:
        exported = export_audio_file(samples, sr, dest, fmt=req.format, quality=quality)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Audio export failed: {exc}")

    return {"exported_path": str(exported), "filename": exported.name, "format": req.format}


@router.post("/compare")
async def compare_voices(req: CompareRequest):
    ok, msg = kokoro_engine.is_configured()
    if not ok:
        raise HTTPException(status_code=400, detail=msg)

    def _run_compare():
        results = []
        for vid in req.voices:
            res = kokoro_engine.synthesize(
                text=req.text,
                voice=vid,
                speed=req.speed,
                save_chunks=False,
            )
            results.append(
                {
                    "voice_id": vid,
                    "job_id": res["job_id"],
                    "duration_seconds": res["duration_seconds"],
                    "waveform": res["waveform"],
                }
            )
        return results

    try:
        items = await asyncio.to_thread(_run_compare)
        return {"comparisons": items}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/batch")
async def batch_generate(req: BatchRequest):
    ok, msg = kokoro_engine.is_configured()
    if not ok:
        raise HTTPException(status_code=400, detail=msg)

    out_dir = Path(req.output_folder or settings_manager.settings.audio_output_folder)
    out_dir.mkdir(parents=True, exist_ok=True)
    quality = settings_manager.settings.audio_quality

    def _run_batch():
        results = []
        for item in req.items:
            try:
                res = kokoro_engine.synthesize(
                    text=item.text,
                    voice=req.voice,
                    speed=req.speed,
                    language=req.language,
                    save_chunks=False,
                )
                stem = _safe_filename(Path(item.filename).stem)
                dest = out_dir / f"{stem}.{req.format}"
                counter = 1
                while dest.exists():
                    dest = out_dir / f"{stem}_{counter}.{req.format}"
                    counter += 1
                samples, sr = sf.read(res["audio_path"], dtype="float32")
                export_audio_file(samples, sr, dest, fmt=req.format, quality=quality)
                results.append(
                    {
                        "filename": item.filename,
                        "status": "completed",
                        "exported_path": str(dest),
                        "duration_seconds": res["duration_seconds"],
                        "job_id": res["job_id"],
                    }
                )
            except Exception as exc:
                results.append(
                    {
                        "filename": item.filename,
                        "status": "error",
                        "error": str(exc),
                    }
                )
        return results

    results = await asyncio.to_thread(_run_batch)
    return {"results": results, "output_folder": str(out_dir)}
