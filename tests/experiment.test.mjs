import test from "node:test";
import assert from "node:assert";
import { buildExperimentManifest, validateExperimentManifest, compareQuantization,
         paretoFrontier, parseNvidiaSmiCsv, telemetryStatus } from "../experiment.mjs";

const base = (over={}) => buildExperimentManifest({
  experimentId: "exp-1", timestamp: "2026-12-24T00:00:00Z",
  model: { id: "model-x", precision: "FP16" },
  workload: { datasetFingerprint: "abc", concurrency: 4 },
  results: { quality: { passRate: 0.9 }, latency: { p50: 500 },
             throughput: { tokensPerSec: 40 }, resources: { vramPeakGB: 14 } },
  executionMode: "MOCK_CONTRACT", ...over });

test("manifest integrity and validation", () => {
  const m = base();
  assert.deepStrictEqual(validateExperimentManifest(m), []);
  const tampered = { ...m, provider: "evil" };
  assert.ok(validateExperimentManifest(tampered).some(e => e.includes("integrity")));
  const fakeGpu = base({ executionMode: "LIVE_GPU", hardware: { model: "RTX 5080", source: "operator_supplied" } });
  assert.ok(validateExperimentManifest(fakeGpu).some(e => e.includes("LIVE_GPU")));
});

test("quantization comparison paired vs unpaired", () => {
  const cand = base({ experimentId: "exp-2", model: { id: "model-x", precision: "INT4", quantization: "AWQ" },
    results: { quality: { passRate: 0.87 }, latency: { p50: 320 },
               throughput: { tokensPerSec: 65 }, resources: { vramPeakGB: 7 } } });
  const cmp = compareQuantization(base(), cand);
  assert.strictEqual(cmp.paired, true);
  assert.ok(Math.abs(cmp.qualityDelta + 0.03) < 1e-9);
  assert.ok(cmp.throughputRatio > 1.6);
  const unpaired = compareQuantization(base(), base({ workload: { datasetFingerprint: "zzz" } }));
  assert.strictEqual(unpaired.paired, false);
});

test("pareto frontier without composite score", () => {
  const pts = paretoFrontier([
    { id: "fp16", quality: 0.90, latencyP50: 500, throughput: 40, memoryGB: 14 },
    { id: "int4", quality: 0.87, latencyP50: 320, throughput: 65, memoryGB: 7 },
    { id: "bad",  quality: 0.80, latencyP50: 600, throughput: 30, memoryGB: 15 }
  ]);
  assert.strictEqual(pts.find(p=>p.id==="fp16").paretoOptimal, true);
  assert.strictEqual(pts.find(p=>p.id==="int4").paretoOptimal, true);
  assert.strictEqual(pts.find(p=>p.id==="bad").paretoOptimal, false);
});

test("telemetry parsing and missing-is-not-zero", () => {
  const rows = parseNvidiaSmiCsv("NVIDIA GeForce RTX 5080, 572.16, 16384, 8192, 73, 61, 210.5");
  assert.strictEqual(rows[0].gpuUtilizationPct, 73);
  assert.strictEqual(rows[0].source, "telemetry_observed");
  assert.strictEqual(parseNvidiaSmiCsv(""), null);
  assert.strictEqual(telemetryStatus(null).available, false);
  assert.ok(telemetryStatus(null).note.includes("not zero"));
});
