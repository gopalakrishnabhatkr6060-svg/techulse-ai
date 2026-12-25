import json
import shutil
import subprocess
import textwrap
from pathlib import Path
from typing import Any

from app.core.config import settings


def _wrap(text: str, width: int = 38, max_lines: int = 5) -> str:
    lines = textwrap.wrap(" ".join((text or "").split()), width=width)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        if len(lines[-1]) > 3:
            lines[-1] = lines[-1][: max(0, width - 3)].rstrip() + "..."
    return "\n".join(lines)


def build_manim_scene_source(payload: dict[str, Any]) -> str:
    """Generate a self-contained vertical 1080x1920 30 FPS Manim Python script."""
    serialized = json.dumps(payload, ensure_ascii=True)
    return f'''import json
import math
from pathlib import Path
from manim import *

PAYLOAD = json.loads({serialized!r})

config.pixel_width = 1080
config.pixel_height = 1920
config.frame_rate = 30
config.frame_width = 9.0
config.frame_height = 16.0


class TechPulseManimScene(Scene):
    def construct(self):
        theme = PAYLOAD.get("theme") or {{}}
        bg_hex = theme.get("bg", "#070914")
        accent_hex = theme.get("accent", "#7C5CFC")
        secondary_hex = theme.get("secondary", "#38BDF8")
        highlight_hex = theme.get("highlight", "#C4B5FD")
        card_hex = "#0E1629"

        self.camera.background_color = bg_hex

        # Subtle animated background grid
        grid = NumberPlane(
            x_range=[-5, 5, 1],
            y_range=[-9, 9, 1],
            background_line_style={{
                "stroke_color": highlight_hex,
                "stroke_width": 1,
                "stroke_opacity": 0.12,
            }},
            axis_config={{"stroke_opacity": 0}},
        )
        self.add(grid)

        scenes = PAYLOAD.get("scenes") or []
        chart_bars = PAYLOAD.get("chartBars") or [
            {{"label": "Speed", "value": 88}},
            {{"label": "Accuracy", "value": 92}},
            {{"label": "Scale", "value": 95}},
        ]
        hero_img_path = PAYLOAD.get("heroImagePath") or ""

        progress_bg = Rectangle(
            width=9.0, height=0.14, fill_color="#1E293B", fill_opacity=0.8, stroke_width=0
        ).move_to([0, -7.93, 0])
        self.add(progress_bg)

        total_scenes = max(1, len(scenes))

        for idx, sc in enumerate(scenes):
            dur = max(4.0, float(sc.get("durationInFrames", 270)) / 30.0)
            visual_type = sc.get("visualType", "hero_orbit")
            badge_txt = str(sc.get("badge", "TECHPULSE AI"))[:28]
            headline_txt = sc.get("headline_wrapped") or str(sc.get("headline", ""))
            body_txt = sc.get("body_wrapped") or str(sc.get("body", ""))

            # Top category pill
            pill_label = Text(badge_txt, font_size=26, weight=BOLD, color=WHITE)
            pill_box = RoundedRectangle(
                corner_radius=0.28,
                width=max(3.6, pill_label.width + 0.8),
                height=0.62,
                fill_color=card_hex,
                fill_opacity=0.92,
                stroke_color=accent_hex,
                stroke_width=2.5,
            )
            pill = VGroup(pill_box, pill_label).move_to([-2.0, 6.65, 0])
            pill.align_to([-4.0, 6.95, 0], UL)

            # Upper Visual Stage Container
            stage_box = RoundedRectangle(
                corner_radius=0.4,
                width=8.0,
                height=5.0,
                fill_color=card_hex,
                fill_opacity=0.9,
                stroke_color=secondary_hex,
                stroke_width=2,
            ).move_to([0, 3.0, 0])

            visual_group, anim_fn = self._build_visual(
                visual_type=visual_type,
                stage_center=stage_box.get_center(),
                accent_hex=accent_hex,
                secondary_hex=secondary_hex,
                highlight_hex=highlight_hex,
                chart_bars=chart_bars,
                hero_img_path=hero_img_path,
            )

            # Lower Story Card
            card_box = RoundedRectangle(
                corner_radius=0.4,
                width=8.0,
                height=5.1,
                fill_color=card_hex,
                fill_opacity=0.94,
                stroke_color=accent_hex,
                stroke_width=2.5,
            ).move_to([0, -2.9, 0])

            accent_bar = RoundedRectangle(
                corner_radius=0.05,
                width=1.2,
                height=0.1,
                fill_color=accent_hex,
                fill_opacity=1.0,
                stroke_width=0,
            ).move_to([-2.9, -0.9, 0])

            head_mob = Text(
                headline_txt,
                font_size=36,
                weight=BOLD,
                color=WHITE,
                line_spacing=1.15,
            )
            if head_mob.width > 7.1:
                head_mob.scale_to_fit_width(7.1)
            head_mob.next_to(accent_bar, DOWN, buff=0.25).align_to(accent_bar, LEFT)

            body_mob = Text(
                body_txt,
                font_size=26,
                color="#CBD5E1",
                line_spacing=1.25,
            )
            if body_mob.width > 7.1:
                body_mob.scale_to_fit_width(7.1)
            body_mob.next_to(head_mob, DOWN, buff=0.28).align_to(accent_bar, LEFT)

            prog_ratio = (idx + 1) / total_scenes
            prog_fill = Rectangle(
                width=9.0 * prog_ratio,
                height=0.14,
                fill_color=secondary_hex,
                fill_opacity=1.0,
                stroke_width=0,
            ).align_to([-4.5, -7.93, 0], DL)

            scene_objs = VGroup(pill, stage_box, visual_group, card_box, accent_bar, head_mob, body_mob, prog_fill)

            t_spent = 0.0
            self.play(
                FadeIn(pill, shift=DOWN * 0.2),
                FadeIn(stage_box, scale=0.96),
                FadeIn(card_box, shift=UP * 0.25),
                Create(accent_bar),
                FadeIn(prog_fill),
                run_time=0.6,
            )
            t_spent += 0.6

            self.play(
                Write(head_mob, run_time=0.7),
                FadeIn(body_mob, shift=UP * 0.15, run_time=0.7),
            )
            t_spent += 0.7

            t_spent += anim_fn(max(1.5, dur - t_spent - 0.45))

            remaining = max(0.1, dur - t_spent - 0.4)
            self.wait(remaining)
            self.play(FadeOut(scene_objs), run_time=0.4)

    def _build_visual(
        self,
        visual_type: str,
        stage_center,
        accent_hex: str,
        secondary_hex: str,
        highlight_hex: str,
        chart_bars: list,
        hero_img_path: str,
    ):
        cx, cy, _ = stage_center

        if visual_type == "hero_orbit":
            grp = VGroup()
            ring1 = DashedVMobject(Circle(radius=1.75, color=secondary_hex, stroke_width=3), num_dashes=28).move_to(stage_center)
            ring2 = Circle(radius=1.25, color=accent_hex, stroke_width=4).move_to(stage_center)
            grp.add(ring1, ring2)

            has_img = False
            if hero_img_path and Path(hero_img_path).exists():
                try:
                    img = ImageMobject(hero_img_path)
                    img.scale_to_fit_width(6.8)
                    if img.height > 4.2:
                        img.scale_to_fit_height(4.2)
                    img.move_to(stage_center)
                    img.set_opacity(0.85)
                    has_img = True
                except Exception:
                    has_img = False

            if not has_img:
                core = RoundedRectangle(
                    corner_radius=0.25,
                    width=1.05,
                    height=1.05,
                    fill_color=accent_hex,
                    fill_opacity=0.9,
                    stroke_color=WHITE,
                    stroke_width=3,
                ).move_to(stage_center)
                grp.add(core)

            def anim(budget):
                if has_img:
                    self.add(img)
                    self.bring_to_front(ring1, ring2)
                self.play(Create(ring1), Create(ring2), run_time=0.8)
                spin_t = min(3.0, max(0.8, budget - 0.8))
                self.play(
                    Rotate(ring1, angle=PI / 2),
                    Rotate(ring2, angle=-PI / 2),
                    run_time=spin_t,
                    rate_func=linear,
                )
                if has_img:
                    self.remove(img)
                return 0.8 + spin_t

            return grp, anim

        if visual_type == "neural_graph":
            layers = [[1.2, 0.0, -1.2], [1.5, 0.5, -0.5, -1.5], [1.0, 0.0, -1.0]]
            xs = [-2.5, 0.0, 2.5]
            nodes = []
            edges = VGroup()
            node_grp = VGroup()

            for lx, ys in zip(xs, layers):
                col = []
                for y in ys:
                    d = Dot(point=[cx + lx, cy + y, 0], radius=0.22, color=secondary_hex if lx == 0 else accent_hex)
                    d.set_stroke(WHITE, width=2)
                    col.append(d)
                    node_grp.add(d)
                nodes.append(col)

            for i in range(len(nodes) - 1):
                for n1 in nodes[i]:
                    for n2 in nodes[i + 1]:
                        edges.add(Line(n1.get_center(), n2.get_center(), color=highlight_hex, stroke_width=2, stroke_opacity=0.4))

            grp = VGroup(edges, node_grp)

            def anim(budget):
                self.play(Create(edges), FadeIn(node_grp, scale=0.85), run_time=0.9)
                pulses = [ShowPassingFlash(edge.copy().set_color(WHITE).set_stroke(width=4, opacity=1), time_width=0.4) for edge in edges[:8]]
                pulse_t = min(2.4, max(0.8, budget - 0.9))
                self.play(*pulses, run_time=pulse_t)
                return 0.9 + pulse_t

            return grp, anim

        if visual_type == "metrics_bars":
            items = chart_bars[:4]
            bars_grp = VGroup()
            rects = []
            labels = []
            n = len(items)
            spacing = 1.7
            start_x = cx - ((n - 1) * spacing) / 2.0
            base_y = cy - 1.45

            for i, item in enumerate(items):
                val = max(20, min(100, int(item.get("value", 80))))
                h = (val / 100.0) * 2.7
                x = start_x + i * spacing
                bar = RoundedRectangle(
                    corner_radius=0.14,
                    width=0.95,
                    height=h,
                    fill_color=accent_hex if i % 2 == 0 else secondary_hex,
                    fill_opacity=0.92,
                    stroke_color=WHITE,
                    stroke_width=1.5,
                ).move_to([x, base_y + h / 2.0, 0])
                pct = Text(f"{{val}}%", font_size=24, weight=BOLD, color=highlight_hex).next_to(bar, UP, buff=0.14)
                lbl = Text(str(item.get("label", ""))[:10], font_size=20, color=WHITE).move_to([x, base_y - 0.35, 0])
                rects.append(bar)
                labels.extend([pct, lbl])
                bars_grp.add(bar, pct, lbl)

            def anim(budget):
                self.play(
                    *[GrowFromEdge(r, DOWN) for r in rects],
                    *[FadeIn(l) for l in labels],
                    run_time=1.3,
                )
                return 1.3

            return bars_grp, anim

        if visual_type == "code_terminal":
            term = RoundedRectangle(
                corner_radius=0.25, width=7.2, height=4.1, fill_color="#050810", fill_opacity=0.98, stroke_color=secondary_hex, stroke_width=2
            ).move_to(stage_center)
            dots = VGroup(
                Dot([cx - 3.1, cy + 1.65, 0], color="#F43F5E", radius=0.1),
                Dot([cx - 2.75, cy + 1.65, 0], color="#FBBF24", radius=0.1),
                Dot([cx - 2.4, cy + 1.65, 0], color="#34D399", radius=0.1),
            )
            lines = [
                "$ techpulse analyze --verify",
                "[research] checking primary source",
                "[model] extracting technical facts",
                "[render] composing Manim 30fps",
                "[status] VERIFIED & READY",
            ]
            text_mobs = VGroup()
            for i, ln in enumerate(lines):
                t = Text(ln, font_size=23, color="#34D399" if i == 4 else (highlight_hex if i == 0 else "#CBD5E1"))
                t.move_to([cx, cy + 0.95 - i * 0.62, 0]).align_to([cx - 3.15, 0, 0], LEFT)
                text_mobs.add(t)

            grp = VGroup(term, dots, text_mobs)

            def anim(budget):
                self.play(FadeIn(term), FadeIn(dots), run_time=0.4)
                step_t = min(0.55, max(0.25, (budget - 0.5) / len(text_mobs)))
                for t in text_mobs:
                    self.play(AddTextLetterByLetter(t), run_time=step_t)
                return 0.4 + step_t * len(text_mobs)

            return grp, anim

        if visual_type == "radar_shield":
            rings = VGroup(*[Circle(radius=r, color=accent_hex if i % 2 == 0 else secondary_hex, stroke_width=2.5) for i, r in enumerate([1.95, 1.35, 0.75])]).move_to(stage_center)
            beam = Line(stage_center, [cx + 1.95, cy, 0], color=highlight_hex, stroke_width=4)
            core = Dot(stage_center, radius=0.22, color=secondary_hex)
            ping = Dot([cx + 1.0, cy + 0.8, 0], radius=0.14, color="#34D399")
            grp = VGroup(rings, beam, core, ping)

            def anim(budget):
                self.play(Create(rings), FadeIn(core, beam, ping), run_time=0.7)
                rot_t = min(2.8, max(0.8, budget - 0.7))
                self.play(Rotate(beam, angle=TAU, about_point=stage_center), Flash(ping, color="#34D399"), run_time=rot_t, rate_func=linear)
                return 0.7 + rot_t

            return grp, anim

        if visual_type == "waveform_diffusion":
            bars = VGroup()
            count = 16
            for i in range(count):
                h = 0.9 + 1.8 * abs(math.sin(i * 0.55))
                b = RoundedRectangle(
                    corner_radius=0.1,
                    width=0.25,
                    height=h,
                    fill_color=accent_hex if i % 2 == 0 else secondary_hex,
                    fill_opacity=0.9,
                    stroke_width=0,
                ).move_to([cx - 3.0 + i * 0.4, cy, 0])
                bars.add(b)

            def anim(budget):
                self.play(LaggedStart(*[GrowFromCenter(b) for b in bars], lag_ratio=0.05), run_time=1.0)
                pulse_t = min(2.0, max(0.6, budget - 1.0))
                self.play(bars.animate.stretch(1.25, 1), run_time=pulse_t / 2.0)
                self.play(bars.animate.stretch(0.8, 1), run_time=pulse_t / 2.0)
                return 1.0 + pulse_t

            return bars, anim

        # timeline_takeaway fallback
        steps = ["Source Verified", "Details Analyzed", "Ready in Library"]
        tl_grp = VGroup()
        rows = []
        for i, label in enumerate(steps):
            y = cy + 1.2 - i * 1.2
            c = Circle(radius=0.32, color=secondary_hex, fill_color=accent_hex, fill_opacity=0.9, stroke_width=3).move_to([cx - 2.6, y, 0])
            num = Text(str(i + 1), font_size=24, weight=BOLD, color=WHITE).move_to(c.get_center())
            txt = Text(label, font_size=30, weight=BOLD, color=WHITE).next_to(c, RIGHT, buff=0.4)
            row = VGroup(c, num, txt)
            rows.append(row)
            tl_grp.add(row)

        def anim(budget):
            for r in rows:
                self.play(FadeIn(r, shift=RIGHT * 0.3), run_time=0.55)
            return 0.55 * len(rows)

        return tl_grp, anim
'''


def render_with_manim(
    job_id: int,
    props: dict[str, Any],
    audio_file: Path,
    video_file: Path,
    thumb_file: Path,
) -> bool:
    """Render a 1080x1920 30 FPS MP4 via Manim, mux audio, and extract thumbnail PNG."""
    manim_exe = str(Path(settings.storage_dir).parent / "backend" / "venv" / "Scripts" / "manim.exe")
    if not Path(manim_exe).exists():
        manim_exe = shutil.which("manim") or "manim"

    ffmpeg = shutil.which("ffmpeg") or "ffmpeg"
    work_dir = Path(settings.storage_dir) / "renders" / f"manim_job_{job_id}"
    work_dir.mkdir(parents=True, exist_ok=True)
    script_file = work_dir / "scene.py"
    media_dir = work_dir / "media"

    # Prepare wrapped text & optional local hero image path
    hero_path = ""
    visual_dir = Path(settings.storage_dir) / "visuals"
    for ext in ("png", "jpg", "webp"):
        cand = visual_dir / f"job_{job_id}_hero.{ext}"
        if cand.exists():
            hero_path = str(cand)
            break

    scenes_out = []
    for sc in props.get("scenes") or []:
        sc_copy = dict(sc)
        sc_copy["headline_wrapped"] = _wrap(sc.get("headline", ""), width=28, max_lines=3)
        sc_copy["body_wrapped"] = _wrap(sc.get("body", ""), width=38, max_lines=4)
        scenes_out.append(sc_copy)

    manim_payload = {
        "jobId": job_id,
        "theme": props.get("theme"),
        "chartBars": props.get("chartBars"),
        "heroImagePath": hero_path,
        "scenes": scenes_out,
    }
    script_file.write_text(build_manim_scene_source(manim_payload), encoding="utf-8")

    # Render directly at 1080x1920 30fps (-r 1080,1920 --fps 30)
    cmd = [
        manim_exe,
        "render",
        "-qh",
        "-r",
        "1080,1920",
        "--fps",
        "30",
        "--media_dir",
        str(media_dir),
        str(script_file),
        "TechPulseManimScene",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=360)
    if proc.returncode != 0:
        raise RuntimeError(f"Manim render failed: {proc.stderr[-500:]}")

    rendered_mp4s = list(media_dir.rglob("TechPulseManimScene.mp4"))
    if not rendered_mp4s:
        raise RuntimeError("Manim did not produce TechPulseManimScene.mp4")

    silent_mp4 = rendered_mp4s[0]
    video_file.parent.mkdir(parents=True, exist_ok=True)
    thumb_file.parent.mkdir(parents=True, exist_ok=True)

    mux_cmd = [ffmpeg, "-y", "-i", str(silent_mp4)]
    if audio_file.exists():
        mux_cmd.extend(["-i", str(audio_file), "-c:v", "copy", "-c:a", "aac", "-shortest"])
    else:
        mux_cmd.extend(["-c:v", "copy"])
    mux_cmd.extend(["-movflags", "+faststart", str(video_file)])

    mux_proc = subprocess.run(mux_cmd, capture_output=True, text=True, timeout=90)
    if mux_proc.returncode != 0 or not video_file.exists():
        raise RuntimeError(f"FFmpeg mux failed: {mux_proc.stderr[-400:]}")

    subprocess.run(
        [ffmpeg, "-y", "-i", str(video_file), "-ss", "00:00:02", "-vframes", "1", str(thumb_file)],
        capture_output=True,
        text=True,
        timeout=30,
    )
    return True
