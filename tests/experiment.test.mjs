import test from "node:test";
import assert from "node:assert";
import { buildExperimentManifest, validateExperimentManifest, compareQuantization,
         paretoFrontier, parseNvidiaSmiCsv, telemetryStatus } from "../experiment.mjs";

const base = (over={}) => buildExperimentManifest({
  experimentId: "exp-1", timestamp: "2026-12-24T00:00:00Z",
  model: { id: "model-x", revision: "r1", precision: "FP16", contextLength: 8192 },
  provider: "local", inferenceEngine: "ollama",
  hardware: { model: "RTX 5080", runtimeVersion: "1.0", source: "OPERATOR_SUPPLIED" },
  workload: { datasetFingerprint: "abc", promptFingerprint: "p1",
              sampling: { temperature: 0 }, concurrency: 4 },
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
  const cand = base({ experimentId: "exp-2", model: { id: "model-x", revision: "r1", precision: "INT4", quantization: "AWQ", contextLength: 8192 },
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
  assert.strictEqual(rows[0].provenance, "PARSED_INPUT");
  assert.strictEqual(parseNvidiaSmiCsv(""), null);
  assert.strictEqual(telemetryStatus(null).available, false);
  assert.ok(telemetryStatus(null).note.includes("not zero"));
});

import { validateLiveCaptureEvidence, deterministicStringify, sha256,
         captureNvidiaTelemetry } from "../experiment.mjs";
import { percentile } from "../gpu-bench.mjs";

test("percentile nearest-rank boundaries", () => {
  assert.strictEqual(percentile([7], 0.5), 7);
  assert.strictEqual(percentile([1, 2], 0.5), 1);   // ceil(0.5*2)=1
  assert.strictEqual(percentile([1, 2, 3, 4, 5], 0.5), 3);
  assert.strictEqual(percentile([1,2,3,4,5], 0.95), 5);
  const twenty = Array.from({length:20},(_,i)=>i+1);
  assert.strictEqual(percentile(twenty, 0.5), 10);
  assert.strictEqual(percentile(twenty, 0.95), 19);
  assert.strictEqual(percentile(twenty, 0.99), 20);
  assert.strictEqual(percentile([], 0.5), null);
  assert.strictEqual(percentile(twenty, 0), null);
  assert.strictEqual(percentile(twenty, 1.5), null);
  assert.strictEqual(percentile(twenty, "x"), null);
});

test("pareto missing data is incomparable, never favorable", () => {
  const pts = paretoFrontier([
    { id: "full", quality: 0.9, latencyP50: 500, throughput: 40, memoryGB: 14 },
    { id: "noQuality", quality: null, latencyP50: 100, throughput: 99, memoryGB: 1 },
    { id: "noLatency", quality: 0.99, latencyP50: null, throughput: 99, memoryGB: 1 },
    { id: "noThroughput", quality: 0.99, latencyP50: 100, throughput: null, memoryGB: 1 },
    { id: "noVram", quality: 0.99, latencyP50: 100, throughput: 99, memoryGB: null },
    { id: "equal", quality: 0.9, latencyP50: 500, throughput: 40, memoryGB: 14 }
  ]);
  for (const id of ["noQuality","noLatency","noThroughput","noVram"])
    assert.strictEqual(pts.find(p=>p.id===id).paretoState, "INCOMPARABLE", id);
  assert.strictEqual(pts.find(p=>p.id==="full").paretoState, "PARETO_OPTIMAL");
  assert.strictEqual(pts.find(p=>p.id==="equal").paretoState, "PARETO_OPTIMAL");
  assert.deepStrictEqual(paretoFrontier([]), []);
});

test("quantization pairing: missing fingerprints never pair", () => {
  const bare = () => buildExperimentManifest({ experimentId: "x", executionMode: "MOCK_CONTRACT",
    model: { id: "m", precision: "FP16" }, results: { quality: { passRate: 0.9 } } });
  const cmp = compareQuantization(bare(), bare());
  assert.strictEqual(cmp.paired, false);
  assert.strictEqual(cmp.qualityComparability.state, "INSUFFICIENT_EVIDENCE");
  assert.strictEqual(cmp.qualityDelta, null);
});

test("live capture evidence validation rejects fabrication", () => {
  const raw = "NVIDIA GeForce RTX 5080, GPU-abc, 572.16, 16384, 8192, 73, 61, 210";
  const good = { provenance: "LIVE_CAPTURED", executable: "nvidia-smi",
    args: ["--query-gpu=name", "--format=csv"], exitCode: 0,
    capturedAt: new Date().toISOString(), rawOutput: raw,
    rawOutputSha256: sha256(raw), gpuUuid: "GPU-abc",
    driverVersion: "572.16", hardwareModel: "RTX 5080", completeness: 1 };
  assert.deepStrictEqual(validateLiveCaptureEvidence(good), []);
  assert.ok(validateLiveCaptureEvidence({ ...good, rawOutput: "forged" }).length > 0);
  assert.ok(validateLiveCaptureEvidence({ ...good, provenance: "PARSED_INPUT" }).length > 0);
  assert.ok(validateLiveCaptureEvidence(good, { maxAgeMs: -1 }).some(e=>e.includes("stale")));
  const manifest = base({ executionMode: "LIVE_GPU",
    hardware: { model: "RTX 5080", source: "LIVE_CAPTURED", liveCapture: good } });
  assert.deepStrictEqual(validateExperimentManifest(manifest), []);
});

test("deterministic serialization: unicode, nesting, unsupported", () => {
  assert.strictEqual(deterministicStringify({ b: [1, null, "中文"], a: { z: 1 } }),
                     deterministicStringify({ a: { z: 1 }, b: [1, null, "中文"] }));
  assert.throws(() => deterministicStringify({ f: () => 1 }), TypeError);
  assert.throws(() => deterministicStringify({ n: NaN }), TypeError);
});

test("capture adapter reports NOT_AVAILABLE without GPU tool", async () => {
  const r = await captureNvidiaTelemetry({ executable: "nvidia-smi-definitely-absent" });
  assert.strictEqual(r.provenance, "NOT_AVAILABLE");
});
