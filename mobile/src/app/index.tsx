import { Ionicons } from "@expo/vector-icons";
import { Href, useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, DashboardData, getApiBaseUrl, HealthData } from "@/services/api";

const COLORS = {
  background: "#080B14",
  surface: "#111827",
  surface2: "#172033",
  border: "#253047",
  primary: "#7C5CFC",
  blue: "#38BDF8",
  green: "#34D399",
  text: "#F8FAFC",
  muted: "#94A3B8",
  orange: "#FBBF24",
};

const categories = [
  { name: "AI & Machine Learning", short: "AI & ML", icon: "hardware-chip-outline" as const },
  { name: "Generative AI", short: "GenAI", icon: "sparkles-outline" as const },
  { name: "Cybersecurity", short: "Cybersecurity", icon: "shield-checkmark-outline" as const },
  { name: "Programming", short: "Programming", icon: "code-slash-outline" as const },
  { name: "Robotics & Technology", short: "Robotics", icon: "cog-outline" as const },
  { name: "Research Papers", short: "Papers", icon: "flask-outline" as const },
];

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const [dashResult, healthResult] = await Promise.all([
        api.dashboard(),
        api.health(),
      ]);
      setData(dashResult);
      setHealth(healthResult);
      setConnected(true);
      setError("");
    } catch (err) {
      setConnected(false);
      setError(err instanceof Error ? err.message : "Unable to connect");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const videos = data?.latest_videos ?? [];
  const activeJobs = data?.active_jobs ?? [];
  const dailyTarget = data?.daily_target ?? 3;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>
              TECHPULSE<Text style={styles.brandAI}> AI</Text>
            </Text>
            <Text style={styles.subtitle}>Your autonomous tech newsroom</Text>
          </View>

          <Pressable
            style={styles.headerIcon}
            onPress={() => router.push("/settings" as Href)}
          >
            <Ionicons name="pulse-outline" size={22} color={COLORS.text} />
          </Pressable>
        </View>

        <View style={styles.connection}>
          <View
            style={[
              styles.dot,
              { backgroundColor: connected ? COLORS.green : COLORS.orange },
            ]}
          />
          <Text style={styles.connectionText}>
            {connected
              ? `Connected (${health?.database_backend?.toUpperCase() ?? "DB"} • ${health?.queue_mode ?? "worker"})`
              : `Backend unavailable (${getApiBaseUrl()})`}
          </Text>
          <View style={{ flex: 1 }} />
          <Text
            style={[
              styles.liveText,
              { color: connected ? COLORS.green : COLORS.orange },
            ]}
          >
            {connected ? "ONLINE" : "OFFLINE"}
          </Text>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.aiIcon}>
              <Ionicons name="sparkles" size={24} color="#FFFFFF" />
            </View>
            <Text style={styles.heroTag}>AUTONOMOUS ENGINE</Text>
          </View>

          <Text style={styles.heroTitle}>
            Your daily tech{"\n"}content studio.
          </Text>

          <Text style={styles.heroDescription}>
            Discover. Research. Narrate. Render 1080×1920 vertical Shorts in the cloud.
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => router.push("/discover" as Href)}
            >
              <Ionicons name="compass-outline" size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Discover News</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => router.push("/studio" as Href)}
            >
              <Ionicons name="videocam-outline" size={16} color="#C4B5FD" />
              <Text style={styles.secondaryBtnText}>Open Studio</Text>
            </Pressable>
          </View>

          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterText}>
              STORIES INDEXED: {data?.total_stories ?? 0}
            </Text>
            <Text style={styles.heroCount}>TARGET: 0{dailyTarget} / DAY</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Production overview</Text>
          <Text style={styles.sectionHint}>TODAY</Text>
        </View>

        <View style={styles.statsRow}>
          <StatCard
            icon="videocam-outline"
            label="Generated"
            value={loading ? "—" : `${data?.today_generated ?? 0}/${dailyTarget}`}
            color={COLORS.green}
          />
          <StatCard
            icon="sync-outline"
            label="Running"
            value={loading ? "—" : String(data?.jobs_running ?? 0)}
            color={COLORS.blue}
          />
          <StatCard
            icon="time-outline"
            label="Queued"
            value={loading ? "—" : String(data?.jobs_queued ?? 0)}
            color={COLORS.orange}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Daily production</Text>
            <Text style={styles.progressLabel}>
              {data?.today_generated ?? 0} / {dailyTarget}
            </Text>
          </View>

          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(
                    100,
                    ((data?.today_generated ?? 0) / Math.max(1, dailyTarget)) * 100
                  )}%`,
                },
              ]}
            />
          </View>

          <Text style={styles.mutedText}>
            {health?.remotion_ready
              ? "Remotion 30 FPS + FFmpeg pipeline ready."
              : "FFmpeg pipeline ready."}
          </Text>
        </View>

        {activeJobs.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Active jobs</Text>
              <Pressable onPress={() => router.push("/studio" as Href)}>
                <Text style={styles.linkHint}>VIEW STUDIO</Text>
              </Pressable>
            </View>
            {activeJobs.map((job) => (
              <Pressable
                key={job.id}
                style={styles.videoItem}
                onPress={() => router.push("/studio" as Href)}
              >
                <ActivityIndicator color={COLORS.blue} size="small" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {job.title}
                  </Text>
                  <Text style={styles.mutedText} numberOfLines={1}>
                    {job.current_step} ({job.progress}%)
                  </Text>
                </View>
                <Text style={[styles.videoStatus, { color: COLORS.blue }]}>
                  {job.status}
                </Text>
              </Pressable>
            ))}
          </>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Research categories</Text>
          <Pressable onPress={() => router.push("/discover" as Href)}>
            <Text style={styles.linkHint}>BROWSE ALL</Text>
          </Pressable>
        </View>

        <View style={styles.categories}>
          {categories.map((category) => (
            <Pressable
              key={category.name}
              style={styles.category}
              onPress={() => router.push("/discover" as Href)}
            >
              <Ionicons name={category.icon} size={19} color={COLORS.primary} />
              <Text style={styles.categoryText}>{category.short}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Automation schedule</Text>
          <Pressable onPress={() => router.push("/schedule" as Href)}>
            <Text style={styles.linkHint}>CONFIGURE</Text>
          </Pressable>
        </View>

        <Pressable style={styles.card} onPress={() => router.push("/schedule" as Href)}>
          <View style={styles.rowBetween}>
            <View style={styles.row}>
              <Ionicons name="calendar-outline" color={COLORS.blue} size={22} />
              <Text style={styles.cardTitle}>Daily generation</Text>
            </View>

            <View
              style={[
                styles.scheduleBadge,
                {
                  backgroundColor: data?.schedule_enabled
                    ? "#14352A"
                    : "#3D321A",
                },
              ]}
            >
              <Text
                style={[
                  styles.scheduleBadgeText,
                  {
                    color: data?.schedule_enabled ? COLORS.green : COLORS.orange,
                  },
                ]}
              >
                {data?.schedule_enabled ? "ACTIVE" : "NOT SET"}
              </Text>
            </View>
          </View>

          <Text style={styles.scheduleTime}>
            {data?.next_run
              ? new Date(data.next_run).toLocaleString()
              : "No upcoming run scheduled"}
          </Text>

          <Text style={styles.mutedText}>
            Server-side Asia/Kolkata automation runs independently of your phone.
          </Text>
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent videos</Text>
          <Pressable onPress={() => router.push("/library" as Href)}>
            <Text style={styles.linkHint}>{videos.length} IN LIBRARY</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={COLORS.primary} style={{ margin: 25 }} />
        ) : videos.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="film-outline" size={38} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No videos generated yet</Text>
            <Text style={styles.mutedText}>
              Pick a story in Discover or start a job in Studio.
            </Text>
          </View>
        ) : (
          videos.map((video) => (
            <Pressable
              key={video.id}
              style={styles.videoItem}
              onPress={() => router.push("/library" as Href)}
            >
              <Ionicons
                name="play-circle-outline"
                size={30}
                color={COLORS.primary}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {video.title}
                </Text>
                <Text style={styles.mutedText}>
                  {video.category} • {Math.round(video.duration_seconds)}s
                </Text>
              </View>
              <Text style={styles.videoStatus}>{video.status}</Text>
            </Pressable>
          ))
        )}

        {error !== "" && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.retry} onPress={loadDashboard}>
              Retry connection
            </Text>
          </View>
        )}

        <Text style={styles.footer}>TECHPULSE AI • INTELLIGENCE AUTOMATED</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({
  icon,
  label,
  value,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View style={styles.statCard}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, paddingHorizontal: 18 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 18,
  },
  brand: {
    color: COLORS.text,
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  brandAI: { color: COLORS.primary },
  subtitle: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.surface2,
    justifyContent: "center",
    alignItems: "center",
  },
  connection: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    marginBottom: 16,
  },
  dot: { width: 8, height: 8, borderRadius: 5, marginRight: 9 },
  connectionText: { color: COLORS.muted, fontSize: 12, flexShrink: 1 },
  liveText: { fontSize: 10, fontWeight: "800", marginLeft: 8 },
  hero: {
    backgroundColor: "#201B42",
    borderColor: "#403477",
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    marginBottom: 24,
  },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  aiIcon: {
    width: 42,
    height: 42,
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    justifyContent: "center",
    alignItems: "center",
  },
  heroTag: {
    color: "#C4B5FD",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: "900",
    marginTop: 18,
    lineHeight: 35,
  },
  heroDescription: {
    color: "#C4C0DE",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
  },
  heroActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderColor: "#4C3E8D",
    borderWidth: 1,
    paddingVertical: 11,
    borderRadius: 12,
  },
  secondaryBtnText: { color: "#E9D5FF", fontSize: 12, fontWeight: "800" },
  heroFooter: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#443B70",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heroFooterText: { color: "#B8B1D7", fontSize: 10, fontWeight: "700" },
  heroCount: { color: "#FFFFFF", fontWeight: "900", fontSize: 11 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    marginTop: 6,
  },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  sectionHint: { color: COLORS.muted, fontSize: 10, fontWeight: "800" },
  linkHint: { color: COLORS.blue, fontSize: 10, fontWeight: "800" },
  statsRow: { flexDirection: "row", gap: 9, marginBottom: 15 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 10,
  },
  statLabel: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 22,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  cardTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  progressLabel: { color: COLORS.green, fontWeight: "800" },
  progressBackground: {
    height: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surface2,
    marginTop: 16,
    marginBottom: 10,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.green,
    borderRadius: 10,
  },
  mutedText: { color: COLORS.muted, fontSize: 11, lineHeight: 17, marginTop: 5 },
  categories: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    marginBottom: 22,
  },
  category: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 12,
  },
  categoryText: { color: COLORS.text, fontSize: 11, fontWeight: "600" },
  scheduleBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  scheduleBadgeText: { fontSize: 9, fontWeight: "900" },
  scheduleTime: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 14,
  },
  empty: {
    alignItems: "center",
    backgroundColor: COLORS.surface,
    padding: 27,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
  },
  emptyTitle: {
    color: COLORS.text,
    fontWeight: "800",
    fontSize: 14,
    marginTop: 12,
  },
  videoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    marginBottom: 10,
  },
  videoStatus: { color: COLORS.green, fontSize: 9, fontWeight: "800" },
  errorBox: {
    backgroundColor: "#391D27",
    padding: 14,
    borderRadius: 12,
    marginVertical: 12,
  },
  errorText: { color: "#FCA5A5", fontSize: 12 },
  retry: { color: "#C4B5FD", fontWeight: "800", marginTop: 10 },
  footer: {
    color: "#526078",
    textAlign: "center",
    fontSize: 9,
    letterSpacing: 1.2,
    marginTop: 20,
    marginBottom: 35,
  },
});
