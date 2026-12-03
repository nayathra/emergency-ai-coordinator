from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.services.speech_service import MAX_AUDIO_BYTES, transcribe_audio

router = APIRouter(prefix="/voice", tags=["Speech Transcription"])

ALLOWED_TYPES = {
    "audio/wav", "audio/x-wav", "audio/mpeg", "audio/mp3",
    "audio/mp4", "audio/m4a", "audio/webm", "audio/ogg", "audio/flac",
}
ALLOWED_EXTENSIONS = {".wav", ".mp3", ".mpeg", ".mp4", ".m4a", ".webm", ".ogg", ".flac"}


@router.post("/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    language: str = Form("auto"),
):
    filename = (file.filename or "recording").strip()
    extension = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    content_type = (file.content_type or "").lower()

    if content_type not in ALLOWED_TYPES and extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail="Unsupported audio format. Upload WAV, MP3, M4A, MP4, WebM, OGG, or FLAC.",
        )

    content = await file.read(MAX_AUDIO_BYTES + 1)
    await file.close()
    if len(content) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio file exceeds the 20 MB upload limit.")

    selected_language = None if language.lower() == "auto" else language.lower()
    try:
        result = transcribe_audio(filename, content, content_type, selected_language)
        if not result["text"]:
            raise HTTPException(status_code=422, detail="No speech could be recognized in this audio.")
        return {"success": True, **result}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Speech transcription failed: {exc}") from exc
