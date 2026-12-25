import React from "react";
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export type ChartBar = {
  label: string;
  value: number;
};

export type VisualTheme = {
  name: string;
  bg: string;
  cardBg: string;
  accent: string;
  secondary: string;
  highlight: string;
  pattern: string;
};

export const AnimatedBackdrop: React.FC<{
  theme: VisualTheme;
}> = ({ theme }) => {
  const frame = useCurrentFrame();
  const orbA = Math.sin(frame / 26) * 55;
  const orbB = Math.cos(frame / 32) * 50;
  const shift = (frame * 2.4) % 120;

  return (
    <>
      <div
        style={{
          position: "absolute",
          top: -160 + orbA,
          left: -140 + orbB * 0.4,
          width: 760,
          height: 760,
          borderRadius: 999,
          background: `radial-gradient(circle, ${theme.accent}66 0%, transparent 70%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -180 - orbA,
          right: -140 - orbB * 0.4,
          width: 820,
          height: 820,
          borderRadius: 999,
          background: `radial-gradient(circle, ${theme.secondary}55 0%, transparent 70%)`,
        }}
      />

      {theme.pattern === "dots" ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `radial-gradient(${theme.highlight}26 2px, transparent 2px)`,
            backgroundSize: "52px 52px",
            backgroundPosition: `${shift * 0.5}px ${shift}px`,
          }}
        />
      ) : theme.pattern === "beams" ? (
        <div
          style={{
            position: "absolute",
            inset: -200,
            transform: `rotate(-18deg) translateY(${shift}px)`,
            backgroundImage: `repeating-linear-gradient(90deg, ${theme.accent}12 0px, ${theme.accent}12 2px, transparent 2px, transparent 110px)`,
          }}
        />
      ) : theme.pattern === "waves" ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `repeating-linear-gradient(165deg, ${theme.accent}18 0px, ${theme.accent}18 2px, transparent 2px, transparent 96px)`,
            backgroundPosition: `0px ${shift}px`,
          }}
        />
      ) : (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `linear-gradient(${theme.highlight}14 1px, transparent 1px), linear-gradient(90deg, ${theme.highlight}14 1px, transparent 1px)`,
            backgroundSize: "108px 108px",
            backgroundPosition: `0px ${shift}px`,
          }}
        />
      )}
    </>
  );
};

export const HeroOrbitVisual: React.FC<{
  theme: VisualTheme;
  heroImageDataUri?: string | null;
}> = ({ theme, heroImageDataUri }) => {
  const frame = useCurrentFrame();
  const rot1 = frame * 1.3;
  const rot2 = -frame * 0.9;
  const zoom = interpolate(frame, [0, 270], [1.0, 1.12], {
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        width: "100%",
        height: 490,
        borderRadius: 34,
        border: `2px solid ${theme.accent}66`,
        background: `linear-gradient(145deg, ${theme.cardBg}, rgba(8,11,20,0.95))`,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {heroImageDataUri ? (
        <>
          <Img
            src={heroImageDataUri}
            style={{
              position: "absolute",
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${zoom})`,
              opacity: 0.72,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(180deg, transparent 20%, ${theme.bg}E8 100%)`,
            }}
          />
        </>
      ) : null}

      <div
        style={{
          width: 320,
          height: 320,
          borderRadius: 999,
          border: `3px dashed ${theme.secondary}88`,
          transform: `rotate(${rot1}deg)`,
          position: "absolute",
        }}
      />
      <div
        style={{
          width: 230,
          height: 230,
          borderRadius: 999,
          border: `4px solid ${theme.accent}`,
          transform: `rotate(${rot2}deg)`,
          position: "absolute",
          opacity: heroImageDataUri ? 0.55 : 1,
        }}
      />
      {!heroImageDataUri && (
        <div
          style={{
            width: 110,
            height: 110,
            borderRadius: 28,
            background: `linear-gradient(135deg, ${theme.accent}, ${theme.secondary})`,
            transform: `rotate(${Math.sin(frame / 20) * 14}deg)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              border: "4px solid #FFFFFF",
            }}
          />
        </div>
      )}
    </div>
  );
};

export const NeuralGraphVisual: React.FC<{ theme: VisualTheme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const layers = [
    [120, 245, 370],
    [95, 195, 295, 395],
    [155, 245, 335],
  ];
  const xPos = [150, 460, 770];

  const pulseProgress = (frame % 60) / 60;

  return (
    <div
      style={{
        width: "100%",
        height: 490,
        borderRadius: 34,
        border: `2px solid ${theme.secondary}55`,
        background: theme.cardBg,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <svg width="920" height="470" viewBox="0 0 920 470">
        {layers[0].map((y1, i) =>
          layers[1].map((y2, j) => (
            <line
              key={`a-${i}-${j}`}
              x1={xPos[0]}
              y1={y1}
              x2={xPos[1]}
              y2={y2}
              stroke={theme.accent}
              strokeOpacity={0.35}
              strokeWidth="3"
            />
          ))
        )}
        {layers[1].map((y1, i) =>
          layers[2].map((y2, j) => (
            <line
              key={`b-${i}-${j}`}
              x1={xPos[1]}
              y1={y1}
              x2={xPos[2]}
              y2={y2}
              stroke={theme.secondary}
              strokeOpacity={0.4}
              strokeWidth="3"
            />
          ))
        )}

        {/* Animated signal pulses */}
        {layers[0].map((y1, i) => {
          const y2 = layers[1][(i + 1) % layers[1].length];
          const px = interpolate(pulseProgress, [0, 1], [xPos[0], xPos[1]]);
          const py = interpolate(pulseProgress, [0, 1], [y1, y2]);
          return (
            <circle key={`p1-${i}`} cx={px} cy={py} r="9" fill="#FFFFFF" />
          );
        })}
        {layers[1].map((y1, i) => {
          const y2 = layers[2][i % layers[2].length];
          const px = interpolate(pulseProgress, [0, 1], [xPos[1], xPos[2]]);
          const py = interpolate(pulseProgress, [0, 1], [y1, y2]);
          return (
            <circle key={`p2-${i}`} cx={px} cy={py} r="8" fill={theme.highlight} />
          );
        })}

        {layers.map((ys, lIdx) =>
          ys.map((y, nIdx) => {
            const glow = 20 + Math.sin(frame / 10 + nIdx + lIdx) * 4;
            return (
              <circle
                key={`n-${lIdx}-${nIdx}`}
                cx={xPos[lIdx]}
                cy={y}
                r={glow}
                fill={lIdx === 1 ? theme.secondary : theme.accent}
                stroke="#F8FAFC"
                strokeWidth="3"
              />
            );
          })
        )}
      </svg>
    </div>
  );
};

export const MetricsBarsVisual: React.FC<{
  theme: VisualTheme;
  bars: ChartBar[];
}> = ({ theme, bars }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = bars?.length ? bars : [
    { label: "Speed", value: 88 },
    { label: "Accuracy", value: 93 },
    { label: "Efficiency", value: 86 },
    { label: "Scale", value: 95 },
  ];

  return (
    <div
      style={{
        width: "100%",
        height: 490,
        borderRadius: 34,
        border: `2px solid ${theme.accent}66`,
        background: theme.cardBg,
        padding: "46px 50px",
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-around",
      }}
    >
      {items.map((bar, idx) => {
        const grow = spring({
          frame: Math.max(0, frame - idx * 6),
          fps,
          config: { damping: 14, stiffness: 90 },
        });
        const pct = Math.round(bar.value * grow);
        const barHeight = Math.max(36, Math.round((pct / 100) * 290));
        return (
          <div
            key={bar.label}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: 150,
            }}
          >
            <div
              style={{
                color: theme.highlight,
                fontSize: 34,
                fontWeight: 900,
                marginBottom: 14,
              }}
            >
              {pct}%
            </div>
            <div
              style={{
                width: 96,
                height: barHeight,
                borderRadius: 20,
                background: `linear-gradient(180deg, ${theme.secondary}, ${theme.accent})`,
              }}
            />
            <div
              style={{
                color: "#E2E8F0",
                fontSize: 24,
                fontWeight: 700,
                marginTop: 18,
                textAlign: "center",
              }}
            >
              {bar.label}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const CodeTerminalVisual: React.FC<{
  theme: VisualTheme;
  headline: string;
}> = ({ theme, headline }) => {
  const frame = useCurrentFrame();
  const slug = headline.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 24);
  const lines = [
    `$ analyze --topic "${slug}"`,
    `[model] initializing inference graph...`,
    `[verify] cross-checking primary benchmark`,
    `[perf] latency -42% | throughput +2.4x`,
    `[status] READY FOR PRODUCTION`,
  ];

  const charsVisible = Math.floor(frame * 2.1);
  let budget = charsVisible;

  return (
    <div
      style={{
        width: "100%",
        height: 490,
        borderRadius: 34,
        border: `2px solid ${theme.secondary}66`,
        backgroundColor: "#060911",
        padding: 38,
        fontFamily: "Consolas, Menlo, monospace",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "flex", flexDirection: "row", gap: 12 }}>
        <div style={{ width: 18, height: 18, borderRadius: 99, backgroundColor: "#F43F5E" }} />
        <div style={{ width: 18, height: 18, borderRadius: 99, backgroundColor: "#FBBF24" }} />
        <div style={{ width: 18, height: 18, borderRadius: 99, backgroundColor: "#34D399" }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {lines.map((line, i) => {
          const shown = Math.max(0, Math.min(line.length, budget));
          budget -= line.length;
          const text = line.slice(0, shown);
          return (
            <div
              key={i}
              style={{
                color: i === 4 ? "#34D399" : i === 0 ? theme.highlight : "#CBD5E1",
                fontSize: 27,
                fontWeight: i === 4 ? 800 : 600,
              }}
            >
              {text}
            </div>
          );
        })}
      </div>

      <div
        style={{
          height: 8,
          width: `${Math.min(100, (frame / 180) * 100)}%`,
          borderRadius: 8,
          background: `linear-gradient(90deg, ${theme.accent}, ${theme.secondary})`,
        }}
      />
    </div>
  );
};

export const RadarShieldVisual: React.FC<{ theme: VisualTheme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const sweep = (frame * 4) % 360;
  const pulse = 1 + Math.sin(frame / 10) * 0.14;

  return (
    <div
      style={{
        width: "100%",
        height: 490,
        borderRadius: 34,
        border: `2px solid ${theme.accent}66`,
        background: theme.cardBg,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {[380, 270, 160].map((size, idx) => (
        <div
          key={size}
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: 999,
            border: `2px solid ${idx % 2 === 0 ? theme.accent : theme.secondary}66`,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          width: 380,
          height: 380,
          borderRadius: 999,
          background: `conic-gradient(from ${sweep}deg, ${theme.accent}77 0deg, transparent 70deg, transparent 360deg)`,
        }}
      />
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: 999,
          backgroundColor: theme.secondary,
          transform: `scale(${pulse})`,
          boxShadow: `0 0 40px ${theme.secondary}`,
        }}
      />
    </div>
  );
};

export const WaveformDiffusionVisual: React.FC<{ theme: VisualTheme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const count = 24;

  return (
    <div
      style={{
        width: "100%",
        height: 490,
        borderRadius: 34,
        border: `2px solid ${theme.secondary}66`,
        background: theme.cardBg,
        padding: "0 44px",
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      {Array.from({ length: count }).map((_, i) => {
        const h =
          70 +
          Math.abs(Math.sin(frame * 0.14 + i * 0.48)) * 220 +
          Math.abs(Math.cos(frame * 0.08 + i * 0.9)) * 70;
        return (
          <div
            key={i}
            style={{
              width: 20,
              height: Math.round(h),
              borderRadius: 999,
              background: `linear-gradient(180deg, ${theme.highlight}, ${theme.accent}, ${theme.secondary})`,
            }}
          />
        );
      })}
    </div>
  );
};

export const TimelineTakeawayVisual: React.FC<{ theme: VisualTheme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  const steps = [
    "Breakthrough Verified",
    "Architecture Tested",
    "Real-World Rollout",
  ];

  return (
    <div
      style={{
        width: "100%",
        height: 490,
        borderRadius: 34,
        border: `2px solid ${theme.accent}66`,
        background: theme.cardBg,
        padding: "56px 56px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {steps.map((label, idx) => {
        const active = frame >= idx * 25;
        return (
          <div
            key={label}
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 28,
              opacity: active ? 1 : 0.3,
            }}
          >
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 999,
                backgroundColor: active ? theme.accent : "#1E293B",
                border: `3px solid ${theme.secondary}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FFFFFF",
                fontSize: 26,
                fontWeight: 900,
              }}
            >
              {idx + 1}
            </div>
            <div
              style={{
                color: "#F8FAFC",
                fontSize: 36,
                fontWeight: 800,
              }}
            >
              {label}
            </div>
          </div>
        );
      })}
    </div>
  );
};
