"""Background TTS job manager with real progress reporting and cancellation."""

from __future__ import annotations

import asyncio
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from typing import Any

from .config import settings_manager
from .database import db
from .engines.kokoro_engine import kokoro_engine


@dataclass
class TTSJob:
    job_id: str
    status: str = "pending"  # pending | running | completed | cancelled | error
    current_chunk: int = 0
    total_chunks: int = 0
    progress: float = 0.0
    message: str = "Queued"
    result: dict[str, Any] | None = None
    error: str | None = None
    cancel_event: threading.Event = field(default_factory=threading.Event)


class JobManager:
    """Manages background TTS synthesis jobs on a worker thread pool."""

    def __init__(self) -> None:
        self._executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="tts-worker")
        self._jobs: dict[str, TTSJob] = {}
        self._lock = threading.Lock()

    def create_job(
        self,
        *,
        text: str,
        voice: str,
        speed: float = 1.0,
        language: str | None = None,
        sentence_pause: float = 0.25,
        clause_pause: float = 0.1,
        save_chunks: bool = False,
        title: str | None = None,
        project_id: str | None = None,
        source: str = "tts",
        loop: asyncio.AbstractEventLoop | None = None,
    ) -> TTSJob:
        job_id = str(uuid.uuid4())
        job = TTSJob(job_id=job_id, status="running", message="Starting synthesis...")
        with self._lock:
            self._jobs[job_id] = job

        def _progress(curr: int, total: int, msg: str) -> None:
            job.current_chunk = curr
            job.total_chunks = total
            job.progress = round((curr / total) * 100, 1) if total > 0 else 0.0
            job.message = msg

        def _run() -> None:
            try:
                res = kokoro_engine.synthesize(
                    text=text,
                    voice=voice,
                    speed=speed,
                    language=language,
                    sentence_pause=sentence_pause,
                    clause_pause=clause_pause,
                    progress_cb=_progress,
                    cancel_event=job.cancel_event,
                    save_chunks=save_chunks,
                    job_id=job_id,
                )
                job.result = res
                job.status = "completed"
                job.progress = 100.0
                job.message = "Completed"

                if settings_manager.settings.auto_save_history and loop is not None:
                    asyncio.run_coroutine_threadsafe(
                        db.add_history(
                            {
                                "id": job_id,
                                "project_id": project_id,
                                "title": title or (text[:42].strip() or "Untitled Audio"),
                                "full_text": text,
                                "voice_id": res["voice"],
                                "language": res["language"],
                                "speed": res["speed"],
                                "audio_path": res["audio_path"],
                                "chunks": res["chunks"],
                                "duration_seconds": res["duration_seconds"],
                                "format": "wav",
                                "source": source,
                            }
                        ),
                        loop,
                    )
            except InterruptedError:
                job.status = "cancelled"
                job.message = "Cancelled by user"
            except Exception as exc:
                job.status = "error"
                job.error = str(exc)
                job.message = f"Failed: {exc}"

        self._executor.submit(_run)
        return job

    def get_job(self, job_id: str) -> TTSJob | None:
        with self._lock:
            return self._jobs.get(job_id)

    def cancel_job(self, job_id: str) -> bool:
        job = self.get_job(job_id)
        if not job:
            return False
        job.cancel_event.set()
        if job.status in ("pending", "running"):
            job.status = "cancelled"
            job.message = "Cancelling..."
        return True


job_manager = JobManager()
