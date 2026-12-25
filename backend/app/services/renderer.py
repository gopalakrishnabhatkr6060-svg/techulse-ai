import json
import shutil
import subprocess
from pathlib import Path
from typing import Any

import httpx

from app.core.config import settings
from app.services.manim_renderer import render_with_manim


def _find_ffmpeg() -> str:
    return shutil.which("ffmpeg") or "ffmpeg"


def _render_via_remotion_cli(
    props_file: Path,
    video_file: Path,
    thumb_file: Path,
) -> bool:
    engine_dir = Path(settings.video_engine_dir)
    render_script = engine_dir / "src" / "render.mjs"
    if not render_script.exists() or not (engine_dir / "node_modules").exists():
        return False

    node_exe = shutil.which("node") or "node"
    try:
        proc = subprocess.run(
            [
                node_exe,
                str(render_script),
                str(props_file),
                str(video_file),
                str(thumb_file),
            ],
            cwd=str(engine_dir),
            capture_output=True,
            text=True,
            timeout=600,
        )
        return proc.returncode == 0 and video_file.exists() and video_file.stat().st_size > 1000
    except Exception:
        return False


def _render_via_ffmpeg_fallback(
    title: str,
    category: str,
    duration_seconds: float,
    audio_file: Path,
    video_file: Path,
    thumb_file: Path,
) -> bool:
    """Render a crisp 1080x1920 30 FPS vertical MP4 + PNG thumbnail using FFmpeg."""
    ffmpeg = _find_ffmpeg()
    dur = max(6.0, min(60.0, duration_seconds or 18.0))
    safe_title = (
        title[:60]
        .replace("\\", " ")
        .replace(":", " -")
        .replace("'", "")
        .replace('"', "")
    )
    safe_cat = category.upper().replace(":", " ").replace("'", "")

    vf = (
        "drawbox=x=60:y=140:w=960:h=1640:color=0x111827@0.92:t=fill,"
        "drawbox=x=60:y=140:w=960:h=12:color=0x7C5CFC@1.0:t=fill,"
        f"drawtext=text='TECHPULSE AI  |  {safe_cat}':fontcolor=0xA78BFA:fontsize=34:x=110:y=230,"
        f"drawtext=text='{safe_title}':fontcolor=0xF8FAFC:fontsize=52:x=110:y=360,"
        "drawtext=text='1080x1920 AUTONOMOUS BRIEFING':fontcolor=0x38BDF8:fontsize=28:x=110:y=1650"
    )

    cmd = [
        ffmpeg,
        "-y",
        "-f",
        "lavfi",
        "-i",
        f"color=c=0x080B14:s=1080x1920:r=30:d={dur}",
    ]
    if audio_file.exists():
        cmd.extend(["-i", str(audio_file)])
        cmd.extend(["-c:a", "aac", "-shortest"])

    cmd.extend(
        [
            "-vf",
            vf,
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-r",
            "30",
            str(video_file),
        ]
    )

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if proc.returncode != 0 or not video_file.exists():
        return False

    thumb_cmd = [
        ffmpeg,
        "-y",
        "-i",
        str(video_file),
        "-ss",
        "00:00:01",
        "-vframes",
        "1",
        str(thumb_file),
    ]
    subprocess.run(thumb_cmd, capture_output=True, text=True, timeout=30)
    return True


def render_video_asset(
    job_id: int,
    title: str,
    category: str,
    hook: str,
    scene_plan: list[dict[str, Any]],
    sources: list[dict[str, Any]],
    audio_rel_path: str,
    duration_seconds: float,
    template: str = "TechPulse Dark 3D",
    visual_assets: dict[str, Any] | None = None,
) -> tuple[str, str, str]:
    """Render 1080x1920 30 FPS MP4 + thumbnail and return (video_rel, thumb_rel, engine)."""
    storage = Path(settings.storage_dir)
    video_rel = f"videos/job_{job_id}.mp4"
    thumb_rel = f"thumbnails/job_{job_id}.png"
    props_file = storage / "renders" / f"job_{job_id}_props.json"
    video_file = storage / video_rel
    thumb_file = storage / thumb_rel
    audio_file = storage / audio_rel_path

    # Match total scene frames proportionally to narration duration (45-60s target, 30 FPS)
    target_duration = max(duration_seconds, 45.0) if duration_seconds >= 40.0 else duration_seconds
    target_frames = max(450, int(round((target_duration + 0.6) * 30)))
    adjusted_scenes = [dict(s) for s in scene_plan]
    if adjusted_scenes:
        base_total = sum(int(s.get("durationInFrames", 300)) for s in adjusted_scenes) or 1
        allocated = 0
        for idx, sc in enumerate(adjusted_scenes):
            if idx == len(adjusted_scenes) - 1:
                sc["durationInFrames"] = max(120, target_frames - allocated)
            else:
                share = max(120, int(round(target_frames * (int(sc.get("durationInFrames", 300)) / base_total))))
                sc["durationInFrames"] = share
                allocated += share

    assets = visual_assets or {}
    props = {
        "jobId": job_id,
        "title": title,
        "category": category,
        "hook": hook,
        "template": template,
        "scenes": adjusted_scenes,
        "sources": sources,
        "theme": assets.get("theme"),
        "heroImageDataUri": assets.get("heroImageDataUri"),
        "chartBars": assets.get("chartBars"),
        "layoutVariant": assets.get("layoutVariant", job_id % 3),
        "audioPath": str(audio_file),
        "durationInFrames": sum(int(s.get("durationInFrames", 120)) for s in adjusted_scenes),
        "fps": 30,
        "width": 1080,
        "height": 1920,
    }
    props_file.write_text(json.dumps(props, indent=2), encoding="utf-8")

    # 0. Manim Scientific Engine when selected
    if "manim" in (template or "").lower():
        try:
            if render_with_manim(
                job_id=job_id,
                props=props,
                audio_file=audio_file,
                video_file=video_file,
                thumb_file=thumb_file,
            ):
                return video_rel, thumb_rel, "manim"
        except Exception:
            pass

    # 1. Optional remote Node.js Remotion worker service
    if settings.video_engine_url:
        try:
            with httpx.Client(timeout=600.0) as client:
                res = client.post(
                    f"{settings.video_engine_url.rstrip('/')}/render",
                    json={
                        "props": props,
                        "outputVideo": str(video_file),
                        "outputThumb": str(thumb_file),
                    },
                )
                if res.status_code == 200 and video_file.exists():
                    return video_rel, thumb_rel, "remotion-http"
        except Exception:
            pass

    # 2. Local Node.js Remotion CLI render
    if settings.render_with_remotion and _render_via_remotion_cli(props_file, video_file, thumb_file):
        return video_rel, thumb_rel, "remotion"

    # 3. Local FFmpeg motion-card render fallback
    if _render_via_ffmpeg_fallback(
        title=title,
        category=category,
        duration_seconds=duration_seconds,
        audio_file=audio_file,
        video_file=video_file,
        thumb_file=thumb_file,
    ):
        return video_rel, thumb_rel, "ffmpeg"

    raise RuntimeError("Both Remotion and FFmpeg rendering failed for job " + str(job_id))
