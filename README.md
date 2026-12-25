# TechPulse AI

Android-first autonomous technology news discovery, research, AI narration, and 1080x1920 vertical video production studio.

## Structure
- `mobile/` — React Native + Expo Router TypeScript mobile app
- `backend/` — Python FastAPI API, SQLAlchemy ORM, RSS/research/script/TTS/render pipeline, Celery worker & scheduler
- `video-engine/` — Node.js + Remotion 1080x1920 30 FPS motion-graphics renderer
- `infrastructure/` — Docker Compose + PostgreSQL + Redis setup
- `shared/` — Shared TypeScript domain types
- `storage/` — Local SQLite DB (in local dev), generated narration WAVs, thumbnails, and MP4 videos

## Local Run (Windows 11)
1. Backend:
   ```powershell
   cd D:\techpulse-ai\backend
   .\venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
2. Mobile:
   ```powershell
   cd D:\techpulse-ai\mobile
   npx.cmd expo start
   ```
