import asyncio
import math
import shutil
import struct
import subprocess
import wave
from pathlib import Path

import edge_tts
import httpx

from app.core.config import settings


VOICE_ALIASES: dict[str, str] = {
    "en-US-Neural": "en-US-AndrewNeural",
    "Qwen3-TTS": "en-US-AndrewNeural",
    "Kokoro-EN": "en-US-AriaNeural",
    "Windows-SAPI": "en-US-BrianNeural",
}


def _wav_duration(path: Path) -> float:
    try:
        with wave.open(str(path), "rb") as wf:
            frames = wf.getnframes()
            rate = wf.getframerate()
            if rate > 0:
                return round(frames / float(rate), 2)
    except Exception:
        pass
    return 48.0


def _resolve_edge_voice(voice: str) -> str:
    if voice in VOICE_ALIASES:
        return VOICE_ALIASES[voice]
    if voice and "Neural" in voice:
        return voice
    return "en-US-AndrewNeural"


async def _synthesize_edge_tts_async(text: str, voice_name: str, mp3_path: Path) -> None:
    communicate = edge_tts.Communicate(text=text, voice=voice_name, rate="+0%")
    await communicate.save(str(mp3_path))


def _synthesize_edge_tts(text: str, voice: str, output_wav: Path) -> bool:
    """Use Microsoft Edge Neural TTS for natural human host narration and convert to WAV."""
    edge_voice = _resolve_edge_voice(voice)
    tmp_mp3 = output_wav.with_suffix(".tmp.mp3")
    ffmpeg = shutil.which("ffmpeg") or "ffmpeg"
    try:
        asyncio.run(_synthesize_edge_tts_async(text, edge_voice, tmp_mp3))
        if not tmp_mp3.exists() or tmp_mp3.stat().st_size < 1000:
            return False
        proc = subprocess.run(
            [
                ffmpeg,
                "-y",
                "-i",
                str(tmp_mp3),
                "-ar",
                "24000",
                "-ac",
                "1",
                str(output_wav),
            ],
            capture_output=True,
            text=True,
            timeout=30,
        )
        return proc.returncode == 0 and output_wav.exists() and output_wav.stat().st_size > 1000
    except Exception:
        return False
    finally:
        tmp_mp3.unlink(missing_ok=True)


def _synthesize_windows_sapi(text: str, output_wav: Path) -> bool:
    """Fallback to built-in Windows .NET SpeechSynthesizer when offline."""
    safe_text = text.replace("'", "''").replace("\n", " ")[:2200]
    safe_path = str(output_wav).replace("'", "''")
    ps_script = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        "$s.Rate = 0; "
        f"$s.SetOutputToWaveFile('{safe_path}'); "
        f"$s.Speak('{safe_text}'); "
        "$s.Dispose()"
    )
    try:
        proc = subprocess.run(
            ["powershell.exe", "-NoProfile", "-Command", ps_script],
            capture_output=True,
            text=True,
            timeout=60,
        )
        return proc.returncode == 0 and output_wav.exists() and output_wav.stat().st_size > 1000
    except Exception:
        return False


def _synthesize_ambient_fallback(output_wav: Path, seconds: float = 48.0) -> None:
    sample_rate = 22050
    total_frames = int(sample_rate * seconds)
    with wave.open(str(output_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = bytearray()
        for i in range(total_frames):
            t = i / sample_rate
            env = min(1.0, t / 0.5, max(0.0, (seconds - t) / 0.5))
            val = 0.06 * env * (
                math.sin(2 * math.pi * 220.0 * t)
                + 0.5 * math.sin(2 * math.pi * 329.63 * t)
            )
            sample = int(max(-1.0, min(1.0, val)) * 32767)
            frames.extend(struct.pack("<h", sample))
        wf.writeframes(bytes(frames))


def generate_narration(job_id: int, script_text: str, voice: str = "en-US-AndrewNeural") -> tuple[str, float]:
    """Generate natural neural narration WAV and return (relative_path, duration_seconds)."""
    rel_path = f"audio/job_{job_id}.wav"
    out_file = Path(settings.storage_dir) / rel_path
    out_file.parent.mkdir(parents=True, exist_ok=True)

    # 1. Optional external Qwen3-TTS or Kokoro HTTP endpoint
    tts_url = settings.qwen_tts_url or settings.kokoro_tts_url
    if tts_url and settings.tts_provider in ("auto", "qwen_http", "kokoro_http"):
        try:
            with httpx.Client(timeout=60.0) as client:
                resp = client.post(
                    tts_url,
                    json={"text": script_text, "voice": voice, "format": "wav"},
                )
                if resp.status_code == 200 and len(resp.content) > 1000:
                    out_file.write_bytes(resp.content)
                    return rel_path, _wav_duration(out_file)
        except Exception:
            pass

    # 2. High-quality Edge Neural TTS (default)
    if settings.tts_provider in ("auto", "edge_tts"):
        if _synthesize_edge_tts(script_text, voice, out_file):
            return rel_path, _wav_duration(out_file)

    # 3. Offline Windows SAPI fallback
    if settings.tts_provider in ("auto", "windows_sapi"):
        if _synthesize_windows_sapi(script_text, out_file):
            return rel_path, _wav_duration(out_file)

    # 4. Deterministic ambient audio fallback
    _synthesize_ambient_fallback(out_file, seconds=48.0)
    return rel_path, _wav_duration(out_file)
