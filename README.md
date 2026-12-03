# Emergency AI Coordinator

A multi-agent emergency response coordination platform with operational dashboards, specialist-agent workflows, voice output, and speech-to-text support.

## Speech transcription

The Speech Intelligence panel is available in the coordination dashboard. It accepts WAV, MP3, M4A, MP4, WebM, OGG, and FLAC audio files up to 20 MB and transcribes them with Groq Whisper.

### Backend configuration

Add the following to `backend/.env` (do not commit secrets):

```env
GROQ_API_KEY=your_groq_api_key
SPEECH_TRANSCRIPTION_MODEL=whisper-large-v3-turbo
```

The backend already uses Groq for its language-model workflow. The transcription endpoint is:

- `POST /voice/transcribe`
- Multipart fields: `file` (audio file) and `language` (`auto`, `en`, or `ta`)
- Returns recognized text, detected language, audio duration when supplied by the provider, model, and provider.
- Uploaded audio is processed in memory and is not saved by this feature.

Install backend dependencies and start FastAPI from the `backend` directory:

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Start the frontend from `frontend`:

```bash
npm install
npm run dev
```

Set `VITE_API_URL` in the frontend environment if the API is not running at `http://localhost:8000`.

## Word Error Rate evaluation

A small evaluation utility calculates corpus-level Word Error Rate (WER) from reference and hypothesis transcripts. Prepare a JSONL file with one sample per line:

```json
{"reference":"send an ambulance to the hospital","hypothesis":"send ambulance to hospital"}
```

Run from the `backend` directory:

```bash
python scripts/evaluate_wer.py --input path/to/transcripts.jsonl
python -m unittest discover -s tests
```

WER is calculated as `(substitutions + deletions + insertions) / reference_words`. Evaluate clean and noisy recordings separately and retain human-verified reference transcripts; the utility does not itself create audio test data or claim a measured accuracy score.

## Existing voice output

The project also retains its existing ElevenLabs text-to-speech and Twilio voice-call routes. Speech-to-text is an additional workflow and does not replace those integrations.
