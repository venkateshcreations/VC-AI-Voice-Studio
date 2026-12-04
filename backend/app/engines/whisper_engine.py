"""Optional lazy-loaded Whisper speech-to-text engine using faster-whisper."""

from __future__ import annotations

import threading
from pathlib import Path
from typing import Any

from ..config import settings_manager


class WhisperEngine:
    """Lazy singleton wrapper around faster_whisper.WhisperModel."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._model = None
        self._loaded_size: str = ""

    def is_available(self) -> tuple[bool, str]:
        try:
            import faster_whisper  # noqa: F401
            return True, "faster-whisper installed"
        except ImportError:
            return False, "faster-whisper package is not installed."

    def transcribe(
        self,
        audio_path: str | Path,
        model_size: str | None = None,
        language: str | None = None,
    ) -> dict[str, Any]:
        ok, msg = self.is_available()
        if not ok:
            raise RuntimeError(msg)

        path = Path(audio_path)
        if not path.is_file():
            raise FileNotFoundError(f"Audio file not found: {path}")

        size = model_size or settings_manager.settings.whisper_model_size or "base"

        with self._lock:
            if self._model is None or self._loaded_size != size:
                from faster_whisper import WhisperModel

                self._model = WhisperModel(size, device="cpu", compute_type="int8")
                self._loaded_size = size

            segments, info = self._model.transcribe(
                str(path),
                language=language or None,
                beam_size=5,
            )
            seg_list = []
            texts = []
            for seg in segments:
                txt = seg.text.strip()
                if txt:
                    texts.append(txt)
                    seg_list.append(
                        {
                            "start": round(seg.start, 2),
                            "end": round(seg.end, 2),
                            "text": txt,
                        }
                    )

        return {
            "text": " ".join(texts).strip(),
            "language": info.language,
            "language_probability": round(float(info.language_probability), 3),
            "duration": round(float(info.duration), 2),
            "segments": seg_list,
            "model_size": size,
        }

    def unload(self) -> None:
        with self._lock:
            self._model = None
            self._loaded_size = ""


whisper_engine = WhisperEngine()
