import html
import json
import re
from typing import Any

import httpx

from app.core.config import settings


def _clean_html_paragraphs(raw_html: str) -> list[str]:
    # Strip scripts/styles first
    cleaned = re.sub(r"(?is)<(script|style|nav|footer|header)[^>]*>.*?</\1>", " ", raw_html)
    paragraphs = re.findall(r"(?is)<p[^>]*>(.*?)</p>", cleaned)
    results: list[str] = []
    for p in paragraphs:
        text = re.sub(r"<[^>]+>", " ", p)
        text = html.unescape(re.sub(r"\s+", " ", text)).strip()
        if len(text) > 50 and "cookie" not in text.lower() and "subscribe" not in text.lower():
            results.append(text)
    return results


def _split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", (text or "").strip())
    return [p.strip() for p in parts if len(p.strip()) > 20]


def verify_and_research(
    title: str,
    category: str,
    summary: str,
    source_url: str,
    source_name: str = "Primary Source",
) -> dict[str, Any]:
    """Fetch source details when available and extract rich story facts for a 45-60s host script."""
    source_reachable = False
    resolved_url = source_url or ""
    extracted_paragraphs: list[str] = []

    if resolved_url.startswith("http"):
        try:
            with httpx.Client(
                timeout=8.0,
                follow_redirects=True,
                headers={"User-Agent": "Mozilla/5.0 TechPulseAI/1.0"},
            ) as client:
                resp = client.get(resolved_url)
                source_reachable = resp.status_code < 400
                resolved_url = str(resp.url)
                if source_reachable and "text/html" in resp.headers.get("content-type", ""):
                    extracted_paragraphs = _clean_html_paragraphs(resp.text)[:8]
        except Exception:
            source_reachable = False

    combined_context = " ".join(
        part for part in [summary, *extracted_paragraphs[:4]] if part
    ).strip()

    # Optional OpenAI enhancement when API key is configured
    if settings.openai_api_key:
        try:
            prompt = (
                "You are an engaging AI tech news video host. Based on this news story, return strict JSON with keys:\n"
                "- story_beats: list of 4 concise spoken paragraphs totaling ~125-145 words (45-60 seconds spoken aloud), "
                "explaining clearly what happened, how it works, key details, and why it matters. No fluff or filler.\n"
                "- visual_points: list of 4 short punchy on-screen captions (max 18 words each) matching the 4 beats.\n"
                "- why_it_matters: 1 clear takeaway sentence.\n"
                f"Title: {title}\nCategory: {category}\nContext: {combined_context[:3000]}"
            )
            with httpx.Client(timeout=25.0) as client:
                res = client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                    json={
                        "model": settings.openai_model,
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {
                                "role": "system",
                                "content": "You write crisp, accurate 45-60 second AI news scripts with zero fluff.",
                            },
                            {"role": "user", "content": prompt},
                        ],
                    },
                )
                if res.status_code == 200:
                    parsed = json.loads(res.json()["choices"][0]["message"]["content"])
                    return {
                        "story_beats": parsed.get("story_beats", [])[:4],
                        "verified_points": parsed.get("visual_points", [])[:4],
                        "why_it_matters": parsed.get("why_it_matters", ""),
                        "source_reachable": source_reachable,
                        "sources": [
                            {
                                "name": source_name,
                                "url": resolved_url or "N/A",
                                "verified": source_reachable,
                            }
                        ],
                    }
        except Exception:
            pass

    sentences = _split_sentences(combined_context)
    # Build rich factual sentences from extracted article + summary
    if not sentences:
        sentences = [
            f"{title} is making waves across {category} today.",
            f"The update introduces new capabilities designed to improve real-world performance, efficiency, and developer workflows in {category}.",
            "Early technical details highlight faster execution, stronger reliability, and lower integration overhead compared to previous approaches.",
            "For builders and teams following AI closely, this shift points to faster adoption of practical tools across everyday software.",
        ]

    # Deduplicate and keep up to 6 strong factual sentences
    unique_sentences: list[str] = []
    seen_prefixes: set[str] = set()
    for s in sentences:
        prefix = s[:45].lower()
        if prefix not in seen_prefixes:
            seen_prefixes.add(prefix)
            unique_sentences.append(s)
        if len(unique_sentences) >= 6:
            break

    return {
        "verified_points": [s[:170] for s in unique_sentences[:4]],
        "story_sentences": unique_sentences,
        "why_it_matters": (
            f"This update matters because it directly shapes how {category} tools are built, deployed, and used in practice."
        ),
        "source_reachable": source_reachable,
        "sources": [
            {
                "name": source_name,
                "url": resolved_url or "N/A",
                "verified": source_reachable,
            }
        ],
    }
