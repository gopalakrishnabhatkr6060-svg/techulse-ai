from typing import Any


CATEGORY_ACCENTS: dict[str, str] = {
    "AI & Machine Learning": "#7C5CFC",
    "Generative AI": "#EC4899",
    "Cybersecurity": "#F43F5E",
    "Programming": "#10B981",
    "Robotics & Technology": "#F59E0B",
    "Research Papers": "#06B6D4",
}

CATEGORY_SECONDARIES: dict[str, str] = {
    "AI & Machine Learning": "#38BDF8",
    "Generative AI": "#A855F7",
    "Cybersecurity": "#FB923C",
    "Programming": "#22D3EE",
    "Robotics & Technology": "#38BDF8",
    "Research Papers": "#818CF8",
}

VISUAL_TYPES_BY_CATEGORY: dict[str, list[str]] = {
    "AI & Machine Learning": ["hero_orbit", "neural_graph", "metrics_bars", "code_terminal", "timeline_takeaway"],
    "Generative AI": ["hero_orbit", "waveform_diffusion", "neural_graph", "metrics_bars", "timeline_takeaway"],
    "Cybersecurity": ["hero_orbit", "radar_shield", "code_terminal", "metrics_bars", "timeline_takeaway"],
    "Programming": ["hero_orbit", "code_terminal", "neural_graph", "metrics_bars", "timeline_takeaway"],
    "Robotics & Technology": ["hero_orbit", "radar_shield", "metrics_bars", "neural_graph", "timeline_takeaway"],
    "Research Papers": ["hero_orbit", "neural_graph", "metrics_bars", "waveform_diffusion", "timeline_takeaway"],
}


def _word_count(text: str) -> int:
    return len(text.split())


def _clean_card_text(text: str, max_chars: int = 155) -> str:
    cleaned = " ".join((text or "").split())
    if len(cleaned) <= max_chars:
        return cleaned
    cut = cleaned[:max_chars]
    last_period = max(cut.rfind("."), cut.rfind("!"), cut.rfind("?"))
    if last_period >= 55:
        return cut[: last_period + 1]
    last_space = cut.rfind(" ")
    if last_space > 35:
        return cut[:last_space].rstrip(",;:-") + "."
    return cut + "."


def generate_script_and_scenes(
    title: str,
    category: str,
    research_notes: dict[str, Any],
    job_id: int = 1,
) -> dict[str, Any]:
    """Generate a 45-60s natural AI news host script and 5 visually distinct dynamic scenes."""
    accent = CATEGORY_ACCENTS.get(category, "#7C5CFC")
    secondary = CATEGORY_SECONDARIES.get(category, "#38BDF8")
    story_beats: list[str] = research_notes.get("story_beats") or []
    story_sentences: list[str] = research_notes.get("story_sentences") or []
    points: list[str] = research_notes.get("verified_points") or [title]
    why_it_matters: str = research_notes.get("why_it_matters") or (
        f"This marks an important step forward for teams building with {category}."
    )

    if len(story_beats) >= 3:
        beats = story_beats[:4]
    else:
        beat_1 = f"Big news in {category}: {title}."
        beat_2 = " ".join(story_sentences[:2]) if story_sentences else points[0]
        beat_3 = (
            " ".join(story_sentences[2:4])
            if len(story_sentences) > 2
            else (
                f"Under the hood, the update focuses on practical speed, accuracy, and real-world reliability in {category}."
            )
        )
        beat_4 = (
            " ".join(story_sentences[4:6])
            if len(story_sentences) > 4
            else why_it_matters
        )
        beats = [beat_1, beat_2, beat_3, beat_4]

    expansion_lines = [
        f"What stands out most is how this changes day-to-day workflows for engineers and creators working in {category}.",
        "Instead of staying confined to lab benchmarks, these improvements are aimed directly at faster, more reliable real-world deployment.",
        "As adoption grows over the coming weeks, expect more teams to test how this fits into their production stack.",
        "Keeping an eye on early benchmarks and community feedback will show where this delivers the biggest practical gains.",
    ]

    script_text = " ".join(b.strip() for b in beats if b.strip())
    exp_idx = 0
    while _word_count(script_text) < 120 and exp_idx < len(expansion_lines):
        beats[min(2 + (exp_idx % 2), len(beats) - 1)] += " " + expansion_lines[exp_idx]
        script_text = " ".join(b.strip() for b in beats if b.strip())
        exp_idx += 1

    words = script_text.split()
    if len(words) > 148:
        trimmed = " ".join(words[:145])
        last_period = max(trimmed.rfind("."), trimmed.rfind("!"), trimmed.rfind("?"))
        if last_period > 40:
            script_text = trimmed[: last_period + 1]
        else:
            script_text = trimmed + "."

    # Rotate visual archetypes per job_id so consecutive videos even in the same category look fresh
    base_visuals = VISUAL_TYPES_BY_CATEGORY.get(
        category,
        ["hero_orbit", "neural_graph", "metrics_bars", "code_terminal", "timeline_takeaway"],
    )
    middle_visuals = base_visuals[1:-1]
    shift = max(0, job_id - 1) % len(middle_visuals)
    rotated_middle = middle_visuals[shift:] + middle_visuals[:shift]
    visual_sequence = [base_visuals[0], *rotated_middle, base_visuals[-1]]

    visual_bodies = [
        _clean_card_text(points[0] if len(points) > 0 else beats[0], 130),
        _clean_card_text(beats[1] if len(beats) > 1 else points[0], 145),
        _clean_card_text(beats[2] if len(beats) > 2 else points[1], 145),
        _clean_card_text(
            "As adoption grows, engineering teams are putting these capabilities straight into production.",
            145,
        ),
        _clean_card_text(why_it_matters, 145),
    ]

    headlines = [
        title[:105],
        "What Happened",
        "How It Works",
        "Performance & Impact",
        "Why It Matters",
    ]

    scene_plan = []
    for idx in range(5):
        scene_plan.append(
            {
                "id": f"scene-{idx + 1}",
                "type": "hook" if idx == 0 else ("outro" if idx == 4 else "story"),
                "visualType": visual_sequence[idx],
                "badge": category.upper(),
                "headline": headlines[idx],
                "body": visual_bodies[idx],
                "durationInFrames": 270 if idx in (0, 4) else 330,
                "accentColor": accent,
                "secondaryColor": secondary,
            }
        )

    return {
        "hook": beats[0],
        "script_text": script_text,
        "scene_plan": scene_plan,
    }
