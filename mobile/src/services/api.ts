import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

function resolveDefaultApiUrl(): string {
  const extraUrl =
    typeof Constants.expoConfig?.extra?.apiUrl === "string"
      ? Constants.expoConfig.extra.apiUrl.trim().replace(/\/+$/, "")
      : "";
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  const preferredHttps = [extraUrl, envUrl].find((u) => u && u.startsWith("https://"));

  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.hostname) {
    const { hostname, protocol } = window.location;
    if (protocol === "https:" && preferredHttps) {
      return preferredHttps;
    }
    return `http://${hostname}:8000`;
  }

  // Prefer live manifest extra.apiUrl or EXPO_PUBLIC_API_URL HTTPS tunnel (works in Expo Go tunnel/LAN and APKs).
  if (preferredHttps) {
    return preferredHttps;
  }

  const hostUri =
    Constants.expoConfig?.hostUri ?? Constants.expoGoConfig?.debuggerHost;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (
      host &&
      !host.includes("exp.direct") &&
      !host.includes("ngrok") &&
      !host.includes("expo.dev")
    ) {
      return `http://${host}:8000`;
    }
  }

  if (envUrl) {
    return envUrl;
  }

  if (Platform.OS === "android") {
    return "http://10.0.2.2:8000";
  }

  return "http://127.0.0.1:8000";
}

function readPersistedApiUrl(): string {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem("techpulse_api_url") || "";
    }
    if (Platform.OS !== "web") {
      const f = new File(Paths.document, "techpulse_api.txt");
      if (f.exists) {
        return f.textSync().trim();
      }
    }
  } catch {
    // ignore persistence errors
  }
  return "";
}

function writePersistedApiUrl(url: string): void {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem("techpulse_api_url", url);
    } else if (Platform.OS !== "web") {
      const f = new File(Paths.document, "techpulse_api.txt");
      f.write(url);
    }
  } catch {
    // ignore persistence errors
  }
}

let activeBaseUrl = readPersistedApiUrl() || resolveDefaultApiUrl();

export function getApiBaseUrl(): string {
  return activeBaseUrl;
}

export function setApiBaseUrl(nextUrl: string): string {
  const cleaned = nextUrl.trim().replace(/\/+$/, "");
  if (cleaned) {
    activeBaseUrl = cleaned;
    writePersistedApiUrl(cleaned);
  }
  return activeBaseUrl;
}

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `${activeBaseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
}

export const CATEGORIES = [
  "AI & Machine Learning",
  "Generative AI",
  "Cybersecurity",
  "Programming",
  "Robotics & Technology",
  "Research Papers",
] as const;

export type HealthData = {
  status: string;
  timestamp: string;
  database: string;
  database_backend: string;
  queue_mode: string;
  manim_ready?: boolean;
  remotion_ready: boolean;
  ffmpeg_ready: boolean;
};

export type NewsStory = {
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
};

export type VideoJob = {
  id: number;
  story_id: number | null;
  title: string;
  category: string;
  status: string;
  progress: number;
  current_step: string;
  retry_count: number;
  error_message: string | null;
  hook: string;
  script_text: string;
  scene_plan: {
    id?: string;
    type?: string;
    badge?: string;
    headline?: string;
    body?: string;
    durationInFrames?: number;
  }[];
  sources: { name: string; url: string; verified?: boolean }[];
  research_notes: {
    verified_points?: string[];
    why_it_matters?: string;
    caution_note?: string;
  };
  audio_url: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number;
  render_engine: string;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type VideoSummary = {
  id: number;
  title: string;
  category: string;
  status: string;
  created_at: string;
  thumbnail_url: string | null;
  video_url: string | null;
  duration_seconds: number;
};

export type DashboardData = {
  today_generated: number;
  daily_target: number;
  jobs_running: number;
  jobs_queued: number;
  schedule_enabled: boolean;
  next_run: string | null;
  latest_videos: VideoSummary[];
  active_jobs: VideoJob[];
  total_stories: number;
};

export type ScheduleConfig = {
  enabled: boolean;
  daily_target: number;
  preferred_time: string;
  timezone: string;
  categories: string[];
  next_run: string | null;
  last_run_at: string | null;
};

export type AppSettings = {
  voice: string;
  language: string;
  video_template: string;
  notifications_enabled: boolean;
  auto_publish: boolean;
};

async function request<T>(
  path: string,
  options?: { method?: string; body?: unknown; timeoutMs?: number }
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options?.timeoutMs ?? 12000
  );

  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (activeBaseUrl.includes("ngrok")) {
      headers["ngrok-skip-browser-warning"] = "true";
    }
    if (options?.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${activeBaseUrl}${path}`, {
      method: options?.method ?? "GET",
      headers,
      body:
        options?.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(
        text ? `Server ${response.status}: ${text}` : `Server error: ${response.status}`
      );
    }

    return (await response.json()) as T;
  } catch (err) {
    // Auto-fallback for local Web, Android Emulator, or LAN Wi-Fi if tunnel host is unreachable
    const candidates =
      Platform.OS === "web"
        ? ["http://127.0.0.1:8000"]
        : Platform.OS === "android"
        ? ["http://192.168.1.34:8000", "http://10.0.2.2:8000"]
        : ["http://192.168.1.34:8000"];

    if (options?.method === undefined) {
      for (const fallbackUrl of candidates) {
        if (activeBaseUrl === fallbackUrl) continue;
        try {
          const fbRes = await fetch(`${fallbackUrl}${path}`, {
            method: "GET",
            headers: { Accept: "application/json" },
          });
          if (fbRes.ok) {
            activeBaseUrl = fallbackUrl;
            return (await fbRes.json()) as T;
          }
        } catch {
          // try next fallback
        }
      }
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  health: () => request<HealthData>("/api/health"),

  dashboard: () => request<DashboardData>("/api/dashboard"),

  news: (category?: string, savedOnly = false) => {
    const params = new URLSearchParams();
    if (category && category !== "All") params.set("category", category);
    if (savedOnly) params.set("saved_only", "true");
    const qs = params.toString();
    return request<{ stories: NewsStory[]; total: number }>(
      `/api/news${qs ? `?${qs}` : ""}`
    );
  },

  refreshNews: () =>
    request<{ status: string; fetched: number; inserted: number; total: number }>(
      "/api/news/refresh",
      { method: "POST", timeoutMs: 25000 }
    ),

  toggleSaveStory: (storyId: number) =>
    request<NewsStory>(`/api/news/${storyId}/save`, { method: "POST" }),

  jobs: () => request<{ jobs: VideoJob[]; total: number }>("/api/jobs"),

  job: (jobId: number) => request<VideoJob>(`/api/jobs/${jobId}`),

  createJob: (payload: {
    story_id?: number;
    title?: string;
    category?: string;
    source_url?: string;
  }) =>
    request<VideoJob>("/api/jobs", {
      method: "POST",
      body: payload,
    }),

  retryJob: (jobId: number) =>
    request<VideoJob>(`/api/jobs/${jobId}/retry`, { method: "POST" }),

  videos: () => request<{ videos: VideoJob[]; total: number }>("/api/videos"),

  deleteVideo: (jobId: number) =>
    request<{ deleted: boolean; id: number }>(`/api/videos/${jobId}`, {
      method: "DELETE",
    }),

  schedule: () => request<ScheduleConfig>("/api/schedule"),

  updateSchedule: (payload: {
    enabled: boolean;
    daily_target: number;
    preferred_time: string;
    timezone: string;
    categories: string[];
  }) =>
    request<ScheduleConfig>("/api/schedule", {
      method: "PUT",
      body: payload,
    }),

  runScheduleNow: () =>
    request<{ status: string; created_job_ids: number[]; count: number }>(
      "/api/schedule/run-now",
      { method: "POST", timeoutMs: 25000 }
    ),

  settings: () => request<AppSettings>("/api/settings"),

  updateSettings: (payload: AppSettings) =>
    request<AppSettings>("/api/settings", {
      method: "PUT",
      body: payload,
    }),
};
