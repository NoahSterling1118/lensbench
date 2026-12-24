// LensBench inference endpoint benchmark.
// Measures latency / TTFT / inter-token latency / throughput / concurrency
// behaviour of any OpenAI-compatible inference endpoint (e.g. a self-hosted
// NVIDIA NIM container, Triton with an OpenAI-compatible frontend, vLLM,
// Ollama). It makes no GPU claims by itself: hardware, driver, precision and
// engine must be recorded in the experiment manifest by the operator, and
// results without that metadata must not be presented as GPU benchmarks.
import { performance } from "node:perf_hooks";

export function percentile(sorted, q) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.floor(q * sorted.length));
  return sorted[idx];
}

export function summarize(samples) {
  const ok = samples.filter((s) => !s.error);
  const lat = ok.map((s) => s.latencyMs).sort((a, b) => a - b);
  const ttft = ok.filter((s) => s.ttftMs != null).map((s) => s.ttftMs).sort((a, b) => a - b);
  const itl = ok.filter((s) => s.interTokenMs != null).map((s) => s.interTokenMs).sort((a, b) => a - b);
  const totalTokens = ok.reduce((a, s) => a + (s.outputTokens || 0), 0);
  const wallMs = samples.length ? Math.max(...samples.map((s) => s.endOffsetMs)) : 0;
  return {
    requests: samples.length,
    errors: samples.length - ok.length,
    errorRate: samples.length ? (samples.length - ok.length) / samples.length : null,
    latencyMs: { p50: percentile(lat, 0.5), p95: percentile(lat, 0.95), p99: percentile(lat, 0.99),
                 mean: lat.length ? lat.reduce((a, b) => a + b, 0) / lat.length : null },
    ttftMs: ttft.length ? { p50: percentile(ttft, 0.5), p95: percentile(ttft, 0.95) } : null,
    interTokenMs: itl.length ? { p50: percentile(itl, 0.5), p95: percentile(itl, 0.95) } : null,
    outputTokens: totalTokens,
    throughputTokensPerSec: wallMs > 0 ? totalTokens / (wallMs / 1000) : null,
    requestsPerSec: wallMs > 0 ? ok.length / (wallMs / 1000) : null,
    wallMs
  };
}

async function oneRequest(opts, t0) {
  const start = performance.now();
  const sample = { startOffsetMs: start - t0, ttftMs: null, interTokenMs: null, outputTokens: 0, error: null };
  try {
    const res = await fetch(opts.endpoint.replace(/\/$/, "") + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json",
                 ...(opts.apiKey ? { authorization: "Bearer " + opts.apiKey } : {}) },
      body: JSON.stringify({ model: opts.model, stream: true, temperature: 0,
        max_tokens: opts.maxTokens || 64,
        messages: [{ role: "user", content: opts.prompt }] }),
      signal: AbortSignal.timeout(opts.timeoutMs || 60000)
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "", lastTokenAt = null, tokenTimes = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n"); buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        let parsed; try { parsed = JSON.parse(data); } catch { continue; }
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) {
          const now = performance.now();
          if (sample.ttftMs == null) sample.ttftMs = now - start;
          if (lastTokenAt != null) tokenTimes.push(now - lastTokenAt);
          lastTokenAt = now;
          sample.outputTokens++;
        }
        if (parsed.usage?.completion_tokens) sample.outputTokens = parsed.usage.completion_tokens;
      }
    }
    if (tokenTimes.length) sample.interTokenMs = tokenTimes.reduce((a, b) => a + b, 0) / tokenTimes.length;
  } catch (e) {
    sample.error = String(e && e.message || e);
  }
  sample.latencyMs = performance.now() - start;
  sample.endOffsetMs = performance.now() - t0;
  return sample;
}

export async function benchmarkEndpoint(opts) {
  const concurrency = Math.max(1, opts.concurrency || 1);
  const total = Math.max(1, opts.requests || 10);
  const warmup = Math.max(0, opts.warmup ?? 2);
  // Warm-up requests are executed but excluded from samples (cold-start /
  // kernel-compilation effects are reported separately, never hidden).
  const warmupSamples = [];
  for (let i = 0; i < warmup; i++) warmupSamples.push(await oneRequest(opts, performance.now()));
  const t0 = performance.now();
  const samples = [];
  let issued = 0;
  async function worker() {
    while (issued < total) { issued++; samples.push(await oneRequest(opts, t0)); }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return {
    executionMode: opts.executionMode || "LIVE_MODEL",
    endpoint: opts.endpoint, model: opts.model,
    concurrency, requests: total, warmupExcluded: warmup,
    warmupLatencyMs: warmupSamples.map((s) => Math.round(s.latencyMs)),
    summary: summarize(samples),
    hardware: opts.hardware || null,
    note: opts.hardware
      ? "operator-recorded hardware metadata; verify against nvidia-smi output in the manifest"
      : "NO hardware metadata recorded: these are endpoint timings, not GPU benchmarks"
  };
}
