"""Projects and Audio History endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..database import db

router = APIRouter(prefix="/api", tags=["projects"])


class ProjectCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    text: str = ""
    voice_id: str = "af_heart"
    language: str = "en-us"
    speed: float = 1.0
    sentence_pause: float = 0.25
    clause_pause: float = 0.1
    preset: str | None = None
    audio_path: str | None = None
    duration_seconds: float | None = None


class ProjectUpdate(BaseModel):
    title: str | None = None
    text: str | None = None
    voice_id: str | None = None
    language: str | None = None
    speed: float | None = None
    sentence_pause: float | None = None
    clause_pause: float | None = None
    preset: str | None = None
    audio_path: str | None = None
    duration_seconds: float | None = None


@router.get("/projects")
async def list_projects():
    return {"projects": await db.list_projects()}


@router.post("/projects")
async def create_project(req: ProjectCreate):
    return await db.create_project(req.model_dump())


@router.get("/projects/{project_id}")
async def get_project(project_id: str):
    proj = await db.get_project(project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    return proj


@router.patch("/projects/{project_id}")
async def update_project(project_id: str, req: ProjectUpdate):
    proj = await db.update_project(project_id, req.model_dump())
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    return proj


@router.delete("/projects/{project_id}")
async def delete_project(project_id: str):
    deleted = await db.delete_project(project_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Project not found.")
    return {"deleted": True}


@router.get("/history")
async def list_history(limit: int = 100):
    return {"history": await db.list_history(limit=limit)}


@router.delete("/history/{history_id}")
async def delete_history(history_id: str):
    deleted = await db.delete_history(history_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="History item not found.")
    return {"deleted": True}


@router.delete("/history")
async def clear_history():
    await db.clear_history()
    return {"cleared": True}
