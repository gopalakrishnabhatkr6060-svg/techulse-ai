export type JobStatus =
  | "PENDING"
  | "RESEARCHING"
  | "SCRIPTING"
  | "GENERATING_AUDIO"
  | "GENERATING_VISUALS"
  | "RENDERING"
  | "UPLOADING"
  | "COMPLETED"
  | "FAILED";

export interface NewsStory {
  id: number;
  title: string;
  summary: string;
  category: string;
  source_name: string;
  source_url: string;
  published_at: string | null;
  score: number;
  is_saved: boolean;
  verified_facts: string[];
  created_at: string;
}

export interface VideoJob {
  id: number;
  story_id: number | null;
  title: string;
  category: string;
  status: JobStatus;
  progress: number;
  current_step: string;
  retry_count: number;
  error_message: string | null;
  hook: string;
  script_text: string;
  scene_plan: Array<Record<string, unknown>>;
  sources: Array<{ name: string; url: string; verified?: boolean }>;
  research_notes: Record<string, unknown>;
  audio_url: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number;
  render_engine: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}
