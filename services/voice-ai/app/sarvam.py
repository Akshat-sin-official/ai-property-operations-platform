"""Sarvam AI STT & TTS adapter for Indian languages (Hindi, English, Hinglish)."""

import os
import httpx

SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text"
SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech"


class SarvamVoiceAdapter:
    def __init__(self) -> None:
        self.api_key = os.getenv("SARVAM_API_KEY", "").strip()

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    async def transcribe(self, audio_bytes: bytes, filename: str = "audio.webm") -> str:
        if not self.api_key:
            raise RuntimeError("SARVAM_API_KEY is not set")

        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.post(
                SARVAM_STT_URL,
                headers={"api-subscription-key": self.api_key},
                files={"file": (filename, audio_bytes, "audio/webm")},
                data={"model": "saarika:v2", "language_code": "unknown"},
            )
            res.raise_for_status()
            return res.json().get("transcript", "")

    async def synthesize(self, text: str, language_code: str = "hi-IN") -> str | None:
        if not self.api_key:
            return None

        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.post(
                SARVAM_TTS_URL,
                headers={
                    "api-subscription-key": self.api_key,
                    "Content-Type": "application/json",
                },
                json={
                    "inputs": [text[:500]],
                    "target_language_code": language_code,
                    "speaker": "meera",
                    "model": "bulbul:v1",
                },
            )
            res.raise_for_status()
            audios = res.json().get("audios", [])
            return audios[0] if audios else None
