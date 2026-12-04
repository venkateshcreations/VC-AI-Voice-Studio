"""Local SQLite database for projects, audio generation history, and favorite voices."""

from __future__ import annotations

import json
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .config import settings_manager


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Database:
    """Thread-safe SQLite store for VC - AI Voice Studio."""

    def __init__(self, db_path: Path | None = None) -> None:
        self.db_path = db_path or settings_manager.db_path
        self._lock = threading.Lock()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    async def init(self) -> None:
        with self._lock, self._connect() as db:
            db.execute(
                """
                CREATE TABLE IF NOT EXISTS projects (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    text TEXT NOT NULL,
                    voice_id TEXT NOT NULL,
                    language TEXT NOT NULL DEFAULT 'en-us',
                    speed REAL NOT NULL DEFAULT 1.0,
                    sentence_pause REAL NOT NULL DEFAULT 0.25,
                    clause_pause REAL NOT NULL DEFAULT 0.1,
                    preset TEXT,
                    audio_path TEXT,
                    duration_seconds REAL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            db.execute(
                """
                CREATE TABLE IF NOT EXISTS history (
                    id TEXT PRIMARY KEY,
                    project_id TEXT,
                    title TEXT NOT NULL,
                    text_preview TEXT NOT NULL,
                    full_text TEXT NOT NULL,
                    voice_id TEXT NOT NULL,
                    language TEXT NOT NULL,
                    speed REAL NOT NULL,
                    audio_path TEXT NOT NULL,
                    chunks_json TEXT,
                    duration_seconds REAL NOT NULL,
                    format TEXT NOT NULL DEFAULT 'wav',
                    source TEXT NOT NULL DEFAULT 'tts',
                    created_at TEXT NOT NULL
                )
                """
            )
            db.execute(
                """
                CREATE TABLE IF NOT EXISTS favorite_voices (
                    voice_id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL
                )
                """
            )
            db.commit()

    # --- Projects ---

    async def list_projects(self) -> list[dict[str, Any]]:
        with self._lock, self._connect() as db:
            rows = db.execute("SELECT * FROM projects ORDER BY updated_at DESC").fetchall()
            return [dict(r) for r in rows]

    async def get_project(self, project_id: str) -> dict[str, Any] | None:
        with self._lock, self._connect() as db:
            row = db.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
            return dict(row) if row else None

    async def create_project(self, data: dict[str, Any]) -> dict[str, Any]:
        pid = data.get("id") or str(uuid.uuid4())
        now = _utc_now()
        record = {
            "id": pid,
            "title": data["title"],
            "text": data["text"],
            "voice_id": data["voice_id"],
            "language": data.get("language", "en-us"),
            "speed": float(data.get("speed", 1.0)),
            "sentence_pause": float(data.get("sentence_pause", 0.25)),
            "clause_pause": float(data.get("clause_pause", 0.1)),
            "preset": data.get("preset"),
            "audio_path": data.get("audio_path"),
            "duration_seconds": data.get("duration_seconds"),
            "created_at": now,
            "updated_at": now,
        }
        with self._lock, self._connect() as db:
            db.execute(
                """
                INSERT INTO projects (
                    id, title, text, voice_id, language, speed,
                    sentence_pause, clause_pause, preset, audio_path,
                    duration_seconds, created_at, updated_at
                ) VALUES (
                    :id, :title, :text, :voice_id, :language, :speed,
                    :sentence_pause, :clause_pause, :preset, :audio_path,
                    :duration_seconds, :created_at, :updated_at
                )
                """,
                record,
            )
            db.commit()
        return record

    async def update_project(self, project_id: str, patch: dict[str, Any]) -> dict[str, Any] | None:
        existing = await self.get_project(project_id)
        if not existing:
            return None
        allowed = {
            "title", "text", "voice_id", "language", "speed",
            "sentence_pause", "clause_pause", "preset", "audio_path", "duration_seconds"
        }
        updates = {k: v for k, v in patch.items() if k in allowed and v is not None}
        updates["updated_at"] = _utc_now()
        set_clause = ", ".join(f"{k} = :{k}" for k in updates)
        updates["id"] = project_id
        with self._lock, self._connect() as db:
            db.execute(f"UPDATE projects SET {set_clause} WHERE id = :id", updates)
            db.commit()
        return await self.get_project(project_id)

    async def delete_project(self, project_id: str) -> bool:
        with self._lock, self._connect() as db:
            cursor = db.execute("DELETE FROM projects WHERE id = ?", (project_id,))
            db.commit()
            return cursor.rowcount > 0

    # --- History ---

    async def list_history(self, limit: int = 100) -> list[dict[str, Any]]:
        with self._lock, self._connect() as db:
            rows = db.execute(
                "SELECT * FROM history ORDER BY created_at DESC LIMIT ?", (limit,)
            ).fetchall()
            result = []
            for r in rows:
                item = dict(r)
                item["chunks"] = json.loads(item.pop("chunks_json") or "[]")
                result.append(item)
            return result

    async def add_history(self, data: dict[str, Any]) -> dict[str, Any]:
        hid = data.get("id") or str(uuid.uuid4())
        now = _utc_now()
        chunks = data.get("chunks") or []
        full_text = data["full_text"]
        preview = full_text[:160] + ("..." if len(full_text) > 160 else "")
        record = {
            "id": hid,
            "project_id": data.get("project_id"),
            "title": data.get("title") or (full_text[:40].strip() or "Untitled Audio"),
            "text_preview": preview,
            "full_text": full_text,
            "voice_id": data["voice_id"],
            "language": data.get("language", "en-us"),
            "speed": float(data.get("speed", 1.0)),
            "audio_path": data["audio_path"],
            "chunks_json": json.dumps(chunks),
            "duration_seconds": float(data.get("duration_seconds", 0.0)),
            "format": data.get("format", "wav"),
            "source": data.get("source", "tts"),
            "created_at": now,
        }
        with self._lock, self._connect() as db:
            db.execute(
                """
                INSERT INTO history (
                    id, project_id, title, text_preview, full_text, voice_id,
                    language, speed, audio_path, chunks_json, duration_seconds,
                    format, source, created_at
                ) VALUES (
                    :id, :project_id, :title, :text_preview, :full_text, :voice_id,
                    :language, :speed, :audio_path, :chunks_json, :duration_seconds,
                    :format, :source, :created_at
                )
                """,
                record,
            )
            db.commit()
        record["chunks"] = chunks
        record.pop("chunks_json", None)
        return record

    async def delete_history(self, history_id: str) -> bool:
        with self._lock, self._connect() as db:
            cursor = db.execute("DELETE FROM history WHERE id = ?", (history_id,))
            db.commit()
            return cursor.rowcount > 0

    async def clear_history(self) -> None:
        with self._lock, self._connect() as db:
            db.execute("DELETE FROM history")
            db.commit()

    # --- Favorites ---

    async def list_favorites(self) -> list[str]:
        with self._lock, self._connect() as db:
            rows = db.execute(
                "SELECT voice_id FROM favorite_voices ORDER BY created_at DESC"
            ).fetchall()
            return [r[0] for r in rows]

    async def toggle_favorite(self, voice_id: str) -> bool:
        with self._lock, self._connect() as db:
            exists = db.execute(
                "SELECT 1 FROM favorite_voices WHERE voice_id = ?", (voice_id,)
            ).fetchone()
            if exists:
                db.execute("DELETE FROM favorite_voices WHERE voice_id = ?", (voice_id,))
                db.commit()
                return False
            else:
                db.execute(
                    "INSERT INTO favorite_voices (voice_id, created_at) VALUES (?, ?)",
                    (voice_id, _utc_now()),
                )
                db.commit()
                return True


db = Database()
