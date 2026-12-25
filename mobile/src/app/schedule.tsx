import { Ionicons } from "@expo/vector-icons";
import { Href, useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api, CATEGORIES, ScheduleConfig } from "@/services/api";

export default function ScheduleScreen() {
  const router = useRouter();
  const [config, setConfig] = useState<ScheduleConfig | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [dailyTarget, setDailyTarget] = useState(3);
  const [preferredTime, setPreferredTime] = useState("06:00");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([...CATEGORIES]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningNow, setRunningNow] = useState(false);

  const loadSchedule = useCallback(async () => {
    try {
      const res = await api.schedule();
      setConfig(res);
      setEnabled(res.enabled);
      setDailyTarget(res.daily_target);
      setPreferredTime(res.preferred_time);
      setSelectedCategories(
        res.categories.length > 0 ? res.categories : [...CATEGORIES]
      );
    } catch {
      // handled in UI
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSchedule();
    }, [loadSchedule])
  );

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSave = async () => {
    if (!/^\d{2}:\d{2}$/.test(preferredTime)) {
      Alert.alert("Invalid Time", "Use HH:MM 24-hour format (e.g. 06:00).");
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateSchedule({
        enabled,
        daily_target: dailyTarget,
        preferred_time: preferredTime,
        timezone: "Asia/Kolkata",
        categories: selectedCategories,
      });
      setConfig(updated);
      Alert.alert("Schedule Saved", "Server automation settings updated.");
    } catch (err) {
      Alert.alert("Save Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  };

  const handleRunBatchNow = async () => {
    setRunningNow(true);
    try {
      const res = await api.runScheduleNow();
      Alert.alert(
        "Batch Queued",
        `Queued ${res.count} video production job(s).`,
        [{ text: "Open Studio", onPress: () => router.push("/studio" as Href) }, { text: "OK" }]
      );
    } catch (err) {
      Alert.alert("Batch Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setRunningNow(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Schedule</Text>
          <Text style={styles.subtitle}>
            Server-side daily automation (Asia/Kolkata)
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color="#7C5CFC" style={{ marginTop: 40 }} />
        ) : (
          <>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.cardTitle}>Daily Automation</Text>
                  <Text style={styles.muted}>
                    Runs in cloud/backend even when phone is offline
                  </Text>
                </View>
                <Switch
                  value={enabled}
                  onValueChange={setEnabled}
                  trackColor={{ false: "#253047", true: "#7C5CFC" }}
                  thumbColor="#FFFFFF"
                />
              </View>
              {config?.next_run && (
                <Text style={styles.nextRun}>
                  Next scheduled run: {new Date(config.next_run).toLocaleString()}
                </Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Daily Video Target</Text>
              <Text style={styles.muted}>
                Recommended: 3 vertical Shorts per day
              </Text>
              <View style={styles.stepper}>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => setDailyTarget((v) => Math.max(1, v - 1))}
                >
                  <Ionicons name="remove" size={20} color="#F8FAFC" />
                </Pressable>
                <Text style={styles.stepValue}>{dailyTarget} Videos</Text>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => setDailyTarget((v) => Math.min(10, v + 1))}
                >
                  <Ionicons name="add" size={20} color="#F8FAFC" />
                </Pressable>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Run Time (Asia/Kolkata)</Text>
              <Text style={styles.muted}>24-hour HH:MM trigger time</Text>
              <TextInput
                style={styles.input}
                value={preferredTime}
                onChangeText={setPreferredTime}
                placeholder="06:00"
                placeholderTextColor="#64748B"
              />
              <View style={styles.presetRow}>
                {["06:00", "09:00", "18:00", "21:00"].map((t) => (
                  <Pressable
                    key={t}
                    style={[
                      styles.presetChip,
                      preferredTime === t && styles.presetActive,
                    ]}
                    onPress={() => setPreferredTime(t)}
                  >
                    <Text style={styles.presetText}>{t}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Included Categories</Text>
              <View style={styles.catGrid}>
                {CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <Pressable
                      key={cat}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => toggleCategory(cat)}
                    >
                      <Text
                        style={[styles.catText, active && styles.catTextActive]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Schedule</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.runNowBtn}
              onPress={handleRunBatchNow}
              disabled={runningNow}
            >
              {runningNow ? (
                <ActivityIndicator color="#38BDF8" />
              ) : (
                <>
                  <Ionicons name="flash-outline" size={17} color="#38BDF8" />
                  <Text style={styles.runNowText}>Run Daily Batch Now</Text>
                </>
              )}
            </Pressable>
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
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { color: "#F8FAFC", fontSize: 15, fontWeight: "800" },
  muted: { color: "#94A3B8", fontSize: 11, marginTop: 4 },
  nextRun: { color: "#34D399", fontSize: 12, fontWeight: "700", marginTop: 12 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    backgroundColor: "#080B14",
    borderRadius: 12,
    padding: 8,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#172033",
    alignItems: "center",
    justifyContent: "center",
  },
  stepValue: { color: "#F8FAFC", fontSize: 16, fontWeight: "800" },
  input: {
    backgroundColor: "#080B14",
    borderColor: "#253047",
    borderWidth: 1,
    borderRadius: 12,
    color: "#F8FAFC",
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginTop: 12,
  },
  presetRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  presetChip: {
    backgroundColor: "#172033",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  presetActive: { backgroundColor: "#7C5CFC" },
  presetText: { color: "#F8FAFC", fontSize: 11, fontWeight: "700" },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#172033",
    borderWidth: 1,
    borderColor: "#253047",
  },
  catChipActive: { backgroundColor: "#201B42", borderColor: "#7C5CFC" },
  catText: { color: "#94A3B8", fontSize: 11, fontWeight: "700" },
  catTextActive: { color: "#C4B5FD" },
  saveBtn: {
    backgroundColor: "#7C5CFC",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 4,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  runNowBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#111827",
    borderColor: "#38BDF8",
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 12,
  },
  runNowText: { color: "#38BDF8", fontSize: 13, fontWeight: "800" },
});
