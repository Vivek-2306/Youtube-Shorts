"""Tiny TTS service: text -> mp3 + word timings, using edge-tts (free).

POST /tts
  {"job": "abc123", "scenes": [{"narration": "..."}], "voice": "en-US-AndrewNeural", "rate": "+5%"}
-> {"scenes": [{"file": "s0.mp3", "duration": 4.2, "words": [{"text","start","end"}]}]}

Files are written to /data/jobs/<job>/ (a volume shared with the renderer).
"""
import asyncio
import os
import re

import edge_tts
from fastapi import FastAPI, HTTPException
from mutagen.mp3 import MP3
from pydantic import BaseModel

app = FastAPI()
JOBS_DIR = "/data/jobs"


class SceneIn(BaseModel):
    narration: str


class TtsRequest(BaseModel):
    job: str
    scenes: list[SceneIn]
    voice: str = "en-US-AndrewNeural"
    rate: str = "+5%"


async def synth(text: str, voice: str, rate: str, path: str):
    """Synthesize one scene. Returns word timings in seconds."""
    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words = []
    with open(path, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7  # 100ns units -> seconds
                words.append(
                    {
                        "text": chunk["text"],
                        "start": start,
                        "end": start + chunk["duration"] / 1e7,
                    }
                )
    return words


def even_words(text: str, duration: float):
    """Fallback if the service returned no word boundaries."""
    toks = text.split()
    if not toks:
        return []
    step = duration / len(toks)
    return [{"text": t, "start": i * step, "end": (i + 1) * step} for i, t in enumerate(toks)]


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/tts")
async def tts(req: TtsRequest):
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", req.job):
        raise HTTPException(400, "bad job id")
    out_dir = os.path.join(JOBS_DIR, req.job)
    os.makedirs(out_dir, exist_ok=True)

    result = []
    for i, scene in enumerate(req.scenes):
        text = scene.narration.strip()
        fname = f"s{i}.mp3"
        path = os.path.join(out_dir, fname)
        words = []
        last_err = None
        for attempt in range(3):  # edge-tts is an unofficial endpoint: retry on flakiness
            try:
                words = await synth(text, req.voice, req.rate, path)
                if os.path.getsize(path) > 0:
                    last_err = None
                    break
            except Exception as e:  # noqa: BLE001
                last_err = e
                await asyncio.sleep(1.5 * (attempt + 1))
        if last_err is not None:
            raise HTTPException(502, f"TTS failed for scene {i}: {last_err}")

        duration = MP3(path).info.length
        if not words:
            words = even_words(text, duration)
        result.append({"file": fname, "duration": duration, "words": words})
    return {"scenes": result}
