import React from "react";
import { Composition } from "remotion";
import { TechPulseShort, TechPulseProps } from "./compositions/TechPulseShort";

const defaultProps: TechPulseProps = {
  jobId: 1,
  title: "Autonomous AI Research & Motion Graphics",
  category: "AI & Machine Learning",
  hook: "Today's top breakthrough in AI engineering",
  template: "TechPulse Dark 3D",
  durationInFrames: 1500,
  fps: 30,
  width: 1080,
  height: 1920,
  sources: [{ name: "arXiv AI", url: "https://arxiv.org", verified: true }],
  theme: {
    name: "cyber-violet",
    bg: "#070914",
    cardBg: "rgba(17, 24, 39, 0.88)",
    accent: "#7C5CFC",
    secondary: "#38BDF8",
    highlight: "#C4B5FD",
    pattern: "circuit",
  },
  chartBars: [
    { label: "Speed", value: 90 },
    { label: "Accuracy", value: 94 },
    { label: "Efficiency", value: 87 },
    { label: "Scale", value: 96 },
  ],
  scenes: [
    {
      id: "scene-1",
      type: "hook",
      visualType: "hero_orbit",
      badge: "AI & MACHINE LEARNING",
      headline: "Autonomous AI Research & Motion Graphics",
      body: "Compact reasoning models now solve complex multi-step engineering tasks locally.",
      durationInFrames: 270,
      accentColor: "#7C5CFC",
      secondaryColor: "#38BDF8",
    },
    {
      id: "scene-2",
      type: "story",
      visualType: "neural_graph",
      badge: "AI & MACHINE LEARNING",
      headline: "What Happened",
      body: "Distillation and reinforcement learning cut inference overhead while lifting accuracy.",
      durationInFrames: 330,
      accentColor: "#7C5CFC",
      secondaryColor: "#38BDF8",
    },
    {
      id: "scene-3",
      type: "story",
      visualType: "metrics_bars",
      badge: "AI & MACHINE LEARNING",
      headline: "How It Works",
      body: "Benchmarks show faster reasoning loops across coding and math evaluations.",
      durationInFrames: 330,
      accentColor: "#7C5CFC",
      secondaryColor: "#38BDF8",
    },
    {
      id: "scene-4",
      type: "story",
      visualType: "code_terminal",
      badge: "AI & MACHINE LEARNING",
      headline: "Performance & Impact",
      body: "Teams can deploy private AI pipelines directly on edge devices.",
      durationInFrames: 300,
      accentColor: "#7C5CFC",
      secondaryColor: "#38BDF8",
    },
    {
      id: "scene-5",
      type: "outro",
      visualType: "timeline_takeaway",
      badge: "AI & MACHINE LEARNING",
      headline: "Why It Matters",
      body: "Every new video adapts its palette, charts, and visual scenes dynamically.",
      durationInFrames: 270,
      accentColor: "#7C5CFC",
      secondaryColor: "#38BDF8",
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="TechPulseShort"
      component={TechPulseShort}
      durationInFrames={1500}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => {
        const total = (props.scenes || []).reduce(
          (sum, s) => sum + (s.durationInFrames || 270),
          0
        );
        return {
          durationInFrames: Math.max(150, props.durationInFrames || total || 1500),
          fps: props.fps || 30,
          width: props.width || 1080,
          height: props.height || 1920,
        };
      }}
    />
  );
};
