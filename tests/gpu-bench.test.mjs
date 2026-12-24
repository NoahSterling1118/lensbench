import test from "node:test";
import assert from "node:assert";
import http from "node:http";
import { benchmarkEndpoint, summarize, percentile } from "../gpu-bench.mjs";

test("percentile and summarize", () => {
  assert.strictEqual(percentile([1,2,3,4,5], 0.5), 3);
  const s = summarize([
    { latencyMs: 100, ttftMs: 40, interTokenMs: 10, outputTokens: 5, endOffsetMs: 100, error: null },
    { latencyMs: 200, ttftMs: 60, interTokenMs: 20, outputTokens: 5, endOffsetMs: 200, error: null },
    { latencyMs: 50, error: "boom", endOffsetMs: 50 }
  ]);
  assert.strictEqual(s.errors, 1);
  assert.strictEqual(s.outputTokens, 10);
  assert.ok(s.throughputTokensPerSec > 0);
});

test("benchmark against mock OpenAI-compatible endpoint (MOCK_CONTRACT)", async () => {
  const server = http.createServer((req, res) => {
    let body = ""; req.on("data", (c) => body += c); req.on("end", () => {
      res.writeHead(200, { "content-type": "text/event-stream" });
      let i = 0;
      const timer = setInterval(() => {
        if (i < 4) { res.write(`data: ${JSON.stringify({choices:[{delta:{content:"tok"}}]})}\n\n`); i++; }
        else { res.write("data: [DONE]\n\n"); clearInterval(timer); res.end(); }
      }, 5);
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const result = await benchmarkEndpoint({
    endpoint: `http://127.0.0.1:${port}/v1`, model: "mock-model",
    prompt: "Say tok", requests: 6, concurrency: 3, warmup: 2,
    executionMode: "MOCK_CONTRACT"
  });
  server.close();
  assert.strictEqual(result.executionMode, "MOCK_CONTRACT");
  assert.strictEqual(result.summary.requests, 6);
  assert.strictEqual(result.summary.errors, 0);
  assert.ok(result.summary.ttftMs.p50 > 0);
  assert.ok(result.summary.throughputTokensPerSec > 0);
  assert.strictEqual(result.warmupExcluded, 2);
  assert.ok(result.note.includes("not GPU benchmarks"));
});
