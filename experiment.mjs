// LensBench experiment manifest V1, quantization comparison, Pareto
// analysis, and GPU telemetry parsing. Zero dependencies.
// Missing metadata is explicit null, never zero. Operator-supplied
// hardware metadata is labelled unverified; only parsed telemetry from
// a real tool output counts as observed.
import { createHash } from "node:crypto";

export const EXECUTION_MODES = ["DEMO", "MOCK_CONTRACT", "LIVE_MODEL", "LIVE_GPU"];
export const PROVENANCE = ["OPERATOR_SUPPLIED", "PARSED_INPUT", "LIVE_CAPTURED", "NOT_AVAILABLE"];
// VERIFIED_HARDWARE_IDENTITY is deliberately NOT a provenance a capture can
// self-assert: SHA256 integrity is tamper-evidence, not cryptographic proof
// of hardware authenticity. No current mechanism issues that status.
export const MAX_EVIDENCE_AGE_MS = 24 * 60 * 60 * 1000; // documented: 24h
// Clock-skew policy: timestamps up to 5 minutes in the future are tolerated
// (NTP drift between capture and validation machines); beyond that the
// evidence is rejected as future-dated. Age limit is strict: age > 24h fails,
// age == 24h passes.
export const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

// A live-capture evidence record is the ONLY basis for LIVE_GPU.
// Parsing CSV text can never authenticate hardware by itself.

export const PRECISIONS = ["FP32", "FP16", "BF16", "INT8", "INT4", "GGUF", "OTHER", null];

export function deterministicStringify(value) {
  if (value === undefined || typeof value === "function" || typeof value === "symbol" ||
      typeof value === "bigint" || (typeof value === "number" && !Number.isFinite(value)))
    throw new TypeError("unsupported value in deterministic serialization: " + typeof value);
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    const parts = [];
    for (let i = 0; i < value.length; i++) {
      if (!(i in value) || value[i] === undefined)
        throw new TypeError("sparse/undefined array element at index " + i);
      parts.push(deterministicStringify(value[i]));
    }
    return "[" + parts.join(",") + "]";
  }
  const keys = Object.keys(value).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + deterministicStringify(value[k])).join(",") + "}";
}

export function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

// Canonical hardware identity: normalize vendor prefixes/formatting only.
// "NVIDIA GeForce RTX 5080" == "RTX 5080"; "RTX 5080 Ti" != "RTX 5080".
export function canonicalHardwareModel(name) {
  if (!name || typeof name !== "string") return null;
  let n = name.toLowerCase().replace(/\s+/g, " ").trim()
    .replace(/^nvidia\s+/, "").replace(/^geforce\s+/, "")
    .replace(/\s+(gpu|graphics card)$/, "");
  return n || null;
}

export function validateLiveCaptureEvidence(ev, opts = {}) {
  const errors = [];
  if (!ev || typeof ev !== "object") return ["live capture evidence missing"];
  if (ev.provenance !== "LIVE_CAPTURED") errors.push("provenance must be LIVE_CAPTURED");
  // Executable identity: basename alone is never trusted. Require a
  // resolved absolute path and, where recorded, a file hash.
  if (!ev.resolvedExecutablePath || !/^([a-zA-Z]:[\\/]|\/)/.test(ev.resolvedExecutablePath))
    errors.push("resolvedExecutablePath (absolute) required; basename is not identity");
  else if (!/(^|[\\/])nvidia-smi(\.exe)?$/i.test(ev.resolvedExecutablePath))
    errors.push("resolved executable must be nvidia-smi");
  if (!ev.executableSha256) errors.push("executableSha256 required");
  else if (!/^[0-9a-f]{64}$/.test(ev.executableSha256))
    errors.push("executableSha256 must be 64-char lowercase hex");
  if (!Array.isArray(ev.args) || !ev.args.some((a) => String(a).startsWith("--query-gpu")))
    errors.push("args must include --query-gpu");
  if (ev.exitCode !== 0) errors.push("exitCode must be 0");
  const maxAge = opts.maxAgeMs ?? MAX_EVIDENCE_AGE_MS;
  if (!ev.capturedAt || Number.isNaN(Date.parse(ev.capturedAt))) errors.push("capturedAt invalid");
  else {
    const age = Date.now() - Date.parse(ev.capturedAt);
    if (age < -MAX_CLOCK_SKEW_MS) errors.push("capturedAt beyond clock-skew tolerance (future)");
    if (age > maxAge) errors.push("evidence stale (max age " + maxAge + "ms)");
  }
  if (!ev.rawOutput || typeof ev.rawOutput !== "string") errors.push("rawOutput missing");
  else {
    if (ev.rawOutputSha256 !== sha256(ev.rawOutput)) errors.push("rawOutput hash mismatch");
    // Bind parsed identity fields to the raw output they claim to come from.
    for (const [field, value] of [["gpuUuid", ev.gpuUuid], ["driverVersion", ev.driverVersion],
                                  ["hardwareModel", ev.hardwareModel]]) {
      if (!value) errors.push(field + " required");
      else if (!ev.rawOutput.includes(value)) errors.push(field + " not present in rawOutput (unbound)");
    }
  }
  if (typeof ev.completeness !== "number" || ev.completeness < 0 || ev.completeness > 1)
    errors.push("completeness must be 0..1");
  return errors;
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
    const evErrors = validateLiveCaptureEvidence(m.hardware?.liveCapture); // max-age enforced here
    if (m.hardware?.liveCapture?.hardwareModel && m.hardware?.model &&
        canonicalHardwareModel(m.hardware.liveCapture.hardwareModel) !==
        canonicalHardwareModel(m.hardware.model))
      errors.push("hardware identity mismatch between manifest and capture record");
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
  else if (!m.evidence.every((e) => typeof e === "string")) errors.push("evidence elements must be strings");
  for (const k of ["manifestVersion","experimentId","model","workload","results","executionMode","evidence"])
    if (!(k in m)) errors.push("required field missing: " + k);
  for (const k of ["model","workload","results"])
    if (m[k] != null && (typeof m[k] !== "object" || Array.isArray(m[k])))
      errors.push(k + " must be an object");
  if (m.integrity != null && m.integrity.algorithm !== "sha256")
    errors.push("integrity.algorithm must be sha256");
  if (m.integrity?.hash != null && !/^[0-9a-f]{64}$/.test(m.integrity.hash))
    errors.push("integrity.hash malformed");
  // Nested structural validation: objects must be objects, numbers finite.
  const nestedObjects = [["hardware", m.hardware], ["results.latency", m.results?.latency],
    ["results.throughput", m.results?.throughput], ["results.quality", m.results?.quality],
    ["results.resources", m.results?.resources], ["results.errors", m.results?.errors],
    ["integrity", m.integrity], ["workload.sampling", m.workload?.sampling]];
  for (const [name, v] of nestedObjects)
    if (v != null && (typeof v !== "object" || Array.isArray(v)))
      errors.push(name + " must be an object or null");
  // Every numeric field has an explicit rule: [path, value, min, max]
  const numericFields = [
    ["hardware.vramGB", m.hardware?.vramGB, 0, 10000],
    ["model.contextLength", m.model?.contextLength, 1, 10000000],
    ["workload.inputTokens", m.workload?.inputTokens, 0, 1e9],
    ["workload.outputTokens", m.workload?.outputTokens, 0, 1e9],
    ["workload.batchSize", m.workload?.batchSize, 1, 100000],
    ["workload.concurrency", m.workload?.concurrency, 1, 100000],
    ["workload.warmup", m.workload?.warmup, 0, 100000],
    ["workload.repetitions", m.workload?.repetitions, 1, 1000000],
    ["workload.contextLength", m.workload?.contextLength, 1, 10000000],
    ["results.latency.p50", m.results?.latency?.p50, 0, 1e9],
    ["results.latency.p95", m.results?.latency?.p95, 0, 1e9],
    ["results.latency.p99", m.results?.latency?.p99, 0, 1e9],
    ["results.latency.mean", m.results?.latency?.mean, 0, 1e9],
    ["results.throughput.tokensPerSec", m.results?.throughput?.tokensPerSec, 0, 1e9],
    ["results.throughput.requestsPerSec", m.results?.throughput?.requestsPerSec, 0, 1e9],
    ["results.quality.passRate", m.results?.quality?.passRate, 0, 1],
    ["results.quality.score", m.results?.quality?.score, 0, 1],
    ["results.resources.vramPeakGB", m.results?.resources?.vramPeakGB, 0, 10000],
    ["results.resources.ramPeakGB", m.results?.resources?.ramPeakGB, 0, 100000],
    ["results.resources.gpuUtilizationPct", m.results?.resources?.gpuUtilizationPct, 0, 100],
    ["results.resources.cpuUtilizationPct", m.results?.resources?.cpuUtilizationPct, 0, 100],
    ["results.resources.temperatureC", m.results?.resources?.temperatureC, -50, 200],
    ["results.resources.powerW", m.results?.resources?.powerW, 0, 10000],
    ["results.errors.count", m.results?.errors?.count, 0, 1e9],
    ["results.errors.rate", m.results?.errors?.rate, 0, 1]
  ];
  const integerFields = new Set(["workload.batchSize", "workload.concurrency",
    "workload.warmup", "workload.repetitions", "workload.inputTokens",
    "workload.outputTokens", "workload.contextLength", "model.contextLength",
    "results.errors.count"]);
  for (const [name, v, min, max] of numericFields) {
    if (v == null) continue; // missing measurement stays null
    if (typeof v !== "number" || !Number.isFinite(v))
      errors.push(name + " must be a finite number or null");
    else if (v < min || v > max)
      errors.push(name + " out of range [" + min + "," + max + "]: " + v);
    else if (integerFields.has(name) && !Number.isInteger(v))
      errors.push(name + " must be an integer: " + v);
  }
  if (m.integrity?.hash) {
    const { integrity, ...rest } = m;
    try {
      if (sha256(deterministicStringify(rest)) !== integrity.hash) errors.push("integrity hash mismatch");
    } catch { errors.push("manifest contains unsupported values; integrity unverifiable"); }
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
    ["contextLength", (m) => m.workload?.contextLength ?? m.model?.contextLength],
    ["weightFingerprint", (m) => m.model?.weightFingerprint],
    ["evalSuiteVersion", (m) => m.workload?.evalSuiteVersion],
    ["quantizationConfig", (m) => m.model?.quantizationConfig
      ? deterministicStringify(m.model.quantizationConfig) : null]
  ];
  const hardwareFields = [
    ["provider", (m) => m.provider], ["inferenceEngine", (m) => m.inferenceEngine],
    ["runtimeVersion", (m) => m.hardware?.runtimeVersion],
    ["hardware.model", (m) => m.hardware?.model], ["executionMode", (m) => m.executionMode],
    ["gpuUuid", (m) => m.hardware?.liveCapture?.gpuUuid],
    ["driverVersion", (m) => m.hardware?.driverVersion],
    ["cudaVersion", (m) => m.hardware?.cudaVersion],
    ["batchSize", (m) => m.workload?.batchSize],
    ["concurrency", (m) => m.workload?.concurrency]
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
    qualityComparability: { ...quality, state: quality.state === "COMPARABLE" ? "QUALITY_COMPARABLE" : quality.state },
    hardwareComparability: { ...hardware, state: hardware.state === "COMPARABLE" ? "HARDWARE_COMPARABLE" : hardware.state },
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
  const validValue = (key, v) => typeof v === "number" && Number.isFinite(v) &&
    (key === "quality" ? (v >= 0 && v <= 1) : v >= 0); // zero legitimate; negatives impossible
  const complete = (p) => dims.every(({ key }) => validValue(key, p[key]));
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
  const fs = await import("node:fs");
  const path = await import("node:path");
  const name = opts.executable ||
    (process.platform === "win32" ? "nvidia-smi.exe" : "nvidia-smi");
  // Resolve identity: absolute path as given, else search PATH; hash file.
  let resolved = null;
  const candidates = path.isAbsolute(name) ? [name]
    : (process.env.PATH || "").split(path.delimiter).map((d) => path.join(d, name));
  for (const c of candidates) { try { fs.accessSync(c, fs.constants.X_OK); resolved = c; break; } catch {} }
  if (!resolved) return { provenance: "NOT_AVAILABLE",
    reason: "nvidia-smi executable not found on PATH (identity unverifiable)" };
  let executableSha256 = null, fileIdentityBefore = null;
  try {
    resolved = fs.realpathSync(resolved); // canonical path, symlink-resolved
    const st = fs.statSync(resolved);
    fileIdentityBefore = st.dev + ":" + st.ino;
    executableSha256 = sha256(fs.readFileSync(resolved));
  } catch {}
  const executable = resolved;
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
        // TOCTOU check: identity + hash after execution must match before.
        // Residual limitation: a privileged attacker can still race the
        // window between check and exec; no protection is claimed there.
        let toctouOk = false;
        try {
          const st = fs.statSync(resolved);
          toctouOk = (st.dev + ":" + st.ino) === fileIdentityBefore &&
                     sha256(fs.readFileSync(resolved)) === executableSha256;
        } catch {}
        if (!toctouOk) {
          resolve({ provenance: "NOT_AVAILABLE",
                    reason: "executable identity changed during capture (TOCTOU); evidence discarded" });
          return;
        }
        resolve({
          provenance: "LIVE_CAPTURED", executable, resolvedExecutablePath: resolved,
          executableSha256, args,
          exitCode: error ? (error.code ?? 1) : 0,
          capturedAt: new Date().toISOString(),
          rawOutput: raw, rawOutputSha256: sha256(raw),
          hardwareModel: f[0] || null, gpuUuid: f[1] || null,
          driverVersion: f[2] || null, completeness: fields / 4
        });
      });
  });
}

// ---------- Evidence state machine ----------
// Trust order; a state may only be reached through its named mechanism.
// VERIFIED_HARDWARE_IDENTITY has no issuing mechanism in LensBench and
// therefore remains unavailable; nothing may self-promote into it.
export const EVIDENCE_STATES = ["NOT_AVAILABLE", "OPERATOR_SUPPLIED", "PARSED_INPUT",
  "LIVE_CAPTURED", "INTEGRITY_VERIFIED", "VERIFIED_HARDWARE_IDENTITY"];
export function evidenceState(evidence, manifestErrors) {
  if (!evidence) return "NOT_AVAILABLE";
  if (evidence.provenance === "OPERATOR_SUPPLIED") return "OPERATOR_SUPPLIED";
  if (evidence.provenance === "PARSED_INPUT") return "PARSED_INPUT";
  if (evidence.provenance === "LIVE_CAPTURED") {
    // Offline structural validation can never award INTEGRITY_VERIFIED:
    // a well-formed 64-char hash string proves nothing about actual bytes.
    // INTEGRITY_VERIFIED requires verifyEvidenceLive() on the capture
    // machine. Exported manifests retain this limitation explicitly.
    return "LIVE_CAPTURED";
  }
  return "NOT_AVAILABLE"; // unknown/self-asserted provenance earns nothing
}

// Live-process executable verification: recompute the hash of the actual
// bytes at the recorded path NOW. Detects replacement since capture when
// run on the capture machine. Offline manifest inspection cannot do this:
// after export, only internal consistency is provable, never that the
// recorded hash ever matched a real NVIDIA binary.
export async function verifyExecutableOnMachine(evidence) {
  const fs = await import("node:fs");
  if (!evidence?.resolvedExecutablePath || !evidence?.executableSha256)
    return { verified: false, mode: "live_process", reason: "identity fields missing" };
  let bytes;
  try { bytes = fs.readFileSync(evidence.resolvedExecutablePath); }
  catch (e) { return { verified: false, mode: "live_process",
                       reason: "executable unreadable: " + e.code }; }
  const actual = sha256(bytes);
  return { verified: actual === evidence.executableSha256, mode: "live_process",
           recordedSha256: evidence.executableSha256, actualSha256: actual,
           note: "hash equality proves byte identity with capture time, not NVIDIA authenticity" };
}
export function offlineEvidenceNote() {
  return "Offline inspection proves internal consistency only (hashes, bindings, " +
         "freshness). It cannot prove the executable was genuine NVIDIA software, " +
         "that capture ran on the claimed GPU, or that raw output was not fabricated " +
         "before hashing. SHA256 is tamper-evidence, never hardware attestation.";
}

// Live verification path: the ONLY route to INTEGRITY_VERIFIED.
// Recomputes executable bytes on this machine and revalidates structure.
// Fails closed on missing/unreadable/replaced executable or any error.
// Caller-supplied verification results are never accepted as input.
export async function verifyEvidenceLive(evidence) {
  if (!evidence || evidence.provenance !== "LIVE_CAPTURED")
    return { state: evidenceState(evidence), verified: false,
             reason: "not a live-captured record" };
  const structural = validateLiveCaptureEvidence(evidence);
  if (structural.length)
    return { state: "LIVE_CAPTURED", verified: false, reason: structural.join("; ") };
  const exe = await verifyExecutableOnMachine(evidence);
  if (!exe.verified)
    return { state: "LIVE_CAPTURED", verified: false,
             reason: exe.reason || "executable bytes do not match recorded hash" };
  return { state: "INTEGRITY_VERIFIED", verified: true,
           note: "executable bytes verified on this machine at verification time; " +
                 "historical capture evidence is not upgraded retroactively and " +
                 "this is not hardware attestation" };
}
