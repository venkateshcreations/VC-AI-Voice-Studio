"""Integration and unit tests for VC - AI Voice Studio backend."""

from pathlib import Path
import httpx
import numpy as np
import pytest

from app.database import db
from app.engines.kokoro_engine import (
    compute_waveform_peaks,
    export_audio_file,
    kokoro_engine,
    split_text_into_chunks,
)
from app.main import app


def test_chunking_preserves_all_text_and_paragraphs():
    long_para = " ".join(f"Sentence number {i} is here for testing." for i in range(30))
    text = f"First paragraph.\n\n{long_para}\n\nFinal paragraph."
    chunks = split_text_into_chunks(text, max_chars=250)
    assert len(chunks) > 3
    assert chunks[0].text == "First paragraph."
    assert chunks[0].paragraph_end is True
    assert chunks[-1].text == "Final paragraph."
    assert chunks[-1].paragraph_end is True
    # Ensure no words were dropped
    reconstructed = " ".join(c.text for c in chunks)
    assert "Sentence number 29 is here for testing." in reconstructed


def test_waveform_peaks():
    samples = np.sin(np.linspace(0, 100, 24000)).astype(np.float32)
    peaks = compute_waveform_peaks(samples, num_peaks=100)
    assert len(peaks) == 100
    assert all(0.0 <= p <= 1.0 for p in peaks)
    assert max(peaks) == pytest.approx(1.0, rel=1e-3)


def test_kokoro_real_synthesis_and_exports(tmp_path: Path):
    ok, msg = kokoro_engine.is_configured()
    if not ok:
        pytest.skip(f"Kokoro model not configured locally: {msg}")

    voices = kokoro_engine.list_voices()
    assert len(voices) == 54
    assert any(v["id"] == "af_heart" for v in voices)

    res = kokoro_engine.synthesize(
        text="Hello from VC AI Voice Studio.\n\nTesting local synthesis.",
        voice="af_heart",
        speed=1.0,
        save_chunks=True,
    )
    assert Path(res["audio_path"]).is_file()
    assert res["duration_seconds"] > 0.5
    assert len(res["chunks"]) == 2
    assert len(res["waveform"]) == 160

    import soundfile as sf
    samples, sr = sf.read(res["audio_path"], dtype="float32")
    wav_out = export_audio_file(samples, sr, tmp_path / "out.wav", fmt="wav")
    flac_out = export_audio_file(samples, sr, tmp_path / "out.flac", fmt="flac")
    mp3_out = export_audio_file(samples, sr, tmp_path / "out.mp3", fmt="mp3")

    assert wav_out.is_file() and wav_out.stat().st_size > 1000
    assert flac_out.is_file() and flac_out.stat().st_size > 1000
    assert mp3_out.is_file() and mp3_out.stat().st_size > 1000


async def test_api_health_and_voices():
    await db.init()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        r = await client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        v = await client.get("/api/voices")
        assert v.status_code == 200
        data = v.json()
        if data["configured"]:
            assert len(data["voices"]) == 54
