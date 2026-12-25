import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { VideoJob } from "@/services/api";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function useJobNotifications(jobs: VideoJob[], enabled = true) {
  const seenCompleted = useRef<Set<number>>(new Set());
  const initialized = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web" || !Device.isDevice) return;

    (async () => {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== "granted") {
        await Notifications.requestPermissionsAsync();
      }
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("techpulse-jobs", {
          name: "Video Production",
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }
    })().catch(() => {});
  }, []);

  useEffect(() => {
    if (!initialized.current) {
      for (const job of jobs) {
        if (job.status === "COMPLETED") {
          seenCompleted.current.add(job.id);
        }
      }
      initialized.current = true;
      return;
    }

    if (!enabled || Platform.OS === "web") return;

    for (const job of jobs) {
      if (job.status === "COMPLETED" && !seenCompleted.current.has(job.id)) {
        seenCompleted.current.add(job.id);
        Notifications.scheduleNotificationAsync({
          content: {
            title: "TechPulse AI Video Ready",
            body: job.title,
            data: { jobId: job.id },
          },
          trigger: null,
        }).catch(() => {});
      }
    }
  }, [jobs, enabled]);
}
