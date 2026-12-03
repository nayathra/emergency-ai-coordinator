"""Speech-to-text service for emergency audio reports.

Audio is sent to Groq Whisper for transcription and is not persisted by this service.
"""
import os
from typing import Any

from groq import Groq


DEFAULT_MODEL = os.getenv("SPEECH_TRANSCRIPTION_MODEL", "whisper-large-v3-turbo")
MAX_AUDIO_BYTES = 20 * 1024 * 1024


def transcribe_audio(
    filename: str,
    content: bytes,
    content_type: str | None = None,
    language: str | None = None,
) -> dict[str, Any]:
    """Transcribe an uploaded audio file. language may be 'en', 'ta', or None for auto-detection."""
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is not configured in the backend environment.")

    if not content:
        raise ValueError("The uploaded audio file is empty.")
    if len(content) > MAX_AUDIO_BYTES:
        raise ValueError("Audio file exceeds the 20 MB upload limit.")

    language = (language or "").strip().lower() or None
    if language not in (None, "en", "ta"):
        raise ValueError("Unsupported language. Choose auto-detect, English (en), or Tamil (ta).")

    client = Groq(api_key=api_key)
    kwargs: dict[str, Any] = {
        "file": (filename, content, content_type or "application/octet-stream"),
        "model": DEFAULT_MODEL,
        "response_format": "verbose_json",
        "temperature": 0.0,
    }
    if language:
        kwargs["language"] = language

    result = client.audio.transcriptions.create(**kwargs)
    return {
        "text": (getattr(result, "text", "") or "").strip(),
        "language": getattr(result, "language", None) or language or "unknown",
        "duration": getattr(result, "duration", None),
        "model": DEFAULT_MODEL,
        "provider": "Groq Whisper",
    }
