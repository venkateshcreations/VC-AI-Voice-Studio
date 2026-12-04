"""Local Ollama client for Prompt-to-Speech interpretation and text enhancement."""

from __future__ import annotations

import json
import re
from typing import Any

import httpx

from ..config import settings_manager

ENHANCE_PROMPTS: dict[str, str] = {
    "natural": (
        "Rewrite the following text so it sounds natural, smooth, and easy to speak aloud. "
        "Preserve the original meaning and facts. Return only the rewritten text without commentary."
    ),
    "grammar": (
        "Fix grammar, spelling, and awkward phrasing in the following text while keeping the "
        "author's tone and meaning intact. Return only the corrected text without commentary."
    ),
    "conversational": (
        "Rewrite the following text in a warm, friendly, conversational spoken tone suitable for "
        "a podcast or casual presenter. Return only the rewritten text without commentary."
    ),
    "narration": (
        "Convert the following text into a polished voiceover narration script with clear pacing "
        "and natural sentence breaks. Return only the script without stage directions or commentary."
    ),
    "youtube": (
        "Adapt the following text into an engaging YouTube video narration script with clear hooks, "
        "crisp sentences, and natural spoken rhythm. Return only the spoken script without commentary."
    ),
    "audiobook": (
        "Adapt the following text into an audiobook-ready script with smooth cadence, clear "
        "paragraph flow, and natural pauses via punctuation. Return only the script without commentary."
    ),
    "punctuation": (
        "Improve punctuation (commas, periods, em-dashes, paragraph breaks) in the following text "
        "for better text-to-speech prosody and breathing pauses, without changing the words. "
        "Return only the updated text."
    ),
}


class OllamaEngine:
    """Async interface to a locally running Ollama instance."""

    async def check_status(self, endpoint: str | None = None) -> dict[str, Any]:
        base = (endpoint or settings_manager.settings.ollama_endpoint).rstrip("/")
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                resp = await client.get(f"{base}/api/tags")
                resp.raise_for_status()
                data = resp.json()
                models = [
                    {
                        "name": m.get("name", ""),
                        "size": m.get("size", 0),
                        "modified_at": m.get("modified_at", ""),
                    }
                    for m in data.get("models", [])
                ]
                return {
                    "running": True,
                    "endpoint": base,
                    "models": models,
                    "error": None,
                }
        except Exception as exc:
            return {
                "running": False,
                "endpoint": base,
                "models": [],
                "error": (
                    f"Could not connect to Ollama at {base}. "
                    "Make sure Ollama is installed and running locally (`ollama serve`). "
                    f"Details: {exc}"
                ),
            }

    async def interpret_voice_prompt(
        self,
        prompt: str,
        available_voices: list[dict[str, str]],
        model_name: str | None = None,
    ) -> dict[str, Any]:
        """Use local Ollama LLM to map a natural-language voice prompt to Kokoro settings."""
        s = settings_manager.settings
        base = s.ollama_endpoint.rstrip("/")
        model = model_name or s.ollama_model

        voice_summary = "\n".join(
            f"- {v['id']}: {v['name']} | {v['gender']} | {v['accent']} ({v['language']}) | {v['description']}"
            for v in available_voices
        )

        system_msg = (
            "You are a voice casting assistant for VC - AI Voice Studio, powered by Kokoro v1.0 ONNX TTS.\n"
            "STRICT RULES:\n"
            "1. You MUST select 'voice_id' ONLY from the exact list of available Kokoro voices below.\n"
            "2. Kokoro v1.0 supports ONLY these controls: voice_id, speed (0.65 to 1.5), sentence_pause (0.1 to 0.8), clause_pause (0.05 to 0.4).\n"
            "3. Kokoro v1.0 does NOT support voice cloning, custom pitch sliders, or arbitrary emotion tags (like crying, whispering, shouting).\n"
            "4. Kokoro v1.0 does NOT have an Indian English voice; it has American English (af_*, am_*), British English (bf_*, bm_*), Hindi (hf_*, hm_*), and other listed languages.\n"
            "5. If the user asks for something Kokoro cannot natively do (e.g., Indian English accent, singing, crying, celebrity cloning), "
            "be completely honest in 'limitations' and pick the closest available voice.\n\n"
            f"AVAILABLE KOKORO VOICES:\n{voice_summary}\n\n"
            "Respond ONLY with valid JSON matching this schema:\n"
            "{\n"
            '  "voice_id": "exact_voice_id",\n'
            '  "speed": 1.0,\n'
            '  "sentence_pause": 0.25,\n'
            '  "clause_pause": 0.1,\n'
            '  "reasoning": "1-2 sentences explaining why this voice and pacing fit the prompt.",\n'
            '  "limitations": "Empty string if fully supported, otherwise honest explanation of what Kokoro cannot do and how this choice approximates it."\n'
            "}"
        )

        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_msg},
                {"role": "user", "content": f"Voice description: {prompt}"},
            ],
            "stream": False,
            "format": "json",
            "options": {"temperature": 0.2},
        }

        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(f"{base}/api/chat", json=payload)
            resp.raise_for_status()
            raw_content = resp.json().get("message", {}).get("content", "")

        parsed = self._extract_json(raw_content)
        valid_ids = {v["id"]: v for v in available_voices}
        chosen_id = parsed.get("voice_id", "")
        if chosen_id not in valid_ids:
            chosen_id = "af_heart" if "af_heart" in valid_ids else available_voices[0]["id"]

        chosen_meta = valid_ids[chosen_id]
        speed = float(parsed.get("speed", 1.0))
        speed = max(0.65, min(1.5, speed))
        sentence_pause = max(0.1, min(0.8, float(parsed.get("sentence_pause", 0.25))))
        clause_pause = max(0.05, min(0.4, float(parsed.get("clause_pause", 0.1))))

        return {
            "voice_id": chosen_id,
            "voice_name": chosen_meta["name"],
            "language": chosen_meta["language"],
            "accent": chosen_meta["accent"],
            "gender": chosen_meta["gender"],
            "speed": round(speed, 2),
            "sentence_pause": round(sentence_pause, 2),
            "clause_pause": round(clause_pause, 2),
            "reasoning": str(parsed.get("reasoning", "")).strip()
            or f"Selected {chosen_meta['name']} ({chosen_meta['accent']}) as the closest match.",
            "limitations": str(parsed.get("limitations", "")).strip(),
            "model_used": model,
        }

    async def enhance_text(
        self,
        text: str,
        mode: str = "natural",
        model_name: str | None = None,
    ) -> dict[str, str]:
        """Rewrite or enhance text for speech using local Ollama without altering original."""
        if mode not in ENHANCE_PROMPTS:
            raise ValueError(f"Unsupported enhancement mode: {mode}")

        s = settings_manager.settings
        base = s.ollama_endpoint.rstrip("/")
        model = model_name or s.ollama_model

        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": ENHANCE_PROMPTS[mode]},
                {"role": "user", "content": text},
            ],
            "stream": False,
            "options": {"temperature": 0.35},
        }

        async with httpx.AsyncClient(timeout=90.0) as client:
            resp = await client.post(f"{base}/api/chat", json=payload)
            resp.raise_for_status()
            enhanced = resp.json().get("message", {}).get("content", "").strip()

        return {
            "enhanced_text": enhanced,
            "mode": mode,
            "model_used": model,
        }

    @staticmethod
    def _extract_json(raw: str) -> dict[str, Any]:
        try:
            return json.loads(raw)
        except Exception:
            match = re.search(r"\{.*\}", raw, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group(0))
                except Exception:
                    pass
        return {}


ollama_engine = OllamaEngine()
