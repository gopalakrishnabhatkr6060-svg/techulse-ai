import ast
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.services.manim_renderer import build_manim_scene_source
from app.services.scripts import _clean_card_text, generate_script_and_scenes


class TechPulseBackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._ctx = TestClient(app)
        cls.client = cls._ctx.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls._ctx.__exit__(None, None, None)

    def test_root_and_health(self) -> None:
        r_home = self.client.get("/")
        self.assertEqual(r_home.status_code, 200)
        self.assertEqual(r_home.json()["application"], "TechPulse AI")

        r_health = self.client.get("/api/health")
        self.assertEqual(r_health.status_code, 200)
        self.assertEqual(r_health.json()["status"], "healthy")
        self.assertIn("manim_ready", r_health.json())

    def test_dashboard_and_news_flow(self) -> None:
        r_news = self.client.get("/api/news")
        self.assertEqual(r_news.status_code, 200)
        stories = r_news.json()["stories"]
        self.assertGreater(len(stories), 0)

        story_id = stories[0]["id"]
        orig_saved = stories[0]["is_saved"]
        toggled = self.client.post(f"/api/news/{story_id}/save")
        self.assertEqual(toggled.status_code, 200)
        self.assertEqual(toggled.json()["is_saved"], not orig_saved)
        # Restore original saved flag
        self.client.post(f"/api/news/{story_id}/save")

        dash = self.client.get("/api/dashboard")
        self.assertEqual(dash.status_code, 200)
        self.assertIn("daily_target", dash.json())

    def test_schedule_and_settings_update(self) -> None:
        sched = self.client.get("/api/schedule").json()
        upd = self.client.put(
            "/api/schedule",
            json={
                "enabled": True,
                "daily_target": 3,
                "preferred_time": "06:00",
                "timezone": "Asia/Kolkata",
                "categories": ["AI & Machine Learning", "Generative AI"],
            },
        )
        self.assertEqual(upd.status_code, 200)
        self.assertTrue(upd.json()["enabled"])
        self.assertIsNotNone(upd.json()["next_run"])

        # Restore previous enabled state
        self.client.put(
            "/api/schedule",
            json={
                "enabled": sched["enabled"],
                "daily_target": sched["daily_target"],
                "preferred_time": sched["preferred_time"],
                "timezone": sched["timezone"],
                "categories": sched["categories"],
            },
        )

        cfg = self.client.get("/api/settings")
        self.assertEqual(cfg.status_code, 200)
        self.assertIn("Neural", cfg.json()["voice"])

    def test_job_validation_and_websocket(self) -> None:
        bad = self.client.post("/api/jobs", json={"category": "Generative AI"})
        self.assertEqual(bad.status_code, 400)

        missing = self.client.post("/api/jobs", json={"story_id": 999999})
        self.assertEqual(missing.status_code, 404)

        with patch("app.api.routes.enqueue_video_job") as mock_enqueue:
            created = self.client.post(
                "/api/jobs",
                json={"title": "Test Job Creation", "category": "Generative AI"},
            )
            self.assertEqual(created.status_code, 201)
            job_id = created.json()["id"]
            mock_enqueue.assert_called_once_with(job_id)
            self.client.delete(f"/api/videos/{job_id}")

        with self.client.websocket_connect("/api/ws/jobs") as ws:
            msg = ws.receive_json()
            self.assertIn("jobs", msg)

    def test_45_60s_script_and_clean_card_trim(self) -> None:
        bundle = generate_script_and_scenes(
            title="New Open Reasoning Model",
            category="AI & Machine Learning",
            research_notes={
                "verified_points": [
                    "Compact models now match frontier reasoning scores with low latency on consumer GPUs."
                ],
                "story_sentences": [
                    "Researchers released an open-weight reasoning model trained with reinforcement learning.",
                    "It solves coding and math problems locally with low latency.",
                ],
                "why_it_matters": "Developers can run capable reasoning pipelines privately.",
            },
        )
        words = len(bundle["script_text"].split())
        self.assertGreaterEqual(words, 115)
        self.assertLessEqual(words, 150)

        trimmed = _clean_card_text(
            "Recent distillation and reinforcement-learning techniques enable compact open-weight models to solve multi-step coding and math tasks locally with low latency and high reliability across devices.",
            max_chars=155,
        )
        self.assertTrue(trimmed.endswith("."))
        self.assertFalse(trimmed.endswith("with low"))

    def test_manim_scene_source_valid_python(self) -> None:
        source = build_manim_scene_source(
            {
                "jobId": 1,
                "theme": {
                    "bg": "#070914",
                    "accent": "#7C5CFC",
                    "secondary": "#38BDF8",
                    "highlight": "#C4B5FD",
                },
                "chartBars": [
                    {"label": "Speed", "value": 85},
                    {"label": "Efficiency", "value": 72},
                ],
                "heroImagePath": "",
                "scenes": [
                    {
                        "id": "hook",
                        "type": "hero_orbit",
                        "badge": "AI BREAKTHROUGH",
                        "headline_wrapped": "Open Reasoning Model",
                        "body_wrapped": "Runs locally with low latency.",
                        "durationInFrames": 150,
                    },
                    {
                        "id": "takeaway",
                        "type": "timeline_takeaway",
                        "badge": "KEY TAKEAWAY",
                        "headline_wrapped": "Faster Private AI",
                        "body_wrapped": "Developers gain full control.",
                        "durationInFrames": 150,
                    },
                ],
            }
        )
        ast.parse(source)
        self.assertNotIn("MathTex", source)
        self.assertIn("TechPulseManimScene", source)


if __name__ == "__main__":
    unittest.main()
