// LensBench experiment manifest V1, quantization comparison, Pareto
// analysis, and GPU telemetry parsing. Zero dependencies.
// Missing metadata is explicit null, never zero. Operator-supplied
// hardware metadata is labelled unverified; only parsed telemetry from
// a real tool output counts as observed.
import { createHash } from "node:crypto";

export const EXECUTION_MODES = ["DEMO", "MOCK_CONTRACT", "LIVE_MODEL", "LIVE_GPU"];
export const PROVENANCE = ["OPERATOR_SUPPLIED", "PARSED_INPUT", "LIVE_CAPTURED", "NOT_AVAILABLE"];

// A live-capture evidence record is the ONLY basis for LIVE_GPU.
// Parsing CSV text can never authenticate hardware by itself.
export function validateLiveCaptureEvidence(ev, opts = {}) {
  const errors = [];
  if (!ev || typeof ev !== "object") return ["live capture evidence missing"];
  if (ev.provenance !== "LIVE_CAPTURED") errors.push("provenance must be LIVE_CAPTURED");
  if (!ev.executable || !/(^|[\/])nvidia-smi(\.exe)?$/.test(ev.executable))
    errors.push("executable must be nvidia-smi");
  if (!Array.isArray(ev.args) || !ev.args.some((a) => String(a).startsWith("--query-gpu")))
    errors.push("args must include --query-gpu");
  if (ev.exitCode !== 0) errors.push("exitCode must be 0");
  if (!ev.capturedAt || Number.isNaN(Date.parse(ev.capturedAt))) errors.push("capturedAt invalid");
  else if (opts.maxAgeMs != null && Date.now() - Date.parse(ev.capturedAt) > opts.maxAgeMs)
    errors.push("evidence stale");
  if (!ev.rawOutput || typeof ev.rawOutput !== "string") errors.push("rawOutput missing");
  else if (ev.rawOutputSha256 !== sha256(ev.rawOutput)) errors.push("rawOutput hash mismatch");
  if (!ev.gpuUuid) errors.push("gpuUuid required");
  if (!ev.driverVersion) errors.push("driverVersion required");
  if (!ev.hardwareModel) errors.push("hardwareModel required");
  if (typeof ev.completeness !== "number" || ev.completeness < 0 || ev.completeness > 1)
    errors.push("completeness must be 0..1");
  return errors;
}
export const PRECISIONS = ["FP32", "FP16", "BF16", "INT8", "INT4", "GGUF", "OTHER", null];

export function deterministicStringify(value) {
  if (value === undefined || typeof value === "function" || typeof value === "symbol" ||
      typeof value === "bigint" || (typeof value === "number" && !Number.isFinite(value)))
    throw new TypeError("unsupported value in deterministic serialization: " + typeof value);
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
              source: null, liveCapture: null }, // provenance state + evidence record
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
  if (m.hardware?.source != null && !PROVENANCE.includes(m.hardware.source) &&
      m.hardware.source !== "telemetry_observed") // v1.7.0 legacy value, read-only compat
    errors.push("unknown hardware provenance: " + m.hardware.source);
  if (m.executionMode === "LIVE_GPU") {
    const evErrors = validateLiveCaptureEvidence(m.hardware?.liveCapture);
    if (evErrors.length) errors.push("LIVE_GPU requires valid live-capture evidence: " + evErrors.join("; "));
    if (m.hardware?.source === "telemetry_observed")
      errors.push("legacy telemetry_observed string is not sufficient for LIVE_GPU");
  }
  // structural type checks (null = explicitly unknown, wrong type = error)
  const typeChecks = [
    ["model.id", m.model?.id, "string"], ["provider", m.provider, "string"],
    ["inferenceEngine", m.inferenceEngine, "string"],
    ["hardware.vramGB", m.hardware?.vramGB, "number"],
    ["workload.concurrency", m.workload?.concurrency, "number"],
    ["workload.contextLength", m.workload?.contextLength, "number"]
  ];
  for (const [name, v, t] of typeChecks)
    if (v != null && typeof v !== t) errors.push(name + " must be " + t + " or null");
  if (m.timestamp != null && Number.isNaN(Date.parse(m.timestamp))) errors.push("timestamp invalid");
  if (!Array.isArray(m.evidence)) errors.push("evidence must be an array");
  if (m.integrity?.hash) {
    const { integrity, ...rest } = m;
    if (sha256(deterministicStringify(rest)) !== integrity.hash) errors.push("integrity hash mismatch");
  } else errors.push("integrity hash missing");
  return errors;
}

// Paired quantization comparison: same dataset fingerprint required.
export function compareQuantization(baseline, candidate) {
  const qualityFields = [
    ["model.id", (m) => m.model?.id], ["model.revision", (m) => m.model?.revision],
    ["datasetFingerprint", (m) => m.workload?.datasetFingerprint],
    ["promptFingerprint", (m) => m.workload?.promptFingerprint],
    ["sampling", (m) => m.workload?.sampling ? deterministicStringify(m.workload.sampling) : null],
    ["contextLength", (m) => m.workload?.contextLength ?? m.model?.contextLength]
  ];
  const hardwareFields = [
    ["provider", (m) => m.provider], ["inferenceEngine", (m) => m.inferenceEngine],
    ["runtimeVersion", (m) => m.hardware?.runtimeVersion],
    ["hardware.model", (m) => m.hardware?.model], ["executionMode", (m) => m.executionMode]
  ];
  const assess = (fields) => {
    const missing = [], mismatched = [];
    for (const [name, get] of fields) {
      const a = get(baseline), b = get(candidate);
      if (a == null || b == null) missing.push(name); // two missing values never pair
      else if (a !== b) mismatched.push(name);
    }
    return { missing, mismatched,
             state: mismatched.length ? "INCOMPARABLE"
                  : missing.length ? "INSUFFICIENT_EVIDENCE" : "COMPARABLE" };
  };
  const quality = assess(qualityFields);
  const hardware = assess(hardwareFields);
  const delta = (a, b) => (a == null || b == null) ? null : b - a;
  const ratio = (a, b) => (a == null || b == null || a === 0) ? null : b / a;
  return {
    baseline: { precision: baseline.model?.precision, quantization: baseline.model?.quantization },
    candidate: { precision: candidate.model?.precision, quantization: candidate.model?.quantization },
    qualityComparability: quality, hardwareComparability: hardware,
    paired: quality.state === "COMPARABLE",
    qualityDelta: quality.state === "COMPARABLE"
      ? delta(baseline.results?.quality?.passRate, candidate.results?.quality?.passRate) : null,
    latencyP50Ratio: hardware.state === "COMPARABLE"
      ? ratio(baseline.results?.latency?.p50, candidate.results?.latency?.p50) : null,
    throughputRatio: hardware.state === "COMPARABLE"
      ? ratio(baseline.results?.throughput?.tokensPerSec, candidate.results?.throughput?.tokensPerSec) : null,
    vramDeltaGB: hardware.state === "COMPARABLE"
      ? delta(baseline.results?.resources?.vramPeakGB, candidate.results?.resources?.vramPeakGB) : null,
    note: "null means not measured or not comparable; never substitute zero"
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
  const complete = (p) => dims.every(({ key }) => typeof p[key] === "number");
  return points.map((p) => {
    if (!complete(p)) return { ...p, paretoState: "INCOMPARABLE", paretoOptimal: false,
      note: "missing dimensions: strict dominance cannot be established" };
    const dominator = points.find((q) => q !== p && complete(q) &&
      dims.every(({ key, better }) => better(q[key], p[key]) || q[key] === p[key]) &&
      dims.some(({ key, better }) => better(q[key], p[key])));
    return { ...p, paretoState: dominator ? "DOMINATED" : "PARETO_OPTIMAL",
             paretoOptimal: !dominator };
  });
}

// nvidia-smi CSV parser (PARSED_INPUT provenance: parsing text never
// authenticates hardware; only validateLiveCaptureEvidence can): `nvidia-smi --query-gpu=name,driver_version,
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
             powerDrawW: num(f[6]), provenance: "PARSED_INPUT" };
  });
}

export function telemetryStatus(sample) {
  if (!sample) return { available: false, completeness: 0,
    note: "no GPU telemetry: utilization/memory/power are unknown, not zero" };
  const fields = ["vramUsedMiB", "gpuUtilizationPct", "temperatureC", "powerDrawW"];
  const present = fields.filter((f) => sample[f] != null).length;
  return { available: true, completeness: present / fields.length };
}

// Live-capture adapter: runs the real nvidia-smi executable and builds an
// evidence record. Platform-aware, no shell, fixed argument list.
// Returns { provenance: "NOT_AVAILABLE", reason } when no GPU/tool exists.
export async function captureNvidiaTelemetry(opts = {}) {
  const { execFile } = await import("node:child_process");
  const executable = opts.executable ||
    (process.platform === "win32" ? "nvidia-smi.exe" : "nvidia-smi");
  const args = ["--query-gpu=name,uuid,driver_version,memory.total,memory.used,utilization.gpu,temperature.gpu,power.draw",
                "--format=csv,noheader,nounits"];
  return new Promise((resolve) => {
    execFile(executable, args, { timeout: opts.timeoutMs || 10000, shell: false },
      (error, stdout) => {
        if (error && !stdout) {
          resolve({ provenance: "NOT_AVAILABLE",
                    reason: "nvidia-smi unavailable: " + (error.code || error.message) });
          return;
        }
        const raw = String(stdout);
        const f = raw.trim().split("\n")[0].split(",").map((x) => x.trim());
        const fields = [f[4], f[5], f[6], f[7]].filter((v) => v && v !== "[N/A]").length;
        resolve({
          provenance: "LIVE_CAPTURED", executable, args,
          exitCode: error ? (error.code ?? 1) : 0,
          capturedAt: new Date().toISOString(),
          rawOutput: raw, rawOutputSha256: sha256(raw),
          hardwareModel: f[0] || null, gpuUuid: f[1] || null,
          driverVersion: f[2] || null, completeness: fields / 4
        });
      });
  });
}
