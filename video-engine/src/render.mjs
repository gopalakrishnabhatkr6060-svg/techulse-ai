import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const engineRoot = path.resolve(__dirname, "..");

let cachedBundle = null;

async function getServeUrl() {
  if (!cachedBundle) {
    cachedBundle = await bundle({
      entryPoint: path.join(__dirname, "index.ts"),
      webpackOverride: (config) => config,
    });
  }
  return cachedBundle;
}

export async function renderTechPulseJob(props, outputVideo, outputThumb) {
  const serveUrl = await getServeUrl();
  const composition = await selectComposition({
    serveUrl,
    id: "TechPulseShort",
    inputProps: props,
  });

  const silentVideo = outputVideo.replace(/\.mp4$/i, ".silent.mp4");
  fs.mkdirSync(path.dirname(outputVideo), { recursive: true });
  fs.mkdirSync(path.dirname(outputThumb), { recursive: true });

  let lastLog = 0;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    pixelFormat: "yuv420p",
    outputLocation: silentVideo,
    inputProps: props,
    onProgress: ({ progress, renderedFrames, encodedFrames }) => {
      const now = Date.now();
      if (now - lastLog > 5000 || progress === 1) {
        lastLog = now;
        console.log(
          `[renderMedia] ${(progress * 100).toFixed(1)}% rendered=${renderedFrames} encoded=${encodedFrames}`
        );
      }
    },
  });

  await renderStill({
    composition,
    serveUrl,
    output: outputThumb,
    frame: Math.min(30, Math.max(0, composition.durationInFrames - 1)),
    inputProps: props,
  });

  if (props.audioPath && fs.existsSync(props.audioPath)) {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        silentVideo,
        "-i",
        props.audioPath,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        "-shortest",
        outputVideo,
      ],
      { stdio: "inherit" }
    );
    fs.rmSync(silentVideo, { force: true });
  } else {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        silentVideo,
        "-c:v",
        "copy",
        "-movflags",
        "+faststart",
        outputVideo,
      ],
      { stdio: "inherit" }
    );
    fs.rmSync(silentVideo, { force: true });
  }
}

// CLI execution: node src/render.mjs <props.json> <out.mp4> <thumb.png>
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , propsPath, outVideo, outThumb] = process.argv;
  if (!propsPath || !outVideo || !outThumb) {
    console.error("Usage: node src/render.mjs <props.json> <out.mp4> <thumb.png>");
    process.exit(1);
  }
  const props = JSON.parse(fs.readFileSync(propsPath, "utf8"));
  renderTechPulseJob(props, outVideo, outThumb)
    .then(() => {
      console.log("Rendered:", outVideo);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
