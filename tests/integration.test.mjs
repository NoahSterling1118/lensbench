// Integration: LensBench local proxy against a mock OpenAI-compatible upstream.
// Verifies streaming passthrough, auth forwarding, error propagation, static serving.
import { test, before, after } from "node:test";
import assert from "node:assert";
import { createServer } from "node:http";
import { spawn } from "node:child_process";

let upstream, proxy, upstreamPort, proxyPort = 44173, lastAuth = null;
before(async () => {
  upstream = createServer((req, res) => {
    lastAuth = req.headers.authorization;
    let body = "";
    req.on("data", c => body += c);
    req.on("end", () => {
      const j = JSON.parse(body || "{}");
      if (j.model === "bad-model") { res.writeHead(404, {"Content-Type":"application/json"}); return res.end(JSON.stringify({error:"model not found"})); }
      if (j.stream) {
        res.writeHead(200, {"Content-Type":"text/event-stream"});
        res.write('data: {"model":"mock-1","choices":[{"delta":{"content":"Hel"}}]}\n\n');
        res.write('data: {"model":"mock-1","choices":[{"delta":{"content":"lo"}}],"usage":{"prompt_tokens":3,"completion_tokens":2}}\n\n');
        res.end("data: [DONE]\n\n");
      } else {
        res.writeHead(200, {"Content-Type":"application/json"});
        res.end(JSON.stringify({model:"mock-1",choices:[{message:{content:"Hello"}}],usage:{prompt_tokens:3,completion_tokens:2}}));
      }
    });
  });
  await new Promise(r => upstream.listen(0, "127.0.0.1", r));
  upstreamPort = upstream.address().port;
  proxy = spawn("node", ["server.mjs"], { cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, PORT: String(proxyPort), LENSBENCH_UPSTREAM: `http://127.0.0.1:${upstreamPort}/v1` } });
  await new Promise(r => setTimeout(r, 700));
});
after(() => { proxy.kill(); upstream.close(); });

test("static app is served", async () => {
  const res = await fetch(`http://127.0.0.1:${proxyPort}/`);
  assert.strictEqual(res.status, 200);
  assert.ok((await res.text()).includes("LensBench"));
});
test("path traversal is blocked", async () => {
  const res = await fetch(`http://127.0.0.1:${proxyPort}/../MEMORY.md`);
  assert.ok([403,404].includes(res.status));
});
test("non-streaming chat completion via proxy, auth forwarded", async () => {
  const res = await fetch(`http://127.0.0.1:${proxyPort}/api/chat/completions`, {
    method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer test-key-123"},
    body: JSON.stringify({model:"mock-1", messages:[{role:"user",content:"hi"}]}) });
  assert.strictEqual(res.status, 200);
  const j = await res.json();
  assert.strictEqual(j.choices[0].message.content, "Hello");
  assert.strictEqual(lastAuth, "Bearer test-key-123");
});
test("streaming SSE passthrough with usage frame", async () => {
  const res = await fetch(`http://127.0.0.1:${proxyPort}/api/chat/completions`, {
    method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer k"},
    body: JSON.stringify({model:"mock-1", stream:true, messages:[{role:"user",content:"hi"}]}) });
  const text = await res.text();
  assert.ok(text.includes('"Hel"') && text.includes("[DONE]") && text.includes("prompt_tokens"));
});
test("upstream error propagates with status", async () => {
  const res = await fetch(`http://127.0.0.1:${proxyPort}/api/chat/completions`, {
    method:"POST", headers:{"Content-Type":"application/json", Authorization:"Bearer k"},
    body: JSON.stringify({model:"bad-model", messages:[]}) });
  assert.strictEqual(res.status, 404);
});
test("missing key rejected when no env key", async () => {
  const res = await fetch(`http://127.0.0.1:${proxyPort}/api/chat/completions`, {
    method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({model:"mock-1",messages:[]}) });
  assert.strictEqual(res.status, 401);
});
