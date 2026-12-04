"""Main FastAPI application entry point for VC - AI Voice Studio."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import db
from .routers import models, projects, prompt, settings, tts, voices, whisper


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.init()
    yield


app = FastAPI(
    title="VC - AI Voice Studio Local Engine",
    version="1.0.0",
    description="100% local, offline-first TTS & Voice AI engine.",
    lifespan=lifespan,
)

# Restrict CORS to local desktop frontend origins only
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "app://.",
        "file://",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(tts.router)
app.include_router(voices.router)
app.include_router(prompt.router)
app.include_router(projects.router)
app.include_router(models.router)
app.include_router(settings.router)
app.include_router(whisper.router)


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "app": "VC - AI Voice Studio", "version": "1.0.0"}
