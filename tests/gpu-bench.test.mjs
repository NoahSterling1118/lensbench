import test from "node:test";
import assert from "node:assert";
import http from "node:http";
import { benchmarkEndpoint, summarize, percentile } from "../gpu-bench.mjs";

test("percentile and summarize", () => {
  assert.strictEqual(percentile([1,2,3,4,5], 0.5), 3);
  const s = summarize([
    { latencyMs: 100, ttftMs: 40, chunkIntervalMs: 10, outputTokens: 5, contentChunks: 3, endOffsetMs: 100, error: null },
    { latencyMs: 200, ttftMs: 60, chunkIntervalMs: 20, outputTokens: 5, contentChunks: 3, endOffsetMs: 200, error: null },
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
  assert.strictEqual(result.summary.throughputTokensPerSec, null); // mock sends no usage: chunks != tokens
  assert.strictEqual(result.warmupExcluded, 2);
  assert.ok(result.note.includes("not GPU benchmarks"));
});

test("token accounting: chunks are not tokens; usage is authoritative", async () => {
  const server = http.createServer((req, res) => {
    let body=""; req.on("data",c=>body+=c); req.on("end",()=>{
      res.writeHead(200, {"content-type":"text/event-stream"});
      // split one SSE frame across network chunks + malformed event + usage-only terminal
      const frame = `data: ${JSON.stringify({choices:[{delta:{content:"hello world"}}]})}\n\n`;
      res.write(frame.slice(0, 10));
      setTimeout(() => {
        res.write(frame.slice(10));
        res.write("data: {malformed json\n\n");
        res.write(`data: ${JSON.stringify({choices:[{delta:{content:""}}], usage:{prompt_tokens:5, completion_tokens:42}})}\n\n`);
        res.write("data: [DONE]\n\n"); res.end();
      }, 10);
    });
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const result = await benchmarkEndpoint({ endpoint:`http://127.0.0.1:${server.address().port}/v1`,
    model:"mock", prompt:"hi", requests:2, concurrency:1, warmup:0, executionMode:"MOCK_CONTRACT" });
  server.close();
  assert.strictEqual(result.summary.outputTokens, 84); // provider usage 42 x2
  assert.strictEqual(result.summary.tokenSource, "provider_usage");
  assert.strictEqual(result.summary.contentChunks, 2); // one content chunk per request
  assert.ok(result.summary.chunkIntervalMs === null || result.summary.chunkIntervalMs.note.includes("not exact"));
});

test("no usage reported => tokens null, throughput null (never chunk-counted)", async () => {
  const server = http.createServer((req,res)=>{
    let b="";req.on("data",c=>b+=c);req.on("end",()=>{
      res.writeHead(200,{"content-type":"text/event-stream"});
      res.write(`data: ${JSON.stringify({choices:[{delta:{content:"x"}}]})}\n\n`);
      res.write("data: [DONE]\n\n"); res.end();
    });
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const result = await benchmarkEndpoint({ endpoint:`http://127.0.0.1:${server.address().port}/v1`,
    model:"mock", prompt:"hi", requests:1, concurrency:1, warmup:0, executionMode:"MOCK_CONTRACT" });
  server.close();
  assert.strictEqual(result.summary.outputTokens, null);
  assert.strictEqual(result.summary.throughputTokensPerSec, null);
  assert.strictEqual(result.summary.contentChunks, 1);
});

test("HTTP failure counted as error, not zero latency success", async () => {
  const server = http.createServer((req,res)=>{ res.writeHead(500); res.end("err"); });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const result = await benchmarkEndpoint({ endpoint:`http://127.0.0.1:${server.address().port}/v1`,
    model:"mock", prompt:"hi", requests:2, concurrency:1, warmup:0, executionMode:"MOCK_CONTRACT" });
  server.close();
  assert.strictEqual(result.summary.errors, 2);
  assert.strictEqual(result.summary.errorRate, 1);
});
