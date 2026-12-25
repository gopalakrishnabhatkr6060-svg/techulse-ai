import { Ionicons } from "@expo/vector-icons";
import { File, Paths } from "expo-file-system";
import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, mediaUrl, VideoJob } from "@/services/api";

function NativeVideoBox({ src }: { src: string }) {
  const player = useVideoPlayer(src, (p) => {
    p.loop = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={styles.videoView}
      nativeControls
      contentFit="contain"
    />
  );
}

function VideoPlayerModal({
  video,
  onClose,
}: {
  video: VideoJob;
  onClose: () => void;
}) {
  const src = mediaUrl(video.video_url) || "";
  const [webError, setWebError] = useState("");

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle} numberOfLines={1}>
            {video.title}
          </Text>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color="#F8FAFC" />
          </Pressable>
        </View>

        <View style={styles.playerWrap}>
          {Platform.OS === "web" ? (
            React.createElement("video", {
              src,
              controls: true,
              autoPlay: true,
              playsInline: true,
              loop: true,
              onError: () =>
                setWebError(
                  `Unable to stream ${src}. Make sure the backend on port 8000 is reachable.`
                ),
              style: {
                width: "100%",
                height: "100%",
                backgroundColor: "#000000",
                objectFit: "contain",
              },
            })
          ) : (
            <NativeVideoBox src={src} />
          )}
        </View>

        {webError !== "" && (
          <View style={styles.playerErrorBox}>
            <Text style={styles.playerErrorText}>{webError}</Text>
          </View>
        )}

        <View style={styles.openExternalRow}>
          <Pressable
            style={styles.openExternalBtn}
            onPress={() => src && Linking.openURL(src)}
          >
            <Ionicons name="open-outline" size={14} color="#38BDF8" />
            <Text style={styles.openExternalText}>Open Direct MP4 Stream</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.modalMeta}>
          <Text style={styles.metaLabel}>SCRIPT</Text>
          <Text style={styles.metaText}>{video.script_text}</Text>

          {video.sources?.length > 0 && (
            <>
              <Text style={styles.metaLabel}>SOURCES</Text>
              {video.sources.map((s, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => s.url && Linking.openURL(s.url)}
                >
                  <Text style={styles.sourceLink}>
                    • {s.name}: {s.url}
                  </Text>
                </Pressable>
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export default function LibraryScreen() {
  const [videos, setVideos] = useState<VideoJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [playingVideo, setPlayingVideo] = useState<VideoJob | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const loadVideos = useCallback(async () => {
    try {
      const res = await api.videos();
      setVideos(res.videos);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVideos();
    }, [loadVideos])
  );

  const handleDownload = async (video: VideoJob) => {
    const url = mediaUrl(video.video_url);
    if (!url) return;

    if (Platform.OS === "web") {
      Linking.openURL(url);
      return;
    }

    setDownloadingId(video.id);
    try {
      const target = new File(Paths.document, `techpulse_${video.id}.mp4`);
      const downloaded = await File.downloadFileAsync(url, target, {
        idempotent: true,
      });
      Alert.alert("Downloaded", `Saved to device: ${downloaded.uri}`);
    } catch (err) {
      Alert.alert(
        "Download Failed",
        err instanceof Error ? err.message : "Could not download video"
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = (video: VideoJob) => {
    Alert.alert("Delete Video", `Remove "${video.title}" from library?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await api.deleteVideo(video.id);
          loadVideos();
        },
      },
    ]);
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
              loadVideos();
            }}
            tintColor="#7C5CFC"
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.title}>Video Library</Text>
          <Text style={styles.subtitle}>
            Completed 1080×1920 vertical Shorts ready for playback
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color="#7C5CFC" style={{ marginTop: 40 }} />
        ) : videos.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="film-outline" size={38} color="#64748B" />
            <Text style={styles.emptyTitle}>Library is empty</Text>
            <Text style={styles.emptyText}>
              Completed videos from Studio or Schedule appear here automatically.
            </Text>
          </View>
        ) : (
          videos.map((video) => {
            const thumb = mediaUrl(video.thumbnail_url);
            return (
              <View key={video.id} style={styles.card}>
                <Pressable
                  style={styles.cardRow}
                  onPress={() => setPlayingVideo(video)}
                >
                  {thumb ? (
                    <Image source={{ uri: thumb }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Ionicons name="play" size={24} color="#7C5CFC" />
                    </View>
                  )}

                  <View style={{ flex: 1 }}>
                    <Text style={styles.catLabel}>
                      {video.category} • {video.render_engine.toUpperCase()}
                    </Text>
                    <Text style={styles.videoTitle} numberOfLines={2}>
                      {video.title}
                    </Text>
                    <Text style={styles.durationText}>
                      {Math.round(video.duration_seconds)}s • 1080×1920 30 FPS
                    </Text>
                  </View>
                </Pressable>

                <View style={styles.actions}>
                  <Pressable
                    style={styles.playBtn}
                    onPress={() => setPlayingVideo(video)}
                  >
                    <Ionicons name="play" size={15} color="#FFFFFF" />
                    <Text style={styles.playBtnText}>Play Video</Text>
                  </Pressable>

                  <Pressable
                    style={styles.iconBtn}
                    onPress={() => handleDownload(video)}
                    disabled={downloadingId === video.id}
                  >
                    {downloadingId === video.id ? (
                      <ActivityIndicator size="small" color="#38BDF8" />
                    ) : (
                      <Ionicons
                        name="download-outline"
                        size={18}
                        color="#38BDF8"
                      />
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.iconBtn}
                    onPress={() => handleDelete(video)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#F43F5E" />
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: 35 }} />
      </ScrollView>

      {playingVideo && (
        <VideoPlayerModal
          video={playingVideo}
          onClose={() => setPlayingVideo(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#080B14" },
  container: { flex: 1, paddingHorizontal: 18 },
  header: { paddingTop: 14, paddingBottom: 14 },
  title: { color: "#F8FAFC", fontSize: 24, fontWeight: "900" },
  subtitle: { color: "#94A3B8", fontSize: 12, marginTop: 3 },
  card: {
    backgroundColor: "#111827",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 17,
    padding: 14,
    marginBottom: 14,
  },
  cardRow: { flexDirection: "row", gap: 14, alignItems: "center" },
  thumb: { width: 72, height: 112, borderRadius: 11, backgroundColor: "#172033" },
  thumbPlaceholder: {
    width: 72,
    height: 112,
    borderRadius: 11,
    backgroundColor: "#172033",
    alignItems: "center",
    justifyContent: "center",
  },
  catLabel: { color: "#C4B5FD", fontSize: 10, fontWeight: "800" },
  videoTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "800",
    marginTop: 4,
    lineHeight: 20,
  },
  durationText: { color: "#94A3B8", fontSize: 11, marginTop: 6 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  playBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#7C5CFC",
    paddingVertical: 10,
    borderRadius: 11,
  },
  playBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  iconBtn: {
    width: 42,
    height: 40,
    borderRadius: 11,
    backgroundColor: "#172033",
    borderWidth: 1,
    borderColor: "#253047",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    alignItems: "center",
    backgroundColor: "#111827",
    borderRadius: 17,
    padding: 30,
    marginTop: 16,
  },
  emptyTitle: { color: "#F8FAFC", fontWeight: "800", marginTop: 10 },
  emptyText: {
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 4,
    textAlign: "center",
  },
  modalSafe: { flex: 1, backgroundColor: "#080B14" },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  modalTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "800",
    flex: 1,
    marginRight: 12,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#172033",
    alignItems: "center",
    justifyContent: "center",
  },
  playerWrap: {
    height: 380,
    backgroundColor: "#000000",
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: "hidden",
  },
  videoView: { width: "100%", height: "100%" },
  modalMeta: { flex: 1, paddingHorizontal: 18, marginTop: 10 },
  playerErrorBox: {
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: "#391D27",
    borderRadius: 10,
    padding: 10,
  },
  playerErrorText: { color: "#FCA5A5", fontSize: 12 },
  openExternalRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    alignItems: "flex-end",
  },
  openExternalBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#172033",
  },
  openExternalText: { color: "#38BDF8", fontSize: 11, fontWeight: "700" },
  metaLabel: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 10,
    marginBottom: 4,
  },
  metaText: { color: "#CBD5E1", fontSize: 13, lineHeight: 20 },
  sourceLink: { color: "#38BDF8", fontSize: 12, marginTop: 4 },
});
