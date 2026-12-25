import http from "node:http";
import { renderTechPulseJob } from "./render.mjs";

const PORT = Number(process.env.PORT || 4000);

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "healthy", service: "techpulse-video-engine" }));
    return;
  }

  if (req.method === "POST" && req.url === "/render") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", async () => {
      try {
        const { props, outputVideo, outputThumb } = JSON.parse(body);
        await renderTechPulseJob(props, outputVideo, outputThumb);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, outputVideo, outputThumb }));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: String(err) }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`TechPulse Video Engine listening on http://0.0.0.0:${PORT}`);
});
