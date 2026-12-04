"""Prompt-to-Speech and Text Enhancement endpoints powered by local Ollama."""

from __future__ import annotations

import asyncio
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..engines.kokoro_engine import kokoro_engine
from ..engines.ollama_engine import ENHANCE_PROMPTS, ollama_engine

router = APIRouter(prefix="/api/prompt", tags=["prompt"])


class InterpretRequest(BaseModel):
    prompt: str = Field(..., min_length=3)
    model: str | None = None


class EnhanceRequest(BaseModel):
    text: str = Field(..., min_length=1)
    mode: str = "natural"
    model: str | None = None


@router.post("/interpret")
async def interpret_prompt(req: InterpretRequest):
    ok, msg = kokoro_engine.is_configured()
    if not ok:
        raise HTTPException(status_code=400, detail=msg)

    status = await ollama_engine.check_status()
    if not status["running"]:
        raise HTTPException(status_code=503, detail=status["error"])

    try:
        voices = await asyncio.to_thread(kokoro_engine.list_voices)
        recommendation = await ollama_engine.interpret_voice_prompt(
            prompt=req.prompt,
            available_voices=voices,
            model_name=req.model,
        )
        return recommendation
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Ollama interpretation failed: {exc}")


@router.post("/enhance")
async def enhance_text(req: EnhanceRequest):
    if req.mode not in ENHANCE_PROMPTS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid enhancement mode '{req.mode}'. Supported: {list(ENHANCE_PROMPTS.keys())}",
        )

    status = await ollama_engine.check_status()
    if not status["running"]:
        raise HTTPException(status_code=503, detail=status["error"])

    try:
        return await ollama_engine.enhance_text(
            text=req.text,
            mode=req.mode,
            model_name=req.model,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Text enhancement failed: {exc}")
