"""Voice Library, voice previews, and favorite voices endpoints."""

from __future__ import annotations

import asyncio
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from ..config import settings_manager
from ..database import db
from ..engines.kokoro_engine import export_audio_file, kokoro_engine

router = APIRouter(prefix="/api/voices", tags=["voices"])

PREVIEW_SAMPLES: dict[str, str] = {
    "en-us": "Hello! This is a preview of my voice in VC AI Voice Studio, running completely offline on your computer.",
    "en-gb": "Hello! This is a preview of my voice in VC AI Voice Studio, running completely offline on your computer.",
    "es": "Hola, esta es una vista previa de mi voz en VC AI Voice Studio, funcionando sin conexión.",
    "fr-fr": "Bonjour, ceci est un aperçu de ma voix dans VC AI Voice Studio, entièrement hors ligne.",
    "hi": "नमस्ते, यह वीसी एआई वॉइस स्टूडियो में मेरी आवाज़ का एक पूर्वावलोकन है।",
    "it": "Ciao, questa è un'anteprima della mia voce in VC AI Voice Studio, completamente offline.",
    "ja": "こんにちは。これはVC AIボイススタジオの音声プレビューです。",
    "pt-br": "Olá, esta é uma prévia da minha voz no VC AI Voice Studio, rodando totalmente offline.",
    "cmn": "你好，这是 VC AI 语音工作室的本地语音预览。",
}


@router.get("")
async def list_voices():
    ok, msg = kokoro_engine.is_configured()
    if not ok:
        return {"configured": False, "error": msg, "voices": []}
    try:
        voices = await asyncio.to_thread(kokoro_engine.list_voices)
        favs = set(await db.list_favorites())
        for v in voices:
            v["is_favorite"] = v["id"] in favs
        return {"configured": True, "error": None, "voices": voices}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to load voices: {exc}")


@router.post("/{voice_id}/favorite")
async def toggle_favorite(voice_id: str):
    is_fav = await db.toggle_favorite(voice_id)
    return {"voice_id": voice_id, "is_favorite": is_fav}


@router.get("/{voice_id}/preview")
async def preview_voice(voice_id: str):
    ok, msg = kokoro_engine.is_configured()
    if not ok:
        raise HTTPException(status_code=400, detail=msg)

    cache_dir = settings_manager.cache_audio_dir / "previews"
    cache_dir.mkdir(parents=True, exist_ok=True)
    cached_path = cache_dir / f"{voice_id}.wav"

    if not cached_path.is_file():
        def _gen():
            voices = {v["id"]: v for v in kokoro_engine.list_voices()}
            if voice_id not in voices:
                raise ValueError(f"Unsupported voice: {voice_id}")
            lang = voices[voice_id]["language"]
            sample_text = PREVIEW_SAMPLES.get(lang, PREVIEW_SAMPLES["en-us"])
            model = kokoro_engine.get_model()
            samples, sr = model.create(sample_text, voice=voice_id, speed=1.0, lang=lang)
            export_audio_file(samples, sr, cached_path, fmt="wav", quality="standard")

        try:
            await asyncio.to_thread(_gen)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc))
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Preview generation failed: {exc}")

    return FileResponse(path=str(cached_path), media_type="audio/wav", filename=f"{voice_id}_preview.wav")
