// LensBench local server: serves the static app and proxies chat-completion
// requests to an OpenAI-compatible endpoint (default: xAI Grok API).
// Use this when the provider blocks browser CORS, or to keep your key out of
// the browser entirely by setting XAI_API_KEY in your shell.
//
//   XAI_API_KEY=xai-... node server.mjs        # key from environment
//   node server.mjs                            # key forwarded from the UI
//
// The key is never logged or written to disk. Binds to 127.0.0.1 only.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 4173);
const upstream = (process.env.LENSBENCH_UPSTREAM || "https://api.grok.com/v1").replace(/\/$/, "");
const envKey = process.env.XAI_API_KEY || process.env.GROK_API_KEY || "";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".md": "text/markdown", ".png": "image/png", ".svg": "image/svg+xml" };

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if ((url.pathname === "/api/chat/completions" || url.pathname === "/api/responses") && req.method === "POST") {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > 1024 * 1024) { res.writeHead(413, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ error: "Request body too large (max 1 MB)." })); }
      chunks.push(c);
    }
    const auth = envKey ? `Bearer ${envKey}` : req.headers.authorization;
    if (!auth) { res.writeHead(401, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ error: "No API key: set XAI_API_KEY or enter one in the UI." })); }
    try {
      const up = await fetch(upstream + url.pathname.replace("/api", ""), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: auth },
        body: Buffer.concat(chunks),
        signal: AbortSignal.timeout(120000),
      });
      res.writeHead(up.status, { "Content-Type": up.headers.get("content-type") || "application/json" });
      if (up.body) { for await (const c of up.body) res.write(c); }
      res.end();
    } catch (e) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Upstream request failed: " + e.message }));
    }
    return;
  }
  const path = normalize(join(root, url.pathname === "/" ? "index.html" : url.pathname));
  if (!path.startsWith(root)) { res.writeHead(403); return res.end("Forbidden"); }
  try {
    const data = await readFile(path);
    res.writeHead(200, { "Content-Type": types[extname(path)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404); res.end("Not found"); }
});
server.listen(port, "127.0.0.1", () => {
  console.log(`LensBench running at http://127.0.0.1:${port}`);
  console.log(`Proxying /api/chat/completions and /api/responses -> ${upstream} (key: ${envKey ? "from environment" : "forwarded from UI"})`);
  console.log("In the UI, choose Custom mode and set the endpoint to http://127.0.0.1:" + port + "/api");
});
