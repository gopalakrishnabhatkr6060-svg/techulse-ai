import { DarkTheme, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";

import AppTabs from "@/components/app-tabs";

export default function RootLayout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <StatusBar style="light" />
      <AppTabs />
    </ThemeProvider>
  );
}
