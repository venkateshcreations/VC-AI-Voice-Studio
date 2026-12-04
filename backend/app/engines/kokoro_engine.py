"""Kokoro ONNX TTS engine, voice metadata, smart chunking, and audio export."""

from __future__ import annotations

import re
import threading
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Literal

import av
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

from ..config import settings_manager

# Authentic Kokoro v1.0 prefix metadata (language code, display language, accent, gender)
PREFIX_META: dict[str, dict[str, str]] = {
    "af": {"language": "en-us", "language_label": "English", "accent": "American English", "gender": "Female"},
    "am": {"language": "en-us", "language_label": "English", "accent": "American English", "gender": "Male"},
    "bf": {"language": "en-gb", "language_label": "English", "accent": "British English", "gender": "Female"},
    "bm": {"language": "en-gb", "language_label": "English", "accent": "British English", "gender": "Male"},
    "ef": {"language": "es", "language_label": "Spanish", "accent": "Spanish", "gender": "Female"},
    "em": {"language": "es", "language_label": "Spanish", "accent": "Spanish", "gender": "Male"},
    "ff": {"language": "fr-fr", "language_label": "French", "accent": "French", "gender": "Female"},
    "hf": {"language": "hi", "language_label": "Hindi", "accent": "Hindi", "gender": "Female"},
    "hm": {"language": "hi", "language_label": "Hindi", "accent": "Hindi", "gender": "Male"},
    "if": {"language": "it", "language_label": "Italian", "accent": "Italian", "gender": "Female"},
    "im": {"language": "it", "language_label": "Italian", "accent": "Italian", "gender": "Male"},
    "jf": {"language": "ja", "language_label": "Japanese", "accent": "Japanese", "gender": "Female"},
    "jm": {"language": "ja", "language_label": "Japanese", "accent": "Japanese", "gender": "Male"},
    "pf": {"language": "pt-br", "language_label": "Portuguese", "accent": "Brazilian Portuguese", "gender": "Female"},
    "pm": {"language": "pt-br", "language_label": "Portuguese", "accent": "Brazilian Portuguese", "gender": "Male"},
    "zf": {"language": "cmn", "language_label": "Mandarin Chinese", "accent": "Mandarin Chinese", "gender": "Female"},
    "zm": {"language": "cmn", "language_label": "Mandarin Chinese", "accent": "Mandarin Chinese", "gender": "Male"},
}

VOICE_DESCRIPTIONS: dict[str, str] = {
    "af_heart": "Warm, expressive American English female voice — balanced for narration and dialogue.",
    "af_bella": "Clear, smooth American English female voice suited for storytelling and podcasts.",
    "af_nicole": "Soft-spoken, intimate American English female voice for calm narration.",
    "af_sarah": "Articulate, professional American English female voice for educational and corporate audio.",
    "af_sky": "Bright, conversational American English female voice.",
    "af_nova": "Modern, energetic American English female voice for YouTube and explainers.",
    "af_alloy": "Neutral, crisp American English female voice.",
    "af_aoede": "Melodic, poised American English female voice.",
    "af_jessica": "Friendly, natural American English female voice.",
    "af_kore": "Steady, clear American English female voice.",
    "af_river": "Calm, relaxed American English female voice.",
    "am_adam": "Deep, resonant American English male voice suited for documentaries and trailers.",
    "am_michael": "Clear, authoritative American English male voice for narration and business.",
    "am_fenrir": "Rich, dramatic American English male voice for audiobooks and storytelling.",
    "am_echo": "Smooth, steady American English male voice.",
    "am_eric": "Conversational, approachable American English male voice.",
    "am_liam": "Warm, modern American English male voice.",
    "am_onyx": "Low-pitched, serious American English male voice.",
    "am_puck": "Upbeat, expressive American English male voice.",
    "am_santa": "Jolly, theatrical older American English male voice.",
    "bf_emma": "Refined, articulate British English female voice for documentaries and audiobooks.",
    "bf_alice": "Crisp, clear British English female voice.",
    "bf_isabella": "Warm, poised British English female voice.",
    "bf_lily": "Gentle, expressive British English female voice.",
    "bm_george": "Classic, distinguished British English male voice for storytelling and narration.",
    "bm_daniel": "Clear, professional British English male voice.",
    "bm_fable": "Expressive British English male voice suited for fiction and audiobooks.",
    "bm_lewis": "Calm, measured British English male voice.",
}


@dataclass
class TextChunk:
    index: int
    text: str
    paragraph_end: bool


def split_text_into_chunks(text: str, max_chars: int = 380) -> list[TextChunk]:
    """Split arbitrary-length text into paragraph-preserving chunks without truncation."""
    normalized = text.replace("\r\n", "\n").strip()
    if not normalized:
        return []

    paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", normalized) if p.strip()]
    chunks: list[TextChunk] = []
    idx = 0

    for p_idx, para in enumerate(paragraphs):
        # Collapse single newlines inside a paragraph into spaces for smooth prosody
        para_clean = re.sub(r"\s*\n\s*", " ", para).strip()
        if len(para_clean) <= max_chars:
            chunks.append(TextChunk(index=idx, text=para_clean, paragraph_end=True))
            idx += 1
            continue

        # Split long paragraph into sentences
        sentences = re.split(r"(?<=[.!?।。！？])\s+", para_clean)
        current = ""
        for s_idx, sent in enumerate(sentences):
            sent = sent.strip()
            if not sent:
                continue
            if len(sent) > max_chars:
                # Flush current buffer first
                if current:
                    chunks.append(TextChunk(index=idx, text=current, paragraph_end=False))
                    idx += 1
                    current = ""
                # Split overly long sentence by clauses/commas, then words
                parts = re.split(r"(?<=[,;:])\s+", sent)
                for part in parts:
                    if len(part) <= max_chars:
                        if current and len(current) + 1 + len(part) <= max_chars:
                            current = f"{current} {part}"
                        else:
                            if current:
                                chunks.append(TextChunk(index=idx, text=current, paragraph_end=False))
                                idx += 1
                            current = part
                    else:
                        words = part.split()
                        for w in words:
                            if current and len(current) + 1 + len(w) <= max_chars:
                                current = f"{current} {w}"
                            else:
                                if current:
                                    chunks.append(TextChunk(index=idx, text=current, paragraph_end=False))
                                    idx += 1
                                current = w
            elif current and len(current) + 1 + len(sent) <= max_chars:
                current = f"{current} {sent}"
            else:
                if current:
                    chunks.append(TextChunk(index=idx, text=current, paragraph_end=False))
                    idx += 1
                current = sent

        if current:
            chunks.append(TextChunk(index=idx, text=current, paragraph_end=True))
            idx += 1

    return chunks


def compute_waveform_peaks(samples: np.ndarray, num_peaks: int = 160) -> list[float]:
    """Downsample audio waveform into normalized [0, 1] amplitude peaks for UI rendering."""
    if samples.size == 0:
        return [0.0] * num_peaks
    abs_samples = np.abs(samples.astype(np.float32))
    total = abs_samples.size
    if total <= num_peaks:
        max_val = float(np.max(abs_samples)) or 1.0
        peaks = (abs_samples / max_val).tolist()
        return peaks + [0.0] * (num_peaks - len(peaks))

    step = total / num_peaks
    peaks = []
    for i in range(num_peaks):
        start = int(i * step)
        end = max(start + 1, int((i + 1) * step))
        peaks.append(float(np.max(abs_samples[start:end])))
    max_peak = max(peaks) or 1.0
    return [round(p / max_peak, 4) for p in peaks]


def export_audio_file(
    samples: np.ndarray,
    sample_rate: int,
    output_path: Path,
    fmt: Literal["wav", "mp3", "flac"] = "wav",
    quality: Literal["standard", "high"] = "high",
) -> Path:
    """Write float32 mono audio samples to WAV, FLAC, or MP3."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    # Normalize softly only if clipping
    peak = float(np.max(np.abs(samples))) if samples.size else 0.0
    if peak > 0.99:
        samples = samples * (0.98 / peak)
    samples_f32 = np.asarray(samples, dtype=np.float32)

    if fmt == "wav":
        subtype = "FLOAT" if quality == "high" else "PCM_16"
        sf.write(str(output_path), samples_f32, sample_rate, subtype=subtype)
        return output_path

    if fmt == "flac":
        sf.write(str(output_path), samples_f32, sample_rate, format="FLAC", subtype="PCM_24")
        return output_path

    if fmt == "mp3":
        bit_rate = 320000 if quality == "high" else 192000
        pcm_int16 = np.clip(samples_f32 * 32767.0, -32768, 32767).astype(np.int16)
        with av.open(str(output_path), mode="w", format="mp3") as container:
            stream = container.add_stream("libmp3lame", rate=sample_rate)
            stream.bit_rate = bit_rate
            stream.layout = "mono"
            frame = av.AudioFrame.from_ndarray(
                pcm_int16.reshape(1, -1), format="s16", layout="mono"
            )
            frame.sample_rate = sample_rate
            for packet in stream.encode(frame):
                container.mux(packet)
            for packet in stream.encode(None):
                container.mux(packet)
        return output_path

    raise ValueError(f"Unsupported audio format: {fmt}")


class KokoroEngine:
    """Thread-safe lazy singleton wrapper around kokoro_onnx.Kokoro."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._model: Kokoro | None = None
        self._loaded_model_path: str = ""
        self._loaded_voices_path: str = ""

    def is_configured(self) -> tuple[bool, str]:
        s = settings_manager.settings
        if not s.kokoro_model_path or not Path(s.kokoro_model_path).is_file():
            return False, (
                "Kokoro ONNX model file not found. Open Model Manager to set the path "
                "to kokoro-v1.0.onnx (usually in ~/.cache/kokoro-onnx/)."
            )
        if not s.kokoro_voices_path or not Path(s.kokoro_voices_path).is_file():
            return False, (
                "Kokoro voices file not found. Open Model Manager to set the path "
                "to voices-v1.0.bin (usually in ~/.cache/kokoro-onnx/)."
            )
        return True, "Ready"

    def get_model(self) -> Kokoro:
        s = settings_manager.settings
        ok, msg = self.is_configured()
        if not ok:
            raise FileNotFoundError(msg)

        with self._lock:
            if (
                self._model is not None
                and self._loaded_model_path == s.kokoro_model_path
                and self._loaded_voices_path == s.kokoro_voices_path
            ):
                return self._model

            self._model = Kokoro(s.kokoro_model_path, s.kokoro_voices_path)
            self._loaded_model_path = s.kokoro_model_path
            self._loaded_voices_path = s.kokoro_voices_path
            return self._model

    def unload(self) -> None:
        with self._lock:
            self._model = None
            self._loaded_model_path = ""
            self._loaded_voices_path = ""

    def list_voices(self) -> list[dict[str, str]]:
        """Return metadata strictly for voices actually present in the loaded Kokoro model."""
        model = self.get_model()
        raw_voices = sorted(model.get_voices())
        result = []
        for vid in raw_voices:
            prefix = vid.split("_")[0] if "_" in vid else ""
            raw_name = vid.split("_", 1)[1] if "_" in vid else vid
            display_name = raw_name.replace("-", " ").title()
            meta = PREFIX_META.get(
                prefix,
                {
                    "language": "en-us",
                    "language_label": "Unknown",
                    "accent": "Unknown",
                    "gender": "Unspecified",
                },
            )
            desc = VOICE_DESCRIPTIONS.get(
                vid,
                f"{meta['accent']} {meta['gender'].lower()} voice ({vid}) from Kokoro v1.0.",
            )
            result.append(
                {
                    "id": vid,
                    "name": display_name,
                    "language": meta["language"],
                    "language_label": meta["language_label"],
                    "accent": meta["accent"],
                    "gender": meta["gender"],
                    "description": desc,
                }
            )
        return result

    def synthesize(
        self,
        text: str,
        voice: str,
        speed: float = 1.0,
        language: str | None = None,
        sentence_pause: float = 0.25,
        clause_pause: float = 0.1,
        progress_cb: Callable[[int, int, str], None] | None = None,
        cancel_event: threading.Event | None = None,
        save_chunks: bool = False,
        job_id: str | None = None,
    ) -> dict:
        """Synthesize full text in paragraph-preserving chunks and combine cleanly."""
        model = self.get_model()
        available = set(model.get_voices())
        if voice not in available:
            raise ValueError(
                f"Voice '{voice}' is not supported by the installed Kokoro model. "
                f"Available voices: {len(available)}."
            )

        prefix = voice.split("_")[0] if "_" in voice else "af"
        effective_lang = language or PREFIX_META.get(prefix, {}).get("language", "en-us")

        chunks = split_text_into_chunks(text)
        if not chunks:
            raise ValueError("Input text is empty. Please enter text to generate speech.")

        audio_segments: list[np.ndarray] = []
        chunk_records: list[dict] = []
        sample_rate = 24000
        jid = job_id or str(uuid.uuid4())
        chunks_dir = settings_manager.cache_audio_dir / jid / "chunks"
        if save_chunks:
            chunks_dir.mkdir(parents=True, exist_ok=True)

        total = len(chunks)
        for chunk in chunks:
            if cancel_event and cancel_event.is_set():
                raise InterruptedError("Generation cancelled by user.")

            if progress_cb:
                progress_cb(chunk.index, total, f"Synthesizing chunk {chunk.index + 1} of {total}")

            samples, sr = model.create(
                chunk.text,
                voice=voice,
                speed=float(speed),
                lang=effective_lang,
                sentence_pause=float(sentence_pause),
                clause_pause=float(clause_pause),
            )
            sample_rate = sr
            audio_segments.append(samples)

            chunk_file_path = None
            if save_chunks:
                chunk_path = chunks_dir / f"chunk_{chunk.index + 1:03d}.wav"
                export_audio_file(samples, sample_rate, chunk_path, fmt="wav", quality="high")
                chunk_file_path = str(chunk_path)

            chunk_records.append(
                {
                    "index": chunk.index,
                    "text": chunk.text,
                    "duration_seconds": round(float(len(samples)) / sample_rate, 3),
                    "audio_path": chunk_file_path,
                }
            )

            # Add subtle natural pause after paragraph ends
            if chunk.paragraph_end and chunk.index < total - 1:
                pause_samples = np.zeros(int(sample_rate * 0.35), dtype=np.float32)
                audio_segments.append(pause_samples)

        if cancel_event and cancel_event.is_set():
            raise InterruptedError("Generation cancelled by user.")

        combined = np.concatenate(audio_segments) if len(audio_segments) > 1 else audio_segments[0]
        duration_seconds = round(float(len(combined)) / sample_rate, 3)

        out_dir = settings_manager.cache_audio_dir / jid
        out_dir.mkdir(parents=True, exist_ok=True)
        master_wav = out_dir / "output.wav"
        export_audio_file(
            combined,
            sample_rate,
            master_wav,
            fmt="wav",
            quality=settings_manager.settings.audio_quality,
        )

        if progress_cb:
            progress_cb(total, total, "Completed")

        return {
            "job_id": jid,
            "audio_path": str(master_wav),
            "sample_rate": sample_rate,
            "duration_seconds": duration_seconds,
            "waveform": compute_waveform_peaks(combined),
            "chunks": chunk_records,
            "voice": voice,
            "language": effective_lang,
            "speed": speed,
        }


kokoro_engine = KokoroEngine()
