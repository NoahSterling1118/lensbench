// LensBench experiment manifest V1, quantization comparison, Pareto
// analysis, and GPU telemetry parsing. Zero dependencies.
// Missing metadata is explicit null, never zero. Operator-supplied
// hardware metadata is labelled unverified; only parsed telemetry from
// a real tool output counts as observed.
import { createHash } from "node:crypto";

export const EXECUTION_MODES = ["DEMO", "MOCK_CONTRACT", "LIVE_MODEL", "LIVE_GPU"];
export const PRECISIONS = ["FP32", "FP16", "BF16", "INT8", "INT4", "GGUF", "OTHER", null];

export function deterministicStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(deterministicStringify).join(",") + "]";
  const keys = Object.keys(value).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + deterministicStringify(value[k])).join(",") + "}";
}

export function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

const MANIFEST_DEFAULTS = {
  manifestVersion: "1.0.0",
  experimentId: null, timestamp: null,
  model: { id: null, revision: null, precision: null, quantization: null, contextLength: null },
  provider: null, endpointType: null, inferenceEngine: null,
  hardware: { vendor: null, model: null, architecture: null, vramGB: null,
              driverVersion: null, cudaVersion: null, runtimeVersion: null,
              source: null }, // "operator_supplied" | "telemetry_observed"
  workload: { inputTokens: null, outputTokens: null, batchSize: null,
              concurrency: null, warmup: null, repetitions: null,
              sampling: null, datasetFingerprint: null },
  results: { latency: null, throughput: null, quality: null, errors: null, resources: null },
  executionMode: null, evidence: []
};

export function buildExperimentManifest(partial = {}) {
  const merge = (base, over) => {
    const out = { ...base };
    for (const [k, v] of Object.entries(over || {})) {
      out[k] = (v && typeof v === "object" && !Array.isArray(v) && base[k] && typeof base[k] === "object")
        ? merge(base[k], v) : v;
    }
    return out;
  };
  const manifest = merge(MANIFEST_DEFAULTS, partial);
  manifest.integrity = { algorithm: "sha256", hash: sha256(deterministicStringify(manifest)) };
  return manifest;
}

export function validateExperimentManifest(m) {
  const errors = [];
  if (!m || typeof m !== "object") return ["manifest must be an object"];
  if (m.manifestVersion !== "1.0.0") errors.push("unsupported manifestVersion: " + m.manifestVersion);
  if (!m.experimentId) errors.push("experimentId required");
  if (!EXECUTION_MODES.includes(m.executionMode)) errors.push("executionMode must be one of " + EXECUTION_MODES.join("/"));
  if (!PRECISIONS.includes(m.model?.precision ?? null)) errors.push("unknown precision: " + m.model?.precision);
  if (m.executionMode === "LIVE_GPU" && m.hardware?.source !== "telemetry_observed")
    errors.push("LIVE_GPU requires telemetry_observed hardware, not operator-supplied metadata");
  if (m.integrity?.hash) {
    const { integrity, ...rest } = m;
    if (sha256(deterministicStringify(rest)) !== integrity.hash) errors.push("integrity hash mismatch");
  } else errors.push("integrity hash missing");
  return errors;
}

// Paired quantization comparison: same dataset fingerprint required.
export function compareQuantization(baseline, candidate) {
  const warnings = [];
  if (baseline.workload?.datasetFingerprint !== candidate.workload?.datasetFingerprint)
    warnings.push("dataset fingerprints differ: quality comparison is not paired");
  if (baseline.model?.id !== candidate.model?.id)
    warnings.push("model ids differ: not a pure quantization comparison");
  if (baseline.executionMode !== candidate.executionMode)
    warnings.push("execution modes differ: " + baseline.executionMode + " vs " + candidate.executionMode);
  const delta = (a, b) => (a == null || b == null) ? null : b - a;
  const ratio = (a, b) => (a == null || b == null || a === 0) ? null : b / a;
  return {
    baseline: { precision: baseline.model?.precision, quantization: baseline.model?.quantization },
    candidate: { precision: candidate.model?.precision, quantization: candidate.model?.quantization },
    qualityDelta: delta(baseline.results?.quality?.passRate, candidate.results?.quality?.passRate),
    latencyP50Ratio: ratio(baseline.results?.latency?.p50, candidate.results?.latency?.p50),
    throughputRatio: ratio(baseline.results?.throughput?.tokensPerSec, candidate.results?.throughput?.tokensPerSec),
    vramDeltaGB: delta(baseline.results?.resources?.vramPeakGB, candidate.results?.resources?.vramPeakGB),
    warnings,
    paired: warnings.length === 0,
    note: "null means not measured; never substitute zero for missing telemetry"
  };
}

// Pareto frontier over quality (max), latency (min), throughput (max),
// memory (min). No composite score.
export function paretoFrontier(points) {
  const dims = [
    { key: "quality", better: (a, b) => a > b },
    { key: "latencyP50", better: (a, b) => a < b },
    { key: "throughput", better: (a, b) => a > b },
    { key: "memoryGB", better: (a, b) => a < b }
  ];
  return points.map((p) => {
    const dominated = points.some((q) => q !== p && dims.every(({ key, better }) =>
      q[key] == null || p[key] == null || better(q[key], p[key]) || q[key] === p[key]) &&
      dims.some(({ key, better }) => q[key] != null && p[key] != null && better(q[key], p[key])));
    return { ...p, paretoOptimal: !dominated };
  });
}

// nvidia-smi CSV parser: `nvidia-smi --query-gpu=name,driver_version,
// memory.total,memory.used,utilization.gpu,temperature.gpu,power.draw
// --format=csv,noheader,nounits`. Missing tool => null telemetry.
export function parseNvidiaSmiCsv(text) {
  if (!text || !text.trim()) return null;
  return text.trim().split("\n").map((line) => {
    const f = line.split(",").map((x) => x.trim());
    const num = (v) => (v == null || v === "[N/A]" || v === "") ? null : Number(v);
    return { name: f[0] || null, driverVersion: f[1] || null,
             vramTotalMiB: num(f[2]), vramUsedMiB: num(f[3]),
             gpuUtilizationPct: num(f[4]), temperatureC: num(f[5]),
             powerDrawW: num(f[6]), source: "telemetry_observed" };
  });
}

export function telemetryStatus(sample) {
  if (!sample) return { available: false, completeness: 0,
    note: "no GPU telemetry: utilization/memory/power are unknown, not zero" };
  const fields = ["vramUsedMiB", "gpuUtilizationPct", "temperatureC", "powerDrawW"];
  const present = fields.filter((f) => sample[f] != null).length;
  return { available: true, completeness: present / fields.length };
}
