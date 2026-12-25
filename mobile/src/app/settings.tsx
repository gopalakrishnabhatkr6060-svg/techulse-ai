import { useFocusEffect } from "expo-router";
import * as Updates from "expo-updates";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  api,
  AppSettings,
  getApiBaseUrl,
  HealthData,
  setApiBaseUrl,
} from "@/services/api";

const VOICES = [
  "en-US-AndrewNeural",
  "en-US-AriaNeural",
  "en-US-BrianNeural",
  "en-GB-RyanNeural",
  "en-IN-PrabhatNeural",
];
const TEMPLATES = [
  "Manim Scientific",
  "TechPulse Dark 3D",
  "Clean Kinetic",
  "Research Paper",
];

export default function SettingsScreen() {
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());
  const [health, setHealth] = useState<HealthData | null>(null);
  const [voice, setVoice] = useState("en-US-AndrewNeural");
  const [language] = useState("English");
  const [template, setTemplate] = useState("Manim Scientific");
  const [notifications, setNotifications] = useState(true);
  const [autoPublish, setAutoPublish] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingOta, setCheckingOta] = useState(false);

  const handleCheckOtaUpdate = async () => {
    if (Platform.OS === "web" || __DEV__) {
      Alert.alert(
        "OTA Updates",
        "Over-the-air updates run automatically in installed preview/production APKs. In dev mode, reload Metro to see changes."
      );
      return;
    }
    setCheckingOta(true);
    try {
      const update = await Updates.checkForUpdateAsync();
      if (update.isAvailable) {
        await Updates.fetchUpdateAsync();
        await Updates.reloadAsync();
      } else {
        Alert.alert("Up to Date", "You already have the latest TechPulse AI version.");
      }
    } catch (err) {
      Alert.alert(
        "Update Check Failed",
        err instanceof Error ? err.message : "Could not check OTA updates"
      );
    } finally {
      setCheckingOta(false);
    }
  };

  const loadAll = useCallback(async () => {
    try {
      const [cfg, h] = await Promise.all([api.settings(), api.health()]);
      setVoice(cfg.voice);
      setTemplate(cfg.video_template);
      setNotifications(cfg.notifications_enabled);
      setAutoPublish(cfg.auto_publish);
      setHealth(h);
    } catch {
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const handleTestBackend = async () => {
    setApiBaseUrl(serverUrl);
    try {
      const h = await api.health();
      setHealth(h);
      await loadAll();
      Alert.alert("Connected", `Backend healthy (${h.database_backend})`);
    } catch (err) {
      setHealth(null);
      Alert.alert(
        "Connection Failed",
        err instanceof Error ? err.message : "Unable to reach backend"
      );
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const payload: AppSettings = {
        voice,
        language,
        video_template: template,
        notifications_enabled: notifications,
        auto_publish: autoPublish,
      };
      await api.updateSettings(payload);
      Alert.alert("Saved", "Production preferences updated.");
    } catch (err) {
      Alert.alert("Save Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.subtitle}>
            Backend connection, AI voice & rendering configuration
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Backend API URL</Text>
          <TextInput
            style={styles.input}
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Pressable style={styles.testBtn} onPress={handleTestBackend}>
            <Text style={styles.testBtnText}>Apply & Test Connection</Text>
          </Pressable>

          {health && (
            <View style={styles.diagBox}>
              <Text style={styles.diagLine}>
                Database: {health.database} ({health.database_backend})
              </Text>
              <Text style={styles.diagLine}>Queue: {health.queue_mode}</Text>
              <Text style={styles.diagLine}>
                Manim: {health.manim_ready ? "ready" : "not installed"} | Remotion:{" "}
                {health.remotion_ready ? "ready" : "fallback"} | FFmpeg:{" "}
                {health.ffmpeg_ready ? "ready" : "missing"}
              </Text>
            </View>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color="#7C5CFC" style={{ marginTop: 20 }} />
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>AI Narration Voice</Text>
              <View style={styles.chips}>
                {VOICES.map((v) => (
                  <Pressable
                    key={v}
                    style={[styles.chip, voice === v && styles.chipActive]}
                    onPress={() => setVoice(v)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        voice === v && styles.chipTextActive,
                      ]}
                    >
                      {v}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Video Template</Text>
              <View style={styles.chips}>
                {TEMPLATES.map((t) => (
                  <Pressable
                    key={t}
                    style={[styles.chip, template === t && styles.chipActive]}
                    onPress={() => setTemplate(t)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        template === t && styles.chipTextActive,
                      ]}
                    >
                      {t}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.cardTitle}>Completion Alerts</Text>
                  <Text style={styles.muted}>
                    Notify when MP4 upload and database record succeed
                  </Text>
                </View>
                <Switch
                  value={notifications}
                  onValueChange={setNotifications}
                  trackColor={{ false: "#253047", true: "#7C5CFC" }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.rowBetween, { marginTop: 16 }]}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.cardTitle}>Public Auto-Publish</Text>
                  <Text style={styles.muted}>
                    Recommended OFF: review videos in Library before publishing
                  </Text>
                </View>
                <Switch
                  value={autoPublish}
                  onValueChange={setAutoPublish}
                  trackColor={{ false: "#253047", true: "#F43F5E" }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            <Pressable
              style={styles.saveBtn}
              onPress={handleSaveSettings}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Preferences</Text>
              )}
            </Pressable>

            <View style={[styles.card, { marginTop: 14 }]}>
              <Text style={styles.cardTitle}>App Auto-Updates (OTA)</Text>
              <Text style={styles.muted}>
                Channel: {Updates.channel || "dev"} • Runtime: {Updates.runtimeVersion || "1.0.0"}
              </Text>
              <Pressable
                style={styles.testBtn}
                onPress={handleCheckOtaUpdate}
                disabled={checkingOta}
              >
                {checkingOta ? (
                  <ActivityIndicator size="small" color="#38BDF8" />
                ) : (
                  <Text style={styles.testBtnText}>Check for App Update</Text>
                )}
              </Pressable>
            </View>
          </>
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
  card: {
    backgroundColor: "#111827",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 17,
    padding: 16,
    marginBottom: 14,
  },
  cardTitle: { color: "#F8FAFC", fontSize: 14, fontWeight: "800" },
  muted: { color: "#94A3B8", fontSize: 11, marginTop: 4 },
  input: {
    backgroundColor: "#080B14",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 11,
    color: "#F8FAFC",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginTop: 10,
  },
  testBtn: {
    backgroundColor: "#172033",
    borderColor: "#38BDF8",
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: "center",
    marginTop: 10,
  },
  testBtnText: { color: "#38BDF8", fontSize: 12, fontWeight: "800" },
  diagBox: {
    marginTop: 12,
    backgroundColor: "#080B14",
    borderRadius: 10,
    padding: 10,
  },
  diagLine: { color: "#34D399", fontSize: 11, marginTop: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: {
    backgroundColor: "#172033",
    borderColor: "#253047",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  chipActive: { backgroundColor: "#201B42", borderColor: "#7C5CFC" },
  chipText: { color: "#94A3B8", fontSize: 11, fontWeight: "700" },
  chipTextActive: { color: "#C4B5FD" },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  saveBtn: {
    backgroundColor: "#7C5CFC",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 4,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
});
