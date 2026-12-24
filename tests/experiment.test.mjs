import test from "node:test";
import assert from "node:assert";
import { buildExperimentManifest, validateExperimentManifest, compareQuantization,
         paretoFrontier, parseNvidiaSmiCsv, telemetryStatus } from "../experiment.mjs";

const base = (over={}) => buildExperimentManifest({
  experimentId: "exp-1", timestamp: "2026-12-24T00:00:00Z",
  model: { id: "model-x", revision: "r1", precision: "FP16", contextLength: 8192,
           weightFingerprint: "w1", quantizationConfig: { method: "none" } },
  provider: "local", inferenceEngine: "ollama",
  hardware: { model: "RTX 5080", runtimeVersion: "1.0", driverVersion: "572.16",
              cudaVersion: "12.8", source: "OPERATOR_SUPPLIED",
              liveCapture: { gpuUuid: "GPU-abc" } },
  workload: { datasetFingerprint: "abc", promptFingerprint: "p1", evalSuiteVersion: "1.1.0",
              batchSize: 1,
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
  const cand = base({ experimentId: "exp-2", model: { id: "model-x", revision: "r1", precision: "INT4", quantization: "AWQ", contextLength: 8192,
             weightFingerprint: "w1", quantizationConfig: { method: "none" } },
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
  const good = { provenance: "LIVE_CAPTURED", executable: "/usr/bin/nvidia-smi",
    resolvedExecutablePath: "/usr/bin/nvidia-smi", executableSha256: "a".repeat(64),
    args: ["--query-gpu=name", "--format=csv"], exitCode: 0,
    capturedAt: new Date().toISOString(), rawOutput: raw,
    rawOutputSha256: sha256(raw), gpuUuid: "GPU-abc",
    driverVersion: "572.16", hardwareModel: "NVIDIA GeForce RTX 5080", completeness: 1 };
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

test("007C evidence: basename, future, stale, unbound, mismatch rejected", () => {
  const raw = "NVIDIA GeForce RTX 5080, GPU-abc, 572.16, 16384, 8192, 73, 61, 210";
  const good = { provenance: "LIVE_CAPTURED", resolvedExecutablePath: "/usr/bin/nvidia-smi",
    executableSha256: "c".repeat(64), args: ["--query-gpu=name"], exitCode: 0, capturedAt: new Date().toISOString(),
    rawOutput: raw, rawOutputSha256: sha256(raw), gpuUuid: "GPU-abc",
    driverVersion: "572.16", hardwareModel: "NVIDIA GeForce RTX 5080", completeness: 1 };
  assert.deepStrictEqual(validateLiveCaptureEvidence(good), []);
  assert.ok(validateLiveCaptureEvidence({ ...good, resolvedExecutablePath: "nvidia-smi" }).length > 0);
  assert.ok(validateLiveCaptureEvidence({ ...good, resolvedExecutablePath: "/tmp/evil/nvidia-smi.exe " }).length > 0,
    "trailing-space executable name must be rejected");
  assert.ok(validateLiveCaptureEvidence({ ...good, capturedAt: new Date(Date.now()+3600e3).toISOString() })
    .some(e=>e.includes("future")));
  assert.ok(validateLiveCaptureEvidence({ ...good, capturedAt: new Date(Date.now()-25*3600e3).toISOString() })
    .some(e=>e.includes("stale"))); // default 24h enforced
  assert.ok(validateLiveCaptureEvidence({ ...good, gpuUuid: "GPU-other" }).some(e=>e.includes("unbound")));
  const mismatch = base({ executionMode: "LIVE_GPU",
    hardware: { model: "RTX 4090", source: "LIVE_CAPTURED", liveCapture: good } });
  assert.ok(validateExperimentManifest(mismatch).some(e=>e.includes("mismatch")));
});

test("007C pareto numeric validation", () => {
  const pts = paretoFrontier([
    { id: "nan", quality: NaN, latencyP50: 1, throughput: 1, memoryGB: 1 },
    { id: "inf", quality: 0.9, latencyP50: Infinity, throughput: 1, memoryGB: 1 },
    { id: "str", quality: "0.9", latencyP50: 1, throughput: 1, memoryGB: 1 },
    { id: "neg", quality: 0.9, latencyP50: -5, throughput: 1, memoryGB: 1 },
    { id: "zero", quality: 0, latencyP50: 0, throughput: 0, memoryGB: 0 },
    { id: "dup", quality: 0, latencyP50: 0, throughput: 0, memoryGB: 0 }
  ]);
  for (const id of ["nan","inf","str","neg"])
    assert.strictEqual(pts.find(p=>p.id===id).paretoState, "INCOMPARABLE", id);
  assert.strictEqual(pts.find(p=>p.id==="zero").paretoState, "PARETO_OPTIMAL");
  assert.strictEqual(pts.find(p=>p.id==="dup").paretoState, "PARETO_OPTIMAL");
});

test("007C serialization sparse/undefined and manifest schema", () => {
  assert.throws(() => deterministicStringify([1, , 3]), TypeError);
  assert.throws(() => deterministicStringify([1, undefined]), TypeError);
  assert.throws(() => deterministicStringify({ a: Infinity }), TypeError);
  const bad = base(); bad.evidence = [42];
  assert.ok(validateExperimentManifest(bad).length > 0);
  const badHash = base(); badHash.integrity = { algorithm: "md5", hash: "xyz" };
  assert.ok(validateExperimentManifest(badHash).some(e=>e.includes("integrity")));
});

import { canonicalHardwareModel, MAX_EVIDENCE_AGE_MS } from "../experiment.mjs";

test("007D executable identity enforcement", () => {
  const raw = "NVIDIA GeForce RTX 5080, GPU-abc, 572.16, 16384, 8192, 73, 61, 210";
  const good = { provenance: "LIVE_CAPTURED", resolvedExecutablePath: "/usr/bin/nvidia-smi",
    executableSha256: "b".repeat(64), args: ["--query-gpu=name"], exitCode: 0,
    capturedAt: new Date().toISOString(), rawOutput: raw, rawOutputSha256: sha256(raw),
    gpuUuid: "GPU-abc", driverVersion: "572.16",
    hardwareModel: "NVIDIA GeForce RTX 5080", completeness: 1 };
  assert.deepStrictEqual(validateLiveCaptureEvidence(good), []);
  const noHash = { ...good }; delete noHash.executableSha256;
  assert.ok(validateLiveCaptureEvidence(noHash).some(e=>e.includes("executableSha256 required")));
  assert.ok(validateLiveCaptureEvidence({ ...good, executableSha256: "XYZ" }).length > 0);
  assert.ok(validateLiveCaptureEvidence({ ...good, executableSha256: "B".repeat(64) }).length > 0);
  assert.ok(validateLiveCaptureEvidence({ ...good, resolvedExecutablePath: "" }).length > 0);
  assert.ok(validateLiveCaptureEvidence({ ...good, resolvedExecutablePath: "/usr/bin/fake-smi" }).length > 0);
});

test("007D exact hardware identity matching", () => {
  assert.strictEqual(canonicalHardwareModel("NVIDIA GeForce RTX 5080"), "rtx 5080");
  assert.strictEqual(canonicalHardwareModel("  RTX   5080 "), "rtx 5080");
  assert.notStrictEqual(canonicalHardwareModel("RTX 5080 Ti"), canonicalHardwareModel("RTX 5080"));
  assert.notStrictEqual(canonicalHardwareModel("RTX 508"), canonicalHardwareModel("RTX 5080"));
  assert.strictEqual(canonicalHardwareModel(""), null);
  const raw = "NVIDIA GeForce RTX 5080 Ti, GPU-abc, 572.16, 16384, 8192, 73, 61, 210";
  const ev = { provenance: "LIVE_CAPTURED", resolvedExecutablePath: "/usr/bin/nvidia-smi",
    executableSha256: "b".repeat(64), args: ["--query-gpu=name"], exitCode: 0,
    capturedAt: new Date().toISOString(), rawOutput: raw, rawOutputSha256: sha256(raw),
    gpuUuid: "GPU-abc", driverVersion: "572.16",
    hardwareModel: "NVIDIA GeForce RTX 5080 Ti", completeness: 1 };
  const m = base({ executionMode: "LIVE_GPU",
    hardware: { model: "RTX 5080", source: "LIVE_CAPTURED", liveCapture: ev } });
  assert.ok(validateExperimentManifest(m).some(e=>e.includes("mismatch")),
    "5080 manifest must not match 5080 Ti capture");
});

test("007D timestamp policy boundaries", () => {
  const raw = "NVIDIA GeForce RTX 5080, GPU-abc, 572.16, 16384, 8192, 73, 61, 210";
  const mk = (t) => ({ provenance: "LIVE_CAPTURED", resolvedExecutablePath: "/usr/bin/nvidia-smi",
    executableSha256: "b".repeat(64), args: ["--query-gpu=name"], exitCode: 0,
    capturedAt: new Date(t).toISOString(), rawOutput: raw, rawOutputSha256: sha256(raw),
    gpuUuid: "GPU-abc", driverVersion: "572.16",
    hardwareModel: "NVIDIA GeForce RTX 5080", completeness: 1 });
  const now = Date.now();
  assert.deepStrictEqual(validateLiveCaptureEvidence(mk(now - MAX_EVIDENCE_AGE_MS + 60000)), []);
  assert.ok(validateLiveCaptureEvidence(mk(now - MAX_EVIDENCE_AGE_MS - 60000)).some(e=>e.includes("stale")));
  assert.deepStrictEqual(validateLiveCaptureEvidence(mk(now + 4*60000)), []); // within skew
  assert.ok(validateLiveCaptureEvidence(mk(now + 6*60000)).some(e=>e.includes("future")));
  assert.ok(validateLiveCaptureEvidence({ ...mk(now), capturedAt: "not-a-date" }).length > 0);
});

test("007D malformed nested manifests and tampering", () => {
  const a = base(); a.results = { latency: [1,2,3] };
  assert.ok(validateExperimentManifest(a).some(e=>e.includes("results.latency")));
  const b = base(); b.results = { quality: { passRate: "0.9" } };
  assert.ok(validateExperimentManifest(b).some(e=>e.includes("passRate")));
  const c = base(); c.hardware = "RTX 5080";
  assert.ok(validateExperimentManifest(c).length > 0);
  const d = base(); d.provider = "tampered";
  assert.ok(validateExperimentManifest(d).some(e=>e.includes("integrity")));
  // historical v1.7.0-style manifest remains readable (not LIVE_GPU)
  const hist = base({ executionMode: "LIVE_MODEL",
    hardware: { model: "RTX 5080", source: "telemetry_observed" } });
  assert.deepStrictEqual(validateExperimentManifest(hist), []);
});

import { evidenceState, verifyExecutableOnMachine, offlineEvidenceNote } from "../experiment.mjs";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";

test("007E executable replacement detection (live process)", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lb-"));
  const exe = path.join(dir, "nvidia-smi");
  fs.writeFileSync(exe, "original-bytes");
  const ev = { resolvedExecutablePath: exe, executableSha256: sha256("original-bytes") };
  assert.strictEqual((await verifyExecutableOnMachine(ev)).verified, true);
  fs.writeFileSync(exe, "replaced-bytes"); // executable replacement
  const after = await verifyExecutableOnMachine(ev);
  assert.strictEqual(after.verified, false);
  assert.notStrictEqual(after.actualSha256, after.recordedSha256);
  assert.ok(offlineEvidenceNote().includes("never hardware attestation"));
  fs.rmSync(dir, { recursive: true, force: true });
});

test("007E evidence state machine: no self-promotion", () => {
  assert.strictEqual(evidenceState(null), "NOT_AVAILABLE");
  assert.strictEqual(evidenceState({ provenance: "VERIFIED_HARDWARE_IDENTITY" }), "NOT_AVAILABLE");
  assert.strictEqual(evidenceState({ provenance: "PARSED_INPUT" }), "PARSED_INPUT");
  const raw = "NVIDIA GeForce RTX 5080, GPU-abc, 572.16, 16384, 8192, 73, 61, 210";
  const ev = { provenance: "LIVE_CAPTURED", resolvedExecutablePath: "/usr/bin/nvidia-smi",
    executableSha256: "b".repeat(64), args: ["--query-gpu=name"], exitCode: 0,
    capturedAt: new Date().toISOString(), rawOutput: raw, rawOutputSha256: sha256(raw),
    gpuUuid: "GPU-abc", driverVersion: "572.16",
    hardwareModel: "NVIDIA GeForce RTX 5080", completeness: 1 };
  assert.strictEqual(evidenceState(ev), "LIVE_CAPTURED"); // offline never promotes (007F)
  const tampered = { ...ev, rawOutput: raw.replace("5080", "4090") };
  assert.strictEqual(evidenceState(tampered), "LIVE_CAPTURED"); // integrity fails, no promotion
});

test("007E complete numeric schema rejects invalid values", () => {
  const cases = [
    [{ results: { quality: { passRate: 1.5 } } }, "passRate"],
    [{ results: { resources: { gpuUtilizationPct: 140 } } }, "gpuUtilizationPct"],
    [{ results: { latency: { p50: -1 } } }, "p50"],
    [{ results: { throughput: { tokensPerSec: "40" } } }, "tokensPerSec"],
    [{ workload: { concurrency: 1e12 } }, "concurrency"]
  ];
  for (const [over, field] of cases) {
    const m = base(over);
    assert.ok(validateExperimentManifest(m).some(e => e.includes(field)), field);
  }
  const nan = base(); nan.results.errors = { rate: NaN };
  assert.ok(validateExperimentManifest(nan).some(e => e.includes("rate")));
  const inf = base(); inf.results.latency = { p50: Infinity };
  assert.ok(validateExperimentManifest(inf).some(e => e.includes("p50")));
  const zeros = base({ results: { quality: { passRate: 0 }, latency: { p50: 0 },
    resources: { gpuUtilizationPct: 0, vramPeakGB: 0 } } });
  assert.deepStrictEqual(validateExperimentManifest(zeros), []); // legitimate zero preserved
});

import { verifyEvidenceLive } from "../experiment.mjs";

test("007F fake hash / missing / replaced executable cannot promote", async () => {
  const raw = "NVIDIA GeForce RTX 5080, GPU-abc, 572.16, 16384, 8192, 73, 61, 210";
  const mk = (over={}) => ({ provenance: "LIVE_CAPTURED",
    resolvedExecutablePath: "/usr/bin/nvidia-smi", executableSha256: "f".repeat(64),
    args: ["--query-gpu=name"], exitCode: 0, capturedAt: new Date().toISOString(),
    rawOutput: raw, rawOutputSha256: sha256(raw), gpuUuid: "GPU-abc",
    driverVersion: "572.16", hardwareModel: "NVIDIA GeForce RTX 5080",
    completeness: 1, ...over });
  // fake well-formed hash, offline: no promotion
  assert.strictEqual(evidenceState(mk()), "LIVE_CAPTURED");
  // fake hash, live check: executable missing/mismatched -> fail closed
  assert.strictEqual((await verifyEvidenceLive(mk())).verified, false);
  // self-asserted verified flag ignored
  assert.strictEqual((await verifyEvidenceLive(mk({ verified: true, state: "INTEGRITY_VERIFIED" }))).verified, false);
  // genuine local record: real file bytes match -> INTEGRITY_VERIFIED only via live path
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lb-"));
  const exe = path.join(dir, "nvidia-smi");
  fs.writeFileSync(exe, "genuine-bytes");
  const genuine = mk({ resolvedExecutablePath: exe, executableSha256: sha256("genuine-bytes") });
  assert.strictEqual(evidenceState(genuine), "LIVE_CAPTURED"); // offline still capped
  const live = await verifyEvidenceLive(genuine);
  assert.strictEqual(live.state, "INTEGRITY_VERIFIED");
  fs.writeFileSync(exe, "replaced");
  assert.strictEqual((await verifyEvidenceLive(genuine)).verified, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("007F integer semantic validation", () => {
  for (const [over, field] of [
    [{ workload: { batchSize: 1.5 } }, "batchSize"],
    [{ workload: { concurrency: 2.5 } }, "concurrency"],
    [{ workload: { repetitions: 0.5 } }, "repetitions"],
    [{ workload: { inputTokens: 10.2 } }, "inputTokens"]
  ]) {
    assert.ok(validateExperimentManifest(base(over)).some(e => e.includes(field)), field);
  }
  const ok = base({ workload: { batchSize: 1, concurrency: 4, warmup: 0, repetitions: 3 },
                    results: { latency: { p50: 12.75 }, resources: { temperatureC: 61.5, powerW: 210.25 } } });
  assert.deepStrictEqual(validateExperimentManifest(ok), []); // continuous + zero preserved
});
