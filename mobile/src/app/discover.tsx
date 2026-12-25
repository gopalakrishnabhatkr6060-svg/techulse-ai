import { Ionicons } from "@expo/vector-icons";
import { Href, useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, CATEGORIES, NewsStory } from "@/services/api";

const FILTER_OPTIONS = ["All", ...CATEGORIES];

export default function DiscoverScreen() {
  const router = useRouter();
  const [stories, setStories] = useState<NewsStory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [savedOnly, setSavedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchingFeeds, setFetchingFeeds] = useState(false);
  const [creatingId, setCreatingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadStories = useCallback(async () => {
    try {
      const res = await api.news(selectedCategory, savedOnly);
      setStories(res.stories);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load news");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCategory, savedOnly]);

  useFocusEffect(
    useCallback(() => {
      loadStories();
    }, [loadStories])
  );

  const handleRefreshFeeds = async () => {
    setFetchingFeeds(true);
    try {
      const res = await api.refreshNews();
      await loadStories();
      Alert.alert(
        "Feeds Updated",
        `Scanned ${res.fetched} articles, added ${res.inserted} new stories.`
      );
    } catch (err) {
      Alert.alert("Feed Error", err instanceof Error ? err.message : "Unable to refresh");
    } finally {
      setFetchingFeeds(false);
    }
  };

  const handleToggleSave = async (story: NewsStory) => {
    try {
      const updated = await api.toggleSaveStory(story.id);
      setStories((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Failed to save");
    }
  };

  const handleCreateVideo = async (story: NewsStory) => {
    setCreatingId(story.id);
    try {
      await api.createJob({ story_id: story.id });
      router.push("/studio" as Href);
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not queue job");
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Discover</Text>
          <Text style={styles.subtitle}>
            Ranked tech news, advisories & research papers
          </Text>
        </View>
        <Pressable
          style={styles.refreshBtn}
          onPress={handleRefreshFeeds}
          disabled={fetchingFeeds}
        >
          {fetchingFeeds ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="cloud-download-outline" size={16} color="#FFFFFF" />
              <Text style={styles.refreshBtnText}>Fetch</Text>
            </>
          )}
        </Pressable>
      </View>

      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Pressable
            style={[styles.chip, savedOnly && styles.chipActive]}
            onPress={() => setSavedOnly((v) => !v)}
          >
            <Ionicons
              name={savedOnly ? "bookmark" : "bookmark-outline"}
              size={13}
              color={savedOnly ? "#FFFFFF" : "#94A3B8"}
            />
            <Text style={[styles.chipText, savedOnly && styles.chipTextActive]}>
              Saved
            </Text>
          </Pressable>
          {FILTER_OPTIONS.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadStories();
            }}
            tintColor="#7C5CFC"
          />
        }
      >
        {loading ? (
          <ActivityIndicator color="#7C5CFC" style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : stories.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="newspaper-outline" size={34} color="#64748B" />
            <Text style={styles.emptyTitle}>No stories in this filter</Text>
            <Text style={styles.emptyText}>
              Tap Fetch above to pull the latest RSS feeds.
            </Text>
          </View>
        ) : (
          stories.map((story) => (
            <View key={story.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.categoryBadge}>{story.category}</Text>
                <View style={styles.topRight}>
                  <Text style={styles.scoreBadge}>
                    Score {(story.score * 100).toFixed(0)}
                  </Text>
                  <Pressable onPress={() => handleToggleSave(story)}>
                    <Ionicons
                      name={story.is_saved ? "bookmark" : "bookmark-outline"}
                      size={20}
                      color={story.is_saved ? "#FBBF24" : "#94A3B8"}
                    />
                  </Pressable>
                </View>
              </View>

              <Text style={styles.storyTitle}>{story.title}</Text>
              <Text style={styles.storySummary} numberOfLines={3}>
                {story.summary}
              </Text>

              <Text style={styles.sourceMeta}>Source: {story.source_name}</Text>

              <View style={styles.cardActions}>
                <Pressable
                  style={styles.sourceBtn}
                  onPress={() => Linking.openURL(story.source_url)}
                >
                  <Ionicons name="open-outline" size={15} color="#38BDF8" />
                  <Text style={styles.sourceBtnText}>Source</Text>
                </Pressable>

                <Pressable
                  style={styles.createBtn}
                  onPress={() => handleCreateVideo(story)}
                  disabled={creatingId === story.id}
                >
                  {creatingId === story.id ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={15} color="#FFFFFF" />
                      <Text style={styles.createBtnText}>Generate Video</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          ))
        )}
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#080B14" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
  },
  title: { color: "#F8FAFC", fontSize: 24, fontWeight: "900" },
  subtitle: { color: "#94A3B8", fontSize: 12, marginTop: 2 },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#7C5CFC",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  refreshBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  filterBar: { paddingLeft: 18, paddingVertical: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#111827",
    borderWidth: 1,
    borderColor: "#253047",
    marginRight: 8,
  },
  chipActive: { backgroundColor: "#7C5CFC", borderColor: "#7C5CFC" },
  chipText: { color: "#94A3B8", fontSize: 11, fontWeight: "700" },
  chipTextActive: { color: "#FFFFFF" },
  list: { flex: 1, paddingHorizontal: 18, marginTop: 6 },
  card: {
    backgroundColor: "#111827",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  topRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  categoryBadge: {
    color: "#C4B5FD",
    fontSize: 10,
    fontWeight: "800",
    backgroundColor: "#201B42",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  scoreBadge: { color: "#34D399", fontSize: 11, fontWeight: "800" },
  storyTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 22,
  },
  storySummary: {
    color: "#CBD5E1",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },
  sourceMeta: { color: "#64748B", fontSize: 11, marginTop: 10 },
  cardActions: { flexDirection: "row", gap: 10, marginTop: 14 },
  sourceBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: "#172033",
    borderWidth: 1,
    borderColor: "#253047",
  },
  sourceBtnText: { color: "#38BDF8", fontSize: 12, fontWeight: "700" },
  createBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: "#7C5CFC",
  },
  createBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  emptyBox: {
    alignItems: "center",
    backgroundColor: "#111827",
    borderRadius: 18,
    padding: 30,
    marginTop: 20,
  },
  emptyTitle: { color: "#F8FAFC", fontWeight: "800", marginTop: 10 },
  emptyText: { color: "#94A3B8", fontSize: 12, marginTop: 4 },
  errorBox: {
    backgroundColor: "#391D27",
    padding: 14,
    borderRadius: 12,
    marginTop: 12,
  },
  errorText: { color: "#FCA5A5", fontSize: 12 },
});
