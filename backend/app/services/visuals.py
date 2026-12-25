import base64
import html
import re
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import httpx

from app.core.config import settings


VISUAL_THEMES: list[dict[str, str]] = [
    {
        "name": "cyber-violet",
        "bg": "#070914",
        "cardBg": "rgba(17, 24, 39, 0.88)",
        "accent": "#7C5CFC",
        "secondary": "#38BDF8",
        "highlight": "#C4B5FD",
        "pattern": "circuit",
    },
    {
        "name": "emerald-matrix",
        "bg": "#04100D",
        "cardBg": "rgba(8, 28, 24, 0.88)",
        "accent": "#10B981",
        "secondary": "#22D3EE",
        "highlight": "#6EE7B7",
        "pattern": "hex",
    },
    {
        "name": "crimson-radar",
        "bg": "#11050A",
        "cardBg": "rgba(31, 12, 20, 0.88)",
        "accent": "#F43F5E",
        "secondary": "#FB923C",
        "highlight": "#FDA4AF",
        "pattern": "radar",
    },
    {
        "name": "solar-robotics",
        "bg": "#100B04",
        "cardBg": "rgba(30, 22, 10, 0.88)",
        "accent": "#F59E0B",
        "secondary": "#38BDF8",
        "highlight": "#FDE68A",
        "pattern": "beams",
    },
    {
        "name": "quantum-cyan",
        "bg": "#040C17",
        "cardBg": "rgba(11, 25, 44, 0.88)",
        "accent": "#06B6D4",
        "secondary": "#818CF8",
        "highlight": "#A5F3FC",
        "pattern": "dots",
    },
    {
        "name": "magenta-diffusion",
        "bg": "#110514",
        "cardBg": "rgba(30, 12, 36, 0.88)",
        "accent": "#EC4899",
        "secondary": "#A855F7",
        "highlight": "#F9A8D4",
        "pattern": "waves",
    },
]

CATEGORY_THEME_OFFSET: dict[str, int] = {
    "AI & Machine Learning": 0,
    "Programming": 1,
    "Cybersecurity": 2,
    "Robotics & Technology": 3,
    "Research Papers": 4,
    "Generative AI": 5,
}


def pick_visual_theme(job_id: int, category: str) -> dict[str, str]:
    """Select a distinct visual theme per job + category so consecutive videos look different."""
    base_idx = CATEGORY_THEME_OFFSET.get(category, 0)
    idx = (base_idx + max(0, job_id - 1)) % len(VISUAL_THEMES)
    return dict(VISUAL_THEMES[idx])


def _extract_og_image(raw_html: str, page_url: str) -> str | None:
    patterns = [
        r'(?is)<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
        r'(?is)<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
        r'(?is)<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)["\']',
    ]
    for pat in patterns:
        m = re.search(pat, raw_html)
        if m:
            candidate = html.unescape(m.group(1).strip())
            if candidate and not candidate.endswith(".svg"):
                return urljoin(page_url, candidate)
    return None


def _extract_numeric_highlights(text: str) -> list[dict[str, Any]]:
    """Extract real percentages, multipliers, or numbers from story text for animated charts."""
    matches = re.findall(r"\b(\d+(?:\.\d+)?)\s*(%|x|X|ms|B|M|K|GB|FPS)\b", text or "")
    bars: list[dict[str, Any]] = []
    for val_str, unit in matches[:4]:
        try:
            num = float(val_str)
            bars.append({"label": f"{val_str}{unit}", "value": min(100, max(25, int(num if num <= 100 else 85)))})
        except ValueError:
            continue

    if len(bars) < 3:
        bars = [
            {"label": "Speed", "value": 88},
            {"label": "Accuracy", "value": 92},
            {"label": "Efficiency", "value": 84},
            {"label": "Scale", "value": 95},
        ]
    return bars[:4]


def generate_visual_assets(
    job_id: int,
    title: str,
    category: str,
    script_text: str,
    sources: list[dict[str, Any]],
) -> dict[str, Any]:
    """Create theme, chart data, and download any source hero image into storage/visuals."""
    theme = pick_visual_theme(job_id=job_id, category=category)
    visual_dir = Path(settings.storage_dir) / "visuals"
    visual_dir.mkdir(parents=True, exist_ok=True)

    hero_image_data_uri: str | None = None
    source_url = next(
        (s.get("url") for s in (sources or []) if isinstance(s, dict) and str(s.get("url", "")).startswith("http")),
        None,
    )

    if source_url:
        try:
            with httpx.Client(
                timeout=6.0,
                follow_redirects=True,
                headers={"User-Agent": "Mozilla/5.0 TechPulseAI/1.0"},
            ) as client:
                resp = client.get(source_url)
                if resp.status_code < 400 and "text/html" in resp.headers.get("content-type", ""):
                    img_url = _extract_og_image(resp.text, str(resp.url))
                    if img_url:
                        img_resp = client.get(img_url)
                        ctype = img_resp.headers.get("content-type", "").split(";")[0].strip().lower()
                        if (
                            img_resp.status_code == 200
                            and ctype in ("image/png", "image/jpeg", "image/jpg", "image/webp")
                            and 5_000 < len(img_resp.content) < 2_500_000
                        ):
                            ext = "png" if "png" in ctype else "jpg"
                            out_img = visual_dir / f"job_{job_id}_hero.{ext}"
                            out_img.write_bytes(img_resp.content)
                            b64 = base64.b64encode(img_resp.content).decode("ascii")
                            hero_image_data_uri = f"data:{ctype};base64,{b64}"
        except Exception:
            hero_image_data_uri = None

    chart_bars = _extract_numeric_highlights(f"{title} {script_text}")

    return {
        "theme": theme,
        "heroImageDataUri": hero_image_data_uri,
        "chartBars": chart_bars,
        "layoutVariant": (job_id % 3),
    }
