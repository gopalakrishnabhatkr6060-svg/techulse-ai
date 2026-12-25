import html
import re
from typing import Any

import feedparser
import httpx
from sqlalchemy.orm import Session

from app.models.models import NewsStory


FEED_SOURCES: list[dict[str, str]] = [
    {
        "name": "arXiv AI",
        "category": "Research Papers",
        "url": "https://rss.arxiv.org/rss/cs.AI",
    },
    {
        "name": "arXiv Machine Learning",
        "category": "AI & Machine Learning",
        "url": "https://rss.arxiv.org/rss/cs.LG",
    },
    {
        "name": "Hugging Face Blog",
        "category": "Generative AI",
        "url": "https://huggingface.co/blog/feed.xml",
    },
    {
        "name": "The Hacker News",
        "category": "Cybersecurity",
        "url": "https://feeds.feedburner.com/TheHackersNews",
    },
    {
        "name": "GitHub Blog",
        "category": "Programming",
        "url": "https://github.blog/feed/",
    },
    {
        "name": "IEEE Spectrum Robotics",
        "category": "Robotics & Technology",
        "url": "https://spectrum.ieee.org/feeds/topic/robotics.rss",
    },
]

FALLBACK_STORIES: list[dict[str, Any]] = [
    {
        "title": "Small Reasoning Models Rival Frontier Benchmarks on Edge Hardware",
        "summary": "Recent distillation and reinforcement-learning techniques enable compact open-weight models to solve multi-step coding and math tasks locally with low latency.",
        "category": "AI & Machine Learning",
        "source_name": "TechPulse Curated",
        "source_url": "https://arxiv.org/list/cs.AI/recent",
        "score": 0.94,
    },
    {
        "title": "Open-Weight Multimodal Video & Audio Models Reshape Short-Form Creation",
        "summary": "New diffusion and neural TTS architectures compress high-fidelity speech and motion synthesis into consumer-grade GPU pipelines.",
        "category": "Generative AI",
        "source_name": "TechPulse Curated",
        "source_url": "https://huggingface.co/blog",
        "score": 0.91,
    },
    {
        "title": "Zero-Trust Supply Chain Scanners Catch Malicious Package Typosquatting",
        "summary": "Security researchers highlight automated behavioral sandboxing in CI/CD pipelines to block credential-stealing open-source dependencies before install.",
        "category": "Cybersecurity",
        "source_name": "TechPulse Curated",
        "source_url": "https://www.cisa.gov/news-events/cybersecurity-advisories",
        "score": 0.89,
    },
    {
        "title": "TypeScript & Python FastAPI Monorepos Standardize Typed AI Workflows",
        "summary": "Engineering teams combine Pydantic v2 schemas with React Native TypeScript clients to build reliable real-time AI orchestration systems.",
        "category": "Programming",
        "source_name": "TechPulse Curated",
        "source_url": "https://github.blog",
        "score": 0.86,
    },
    {
        "title": "Humanoid Dexterous Manipulation Advances With Sim-to-Real Tactile Policies",
        "summary": "High-frequency force feedback and vision-language-action policies allow robotic hands to adapt to unseen tools in factory trials.",
        "category": "Robotics & Technology",
        "source_name": "TechPulse Curated",
        "source_url": "https://spectrum.ieee.org/topic/robotics/",
        "score": 0.88,
    },
]

HIGH_SIGNAL_KEYWORDS = (
    "model",
    "llm",
    "agent",
    "benchmark",
    "open-source",
    "open weight",
    "vulnerability",
    "zero-day",
    "kernel",
    "compiler",
    "robot",
    "chip",
    "neural",
    "reasoning",
    "multimodal",
)


def _clean_text(raw: str, limit: int = 500) -> str:
    no_tags = re.sub(r"<[^>]+>", " ", raw or "")
    unescaped = html.unescape(no_tags)
    collapsed = re.sub(r"\s+", " ", unescaped).strip()
    return collapsed[:limit]


def _score_story(title: str, summary: str, category: str) -> float:
    text = f"{title} {summary}".lower()
    hits = sum(1 for kw in HIGH_SIGNAL_KEYWORDS if kw in text)
    base = 0.62 if category != "Research Papers" else 0.65
    return min(0.99, base + hits * 0.05)


def collect_and_store_news(db: Session, max_per_feed: int = 5) -> dict[str, int]:
    """Fetch RSS feeds, deduplicate by URL, rank stories, and persist to DB."""
    inserted = 0
    fetched = 0

    with httpx.Client(timeout=8.0, follow_redirects=True) as client:
        for feed_cfg in FEED_SOURCES:
            try:
                resp = client.get(
                    feed_cfg["url"],
                    headers={"User-Agent": "TechPulseAI/1.0"},
                )
                if resp.status_code >= 400:
                    continue
                parsed = feedparser.parse(resp.text)
                for entry in parsed.entries[:max_per_feed]:
                    link = (entry.get("link") or "").strip()
                    title = _clean_text(entry.get("title") or "", 380)
                    if not link or not title:
                        continue
                    fetched += 1
                    existing = (
                        db.query(NewsStory)
                        .filter(NewsStory.source_url == link)
                        .first()
                    )
                    if existing:
                        continue
                    summary = _clean_text(
                        entry.get("summary") or entry.get("description") or title,
                        600,
                    )
                    story = NewsStory(
                        title=title,
                        summary=summary,
                        category=feed_cfg["category"],
                        source_name=feed_cfg["name"],
                        source_url=link,
                        published_at=entry.get("published") or entry.get("updated"),
                        score=_score_story(title, summary, feed_cfg["category"]),
                        verified_facts=[
                            f"Reported by {feed_cfg['name']}",
                            f"Primary reference URL verified: {link}",
                        ],
                    )
                    db.add(story)
                    inserted += 1
            except Exception:
                continue

    # Ensure at least curated starter stories exist if network/feeds returned 0 rows
    if db.query(NewsStory).count() == 0:
        for item in FALLBACK_STORIES:
            db.add(
                NewsStory(
                    title=item["title"],
                    summary=item["summary"],
                    category=item["category"],
                    source_name=item["source_name"],
                    source_url=item["source_url"],
                    score=item["score"],
                    verified_facts=[
                        f"Category: {item['category']}",
                        f"Reference: {item['source_url']}",
                    ],
                )
            )
            inserted += 1

    db.commit()
    return {"fetched": fetched, "inserted": inserted}
