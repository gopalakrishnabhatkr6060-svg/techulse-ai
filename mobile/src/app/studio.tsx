import { Ionicons } from "@expo/vector-icons";
import { Href, useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, CATEGORIES, getApiBaseUrl, VideoJob } from "@/services/api";
import { useJobNotifications } from "@/hooks/useJobNotifications";

const STATUS_COLORS: Record<string, string> = {
  PENDING: "#FBBF24",
  RESEARCHING: "#38BDF8",
  SCRIPTING: "#A78BFA",
  GENERATING_AUDIO: "#38BDF8",
  GENERATING_VISUALS: "#7C5CFC",
  RENDERING: "#7C5CFC",
  UPLOADING: "#34D399",
  COMPLETED: "#34D399",
  FAILED: "#F43F5E",
};

const QUICK_TOPICS = [
  {
    title: "How Small Reasoning Models Run Locally on Edge Devices",
    category: "AI & Machine Learning",
  },
  {
    title: "Open-Weight Neural TTS & Motion Graphics Pipelines",
    category: "Generative AI",
  },
  {
    title: "Defending CI/CD Pipelines Against Malicious Package Attacks",
    category: "Cybersecurity",
  },
];

export default function StudioScreen() {
  const router = useRouter();
  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useJobNotifications(jobs, true);

  const loadJobs = useCallback(async () => {
    try {
      const res = await api.jobs();
      setJobs(res.jobs);
    } catch {
      // keep previous jobs visible
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadJobs();
    }, [loadJobs])
  );

  const hasActive = jobs.some(
    (j) => j.status !== "COMPLETED" && j.status !== "FAILED"
  );

  useEffect(() => {
    if (!hasActive) return;

    let ws: WebSocket | null = null;
    let fallbackTimer: ReturnType<typeof setInterval> | null = null;

    try {
      const wsBase = getApiBaseUrl().replace(/^http/, "ws");
      ws = new WebSocket(`${wsBase}/api/ws/jobs`);
      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (Array.isArray(parsed.jobs)) {
            setJobs(parsed.jobs);
          }
        } catch {
          // ignore malformed frames
        }
      };
      ws.onerror = () => {
        if (!fallbackTimer) {
          fallbackTimer = setInterval(loadJobs, 2500);
        }
      };
    } catch {
      fallbackTimer = setInterval(loadJobs, 2500);
    }

    return () => {
      ws?.close();
      if (fallbackTimer) clearInterval(fallbackTimer);
    };
  }, [hasActive, loadJobs]);

  const handleCreateCustomJob = async () => {
    const trimmed = topic.trim();
    if (!trimmed) {
      Alert.alert("Topic Required", "Enter a tech topic or select a story in Discover.");
      return;
    }
    setSubmitting(true);
    try {
      await api.createJob({ title: trimmed, category });
      setTopic("");
      await loadJobs();
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to start job");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = async (jobId: number) => {
    try {
      await api.retryJob(jobId);
      await loadJobs();
    } catch (err) {
      Alert.alert("Retry Failed", err instanceof Error ? err.message : "Unable to retry");
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadJobs();
            }}
            tintColor="#7C5CFC"
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.title}>Production Studio</Text>
          <Text style={styles.subtitle}>
            Research → Script → AI Voice → Remotion / FFmpeg Render
          </Text>
        </View>

        <View style={styles.composer}>
          <Text style={styles.composerLabel}>NEW AUTONOMOUS SHORT</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. How Reasoning Models Plan Multi-Step Code Edits"
            placeholderTextColor="#64748B"
            value={topic}
            onChangeText={setTopic}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 10 }}
          >
            {QUICK_TOPICS.map((preset) => (
              <Pressable
                key={preset.title}
                style={styles.presetPill}
                onPress={() => {
                  setTopic(preset.title);
                  setCategory(preset.category);
                }}
              >
                <Text style={styles.presetPillText} numberOfLines={1}>
                  + {preset.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 10 }}
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.catChip, active && styles.catChipActive]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.catText, active && styles.catTextActive]}>
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            style={styles.startBtn}
            onPress={handleCreateCustomJob}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                <Text style={styles.startBtnText}>Start Production Pipeline</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pipeline Queue</Text>
          <Text style={styles.hint}>
            {hasActive ? "LIVE POLLING" : `${jobs.length} TOTAL`}
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color="#7C5CFC" style={{ marginTop: 30 }} />
        ) : jobs.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="layers-outline" size={34} color="#64748B" />
            <Text style={styles.emptyTitle}>No production jobs yet</Text>
            <Text style={styles.emptyText}>
              Create a topic above or tap Generate Video in Discover.
            </Text>
          </View>
        ) : (
          jobs.map((job) => {
            const color = STATUS_COLORS[job.status] || "#94A3B8";
            const expanded = expandedId === job.id;
            return (
              <View key={job.id} style={styles.jobCard}>
                <Pressable
                  onPress={() => setExpandedId(expanded ? null : job.id)}
                >
                  <View style={styles.jobTop}>
                    <Text style={styles.jobId}>JOB #{job.id}</Text>
                    <View
                      style={[
                        styles.statusPill,
                        { borderColor: color, backgroundColor: `${color}22` },
                      ]}
                    >
                      <Text style={[styles.statusText, { color }]}>
                        {job.status}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.jobTitle}>{job.title}</Text>
                  <Text style={styles.jobStep}>
                    {job.current_step} • {job.progress}%
                  </Text>

                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressBar,
                        { width: `${job.progress}%`, backgroundColor: color },
                      ]}
                    />
                  </View>
                </Pressable>

                {job.error_message && (
                  <Text style={styles.errMsg}>{job.error_message}</Text>
                )}

                {expanded && (
                  <View style={styles.details}>
                    {job.hook !== "" && (
                      <>
                        <Text style={styles.detailHeading}>HOOK</Text>
                        <Text style={styles.detailBody}>{job.hook}</Text>
                      </>
                    )}
                    {job.script_text !== "" && (
                      <>
                        <Text style={styles.detailHeading}>NARRATION SCRIPT</Text>
                        <Text style={styles.detailBody}>{job.script_text}</Text>
                      </>
                    )}
                    {job.scene_plan?.length > 0 && (
                      <>
                        <Text style={styles.detailHeading}>
                          SCENE PLAN ({job.scene_plan.length} SCENES •{" "}
                          {job.render_engine.toUpperCase()})
                        </Text>
                        {job.scene_plan.map((s, idx) => (
                          <Text key={idx} style={styles.sceneLine}>
                            • {s.badge || s.type}: {s.headline}
                          </Text>
                        ))}
                      </>
                    )}
                  </View>
                )}

                <View style={styles.jobActions}>
                  <Pressable
                    style={styles.detailToggle}
                    onPress={() => setExpandedId(expanded ? null : job.id)}
                  >
                    <Text style={styles.detailToggleText}>
                      {expanded ? "Hide Details" : "Inspect Script & Scenes"}
                    </Text>
                  </Pressable>

                  {job.status === "COMPLETED" && (
                    <Pressable
                      style={styles.watchBtn}
                      onPress={() => router.push("/library" as Href)}
                    >
                      <Ionicons name="play" size={14} color="#FFFFFF" />
                      <Text style={styles.watchBtnText}>Watch</Text>
                    </Pressable>
                  )}

                  {job.status === "FAILED" && (
                    <Pressable
                      style={styles.retryBtn}
                      onPress={() => handleRetry(job.id)}
                    >
                      <Ionicons name="refresh" size={14} color="#FFFFFF" />
                      <Text style={styles.watchBtnText}>Retry</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: 35 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#080B14" },
  container: { flex: 1, paddingHorizontal: 18 },
  header: { paddingTop: 14, paddingBottom: 14 },
  title: { color: "#F8FAFC", fontSize: 24, fontWeight: "900" },
  subtitle: { color: "#94A3B8", fontSize: 12, marginTop: 3 },
  composer: {
    backgroundColor: "#111827",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
  },
  composerLabel: {
    color: "#C4B5FD",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  input: {
    backgroundColor: "#080B14",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 12,
    color: "#F8FAFC",
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13,
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#172033",
    borderWidth: 1,
    borderColor: "#253047",
    marginRight: 7,
  },
  catChipActive: { backgroundColor: "#7C5CFC", borderColor: "#7C5CFC" },
  catText: { color: "#94A3B8", fontSize: 11, fontWeight: "700" },
  catTextActive: { color: "#FFFFFF" },
  presetPill: {
    backgroundColor: "#0E1628",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
    maxWidth: 230,
  },
  presetPillText: { color: "#38BDF8", fontSize: 11, fontWeight: "600" },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#7C5CFC",
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 14,
  },
  startBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: { color: "#F8FAFC", fontSize: 17, fontWeight: "800" },
  hint: { color: "#38BDF8", fontSize: 10, fontWeight: "800" },
  jobCard: {
    backgroundColor: "#111827",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
  },
  jobTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  jobId: { color: "#64748B", fontSize: 11, fontWeight: "800" },
  statusPill: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusText: { fontSize: 9, fontWeight: "900" },
  jobTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "800" },
  jobStep: { color: "#94A3B8", fontSize: 11, marginTop: 6 },
  progressTrack: {
    height: 6,
    borderRadius: 6,
    backgroundColor: "#172033",
    overflow: "hidden",
    marginTop: 10,
  },
  progressBar: { height: "100%", borderRadius: 6 },
  errMsg: { color: "#FCA5A5", fontSize: 11, marginTop: 8 },
  details: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#253047",
  },
  detailHeading: {
    color: "#C4B5FD",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 4,
  },
  detailBody: { color: "#CBD5E1", fontSize: 12, lineHeight: 18 },
  sceneLine: { color: "#94A3B8", fontSize: 11, marginTop: 3 },
  jobActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  detailToggle: { paddingVertical: 6 },
  detailToggleText: { color: "#38BDF8", fontSize: 11, fontWeight: "700" },
  watchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#10B981",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F43F5E",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  watchBtnText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  emptyBox: {
    alignItems: "center",
    backgroundColor: "#111827",
    borderRadius: 16,
    padding: 28,
  },
  emptyTitle: { color: "#F8FAFC", fontWeight: "800", marginTop: 10 },
  emptyText: { color: "#94A3B8", fontSize: 12, marginTop: 4, textAlign: "center" },
});
