import React from "react";
import {
  AbsoluteFill,
  interpolate,
  Series,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  AnimatedBackdrop,
  ChartBar,
  CodeTerminalVisual,
  HeroOrbitVisual,
  MetricsBarsVisual,
  NeuralGraphVisual,
  RadarShieldVisual,
  TimelineTakeawayVisual,
  VisualTheme,
  WaveformDiffusionVisual,
} from "../components/Visuals";

export type SceneItem = {
  id: string;
  type: string;
  visualType?: string;
  badge: string;
  headline: string;
  body: string;
  durationInFrames: number;
  accentColor: string;
  secondaryColor?: string;
};

export type TechPulseProps = {
  jobId: number;
  title: string;
  category: string;
  hook: string;
  template: string;
  scenes: SceneItem[];
  sources: { name: string; url: string; verified?: boolean }[];
  theme?: VisualTheme | null;
  heroImageDataUri?: string | null;
  chartBars?: ChartBar[] | null;
  layoutVariant?: number;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
};

const SceneVisualStage: React.FC<{
  visualType: string;
  theme: VisualTheme;
  headline: string;
  heroImageDataUri?: string | null;
  chartBars?: ChartBar[];
}> = ({ visualType, theme, headline, heroImageDataUri, chartBars }) => {
  switch (visualType) {
    case "neural_graph":
      return <NeuralGraphVisual theme={theme} />;
    case "metrics_bars":
      return <MetricsBarsVisual theme={theme} bars={chartBars || []} />;
    case "code_terminal":
      return <CodeTerminalVisual theme={theme} headline={headline} />;
    case "radar_shield":
      return <RadarShieldVisual theme={theme} />;
    case "waveform_diffusion":
      return <WaveformDiffusionVisual theme={theme} />;
    case "timeline_takeaway":
      return <TimelineTakeawayVisual theme={theme} />;
    case "hero_orbit":
    default:
      return <HeroOrbitVisual theme={theme} heroImageDataUri={heroImageDataUri} />;
  }
};

const SceneSlide: React.FC<{
  scene: SceneItem;
  theme: VisualTheme;
  heroImageDataUri?: string | null;
  chartBars?: ChartBar[];
}> = ({ scene, theme, heroImageDataUri, chartBars }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 115 },
  });

  const translateY = interpolate(enter, [0, 1], [55, 0]);
  const scale = interpolate(enter, [0, 1], [0.95, 1]);
  const opacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        padding: "88px 68px 96px 68px",
        justifyContent: "space-between",
        opacity,
      }}
    >
      {/* Top Category Pill */}
      <div
        style={{
          alignSelf: "flex-start",
          backgroundColor: "rgba(17, 24, 39, 0.88)",
          border: `2px solid ${theme.accent}`,
          borderRadius: 999,
          padding: "13px 28px",
          color: "#F8FAFC",
          fontSize: 27,
          fontWeight: 800,
          letterSpacing: 1.6,
        }}
      >
        {scene.badge}
      </div>

      {/* Dynamic Visual Stage */}
      <div
        style={{
          transform: `scale(${scale})`,
          marginTop: 22,
          marginBottom: 24,
        }}
      >
        <SceneVisualStage
          visualType={scene.visualType || "hero_orbit"}
          theme={theme}
          headline={scene.headline}
          heroImageDataUri={heroImageDataUri}
          chartBars={chartBars}
        />
      </div>

      {/* Story Caption Card */}
      <div
        style={{
          transform: `translateY(${translateY}px)`,
          background: theme.cardBg,
          border: `2px solid ${theme.secondary}66`,
          borderRadius: 34,
          padding: "42px 46px",
        }}
      >
        <div
          style={{
            width: 82,
            height: 8,
            borderRadius: 8,
            background: `linear-gradient(90deg, ${theme.accent}, ${theme.secondary})`,
            marginBottom: 24,
          }}
        />
        <div
          style={{
            color: "#F8FAFC",
            fontSize: scene.type === "hook" ? 54 : 50,
            fontWeight: 900,
            lineHeight: 1.18,
            marginBottom: 22,
          }}
        >
          {scene.headline}
        </div>
        <div
          style={{
            color: "#E2E8F0",
            fontSize: 35,
            lineHeight: 1.4,
            fontWeight: 500,
          }}
        >
          {scene.body}
        </div>
      </div>

      {/* Live Audio Spectrum Visualizer */}
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          height: 36,
          marginTop: 14,
        }}
      >
        {Array.from({ length: 18 }).map((_, i) => {
          const barH = 10 + Math.abs(Math.sin(frame * 0.22 + i * 0.6)) * 26;
          return (
            <div
              key={i}
              style={{
                width: 10,
                height: Math.round(barH),
                borderRadius: 99,
                backgroundColor: i % 2 === 0 ? theme.accent : theme.secondary,
                opacity: 0.85,
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const TechPulseShort: React.FC<TechPulseProps> = ({
  scenes,
  theme,
  heroImageDataUri,
  chartBars,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const resolvedTheme: VisualTheme = theme || {
    name: "cyber-violet",
    bg: "#070914",
    cardBg: "rgba(17, 24, 39, 0.88)",
    accent: scenes?.[0]?.accentColor || "#7C5CFC",
    secondary: scenes?.[0]?.secondaryColor || "#38BDF8",
    highlight: "#C4B5FD",
    pattern: "circuit",
  };

  const progress = Math.min(100, (frame / Math.max(1, durationInFrames)) * 100);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: resolvedTheme.bg,
        fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        overflow: "hidden",
      }}
    >
      <AnimatedBackdrop theme={resolvedTheme} />

      <Series>
        {(scenes || []).map((scene, idx) => (
          <Series.Sequence
            key={scene.id || idx}
            durationInFrames={scene.durationInFrames || 270}
          >
            <SceneSlide
              scene={scene}
              theme={resolvedTheme}
              heroImageDataUri={heroImageDataUri}
              chartBars={chartBars || []}
            />
          </Series.Sequence>
        ))}
      </Series>

      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 10,
          backgroundColor: "rgba(37, 48, 71, 0.65)",
        }}
      >
        <div
          style={{
            width: `${progress}%`,
            height: "100%",
            background: `linear-gradient(90deg, ${resolvedTheme.accent}, ${resolvedTheme.secondary})`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
