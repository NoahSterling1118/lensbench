# Changelog

## 1.7.5 — 2026-12-24

Final evidence gate correction (007F; validator baseline frozen):
- Offline validation caps evidence at LIVE_CAPTURED; INTEGRITY_VERIFIED
  only via verifyEvidenceLive() recomputing executable bytes on-machine;
  fake hashes, missing/replaced executables and self-asserted
  verification fail closed
- Capture TOCTOU hardening: canonical realpath, file identity + hash
  checked before/after execution; residual privileged-attacker race
  documented, not claimed protected
- Integer semantic validation for count fields; continuous measures
  and legitimate zeros preserved
- Tests: 63/63

## 1.7.4 — 2026-12-24

Final evidence validation (007E):
- Live-process executable verification (recompute hash of actual bytes,
  replacement detection); offline inspection limits documented;
  caller-supplied hashes never trusted
- Complete numeric schema: every numeric field has range/type rule
  (25 fields); NaN/Infinity/strings/out-of-range rejected, zero kept
- Evidence state machine NOT_AVAILABLE < OPERATOR_SUPPLIED <
  PARSED_INPUT < LIVE_CAPTURED < INTEGRITY_VERIFIED;
  VERIFIED_HARDWARE_IDENTITY unavailable, no self-promotion
- Adversarial tests: executable replacement, self-asserted provenance,
  modified telemetry, numeric tampering
- RTX 5080 owner validation checklist (prepare-only)
- Tests: 61/61

## 1.7.3 — 2026-12-24

Evidence validation repair (007D):
- Executable identity: resolved absolute path AND 64-char lowercase
  SHA256 file hash required; bounded identity/tamper evidence only,
  never hardware attestation
- Exact canonical hardware matching (RTX 5080 != RTX 5080 Ti);
  substring matching removed
- Explicit timestamp policy: 5-minute clock-skew tolerance, strict
  24h maximum age, boundary-tested
- Nested manifest schema validation (hardware/model/workload/results/
  latency/throughput/quality/resources/integrity/evidence)
- Tautological test assertion replaced; adversarial regression tests
- CI actions upgraded checkout/setup-node v4 -> v5
- Tests: 58/58

## 1.7.2 — 2026-12-24

Experiment provenance & scientific validity hardening (007C):
- Live-capture evidence: resolved executable path + file hash required
  (basename never trusted), identity fields bound to raw output,
  future timestamps rejected, 24h max evidence age enforced in the
  LIVE_GPU manifest path, hardware identity mismatch rejected;
  SHA256 documented as tamper-evidence, not authenticity proof;
  VERIFIED_HARDWARE_IDENTITY never self-asserted
- Quantization pairing expanded (weights/suite/quant-config; GPU UUID/
  driver/CUDA/batch/concurrency); QUALITY_COMPARABLE vs
  HARDWARE_COMPARABLE states
- Pareto numeric validation (NaN/Infinity/strings/negatives rejected,
  legitimate zero preserved)
- Manifest schema + serialization hardening (sparse arrays, evidence
  element types, integrity format); historical manifests readable
- package.json test script runs the full suite; tests 54/54

## 1.7.1 — 2026-12-24

Scientific integrity hardening (INCREMENT_007B):
- Percentile fixed to nearest-rank rank=ceil(q*n); boundary tests
- Telemetry provenance states OPERATOR_SUPPLIED / PARSED_INPUT /
  LIVE_CAPTURED / NOT_AVAILABLE; CSV parsing never authenticates
  hardware; LIVE_GPU requires validated live-capture evidence
  (executable, args, exit code, timestamp, raw output SHA256, GPU UUID)
- Pareto: missing dimensions are INCOMPARABLE, never favorable
- Quantization pairing: missing fields => INSUFFICIENT_EVIDENCE,
  mismatches => INCOMPARABLE; quality vs hardware comparability split;
  two missing fingerprints never pair
- Manifest validation hardened (types, provenance, timestamps);
  deterministic serialization rejects unsupported values; v1.7.0
  manifests remain readable, legacy source string never grants LIVE_GPU
- Tests: 51/51

## 1.7.0 — 2026-12-24

- Benchmark measurement semantics corrected: SSE content chunks are no
  longer counted as tokens; outputTokens only from provider usage
  (null when unreported), tokenSource/tokenCoverage recorded, TTFT
  defined as first-content-event latency, inter-token renamed
  chunkIntervalMs with explicit caveat, stream_options usage requested,
  percentile convention documented
- Experiment manifest V1 (experiment.mjs): versioned schema, explicit
  nulls, deterministic serialization, SHA256 integrity, LIVE_GPU
  requires telemetry-observed hardware
- Quantization comparison (paired-dataset enforcement) and Pareto
  analysis without composite scores
- GPU telemetry interface: nvidia-smi CSV parser, missing telemetry is
  unknown never zero
- RTX 5080 owner-hardware runbook (prepare-only, NOT_TESTED) and DLI
  zero-cost learning tracker
- Tests: 45/45

## 1.6.0 — 2026-12-23

- NVIDIA ecosystem alignment (independent project; no affiliation claimed):
  research matrix, DLI zero-cost roadmap, opportunity matrix, hardware
  compatibility report in research/nvidia-ecosystem-2026-12.md
- Inference endpoint benchmark (gpu-bench.mjs, `cli bench-endpoint`):
  warm-up separation, latency/TTFT/inter-token percentiles, throughput,
  concurrency sweeps for OpenAI-compatible endpoints (NIM/Triton/vLLM);
  results without hardware metadata are labelled endpoint timings,
  not GPU benchmarks; MOCK_VERIFIED, live GPU NOT_TESTED
- Provider presets: NVIDIA NIM local container, NVIDIA API Catalog
- Tests: 38/38

## 1.5.0 — 2026-12-23

- Multimodal V2: 12 cases (scatter, stacked, flowchart, multilingual added),
  deterministic PNG raster inputs separated from evaluator ground truth,
  dev/held-out partitions, leakage checks on model-visible files
- Model-driven agent loop: async propose→validate→permit→simulate→observe
  cycle with argument-schema validation, step budgets, false-success-claim
  detection; mock policies verified, live loop NOT_TESTED
- Evidence V3: numeric-consistency and negation adversarial checks on top of
  the lexical baseline (still not semantic entailment)
- Stats V3: accuracy-at-coverage, coverage-at-risk, sample-size warnings,
  paired effect-size interpretation
- Dataset governance: near-duplicate detection, answer-leakage candidates,
  partition reporting (CLI validate)
- Research register with adoption/rejection decisions
- Tests: 36/36

## 1.4.0 — 2026-12-23

- Statistics validation: reference values, edge cases, seeded synthetic
  Wilson coverage experiment; risk-coverage/AURC and abstention metrics;
  methods documented in docs/statistics.md
- Evidence evaluation V2: validity/relevance/completeness/contradiction/
  freshness separated; corpus expanded (contradictory, outdated, conflicting
  sources); lexical baseline accurately named (not semantic entailment)
- Multimodal lab: 8 original programmatically generated SVG assets
  (bar/line/pie/table/invoice/geometry) with seeds, SHA256 manifest, exact
  ground truth, MIT; in-app dataset explorer; live vision NOT_TESTED
- Agent Reliability Lab V2: deterministic simulated state machine
  (permissions, preconditions, fault injection, trace/replay) with 4
  original scenarios incl. tool-output prompt injection
- CLI maturity: help, config schema validation, dataset validation,
  agent command, exit-code contract, execution modes
  (DEMO / MOCK_CONTRACT / LIVE_MODEL) preserved in manifests
- Manifest V2: fingerprints (dataset/prompt/tool-schema/config),
  compatibility checks before comparison (exit 3 when incompatible)
- Tests: 32/32 + CLI validate/agent smoke in CI

## 1.3.0 — 2026-12-23

- Evidence & citation evaluation: frozen original corpus, claim-level
  citation recall/precision, fabricated-citation and unsupported-claim
  detection (deterministic keyword entailment over the snapshot, documented
  as distinct from NLI/LLM judging)
- Evaluation Science V2: cluster-aware bootstrap CIs (case-level resampling,
  seeded/deterministic), case-level vs run-level accuracy, pass@k unbiased
  estimator, paired comparison with bootstrap CI, calibration (Brier/ECE)
  from self-reported confidence only
- Experiment manifest (provider/model/endpoint/params/seed/dataset
  fingerprint/evaluator version) + manifest diff for drift detection
- Developer CLI (`node cli.mjs run|tools|citations|compare`): headless
  evaluation, JSON config, Markdown/JSON/CSV reports, CI threshold gate
- Agent trajectory checker (sequence completion, forbidden/duplicate calls,
  efficiency) for simulated multi-step tasks
- Tests: 26/26 + CLI smoke in CI

## 1.2.0 — 2026-12-23

- Responses API mode (official shapes: `store:false`, typed output items,
  `response.output_text.delta` / function-call streaming events) alongside
  Chat Completions; per-request timeout setting; richer error kinds + request IDs
- Tool-calling evaluation suite: 12 isolated simulated-tool cases (selection,
  argument schema/value checks, irrelevance, injection-forbidden tool)
- Benchmark dataset v1.1.0: 120 cases, new `security` category (prompt
  injection, canary leakage, secret redaction, consistency)
- Statistics: Wilson 95% confidence intervals, repeats per case with pass^k
  reliability, seed recorded in reports, run-history regression snapshots
- Cost estimation from documented list prices only (unknown models: N/A)
- Grok preset endpoint updated to `https://api.grok.com/v1` per current
  official examples (editable; see research/grok-ecosystem-2026-12.md)
- Research records: Grok ecosystem + evaluation science (Dec 2026)
- Tests: 23/23

## 1.1.0 — 2026-12-23

- Provider presets: Grok (xAI), OpenAI, OpenRouter, Ollama (local), Custom
- A/B benchmark comparison against a second model (pass-rate/latency/TTFT deltas, per-category)
- Custom benchmark case import (JSON, validated, size-capped) with example file
- Security hardening: Content-Security-Policy + referrer policy on the app;
  local proxy request-size cap (1 MB) and upstream timeout (120 s)
- Maintenance: issue/PR templates, Dependabot for GitHub Actions
- Tests: 18 (added provider presets, custom-case validation, A/B deltas)

## 1.0.0 — 2026-12-23

Initial release.

- Playground with streaming, cancellation, latency/TTFT/token metrics, JSON export
- Grok (xAI) preset + generic OpenAI-compatible endpoints; memory-only API keys
- Optional local proxy (`server.mjs`) with environment-variable key support
- Prompt Lab: versioning, `{{variable}}` templates, version comparison
- Structured Output Validator with field-level JSON Schema errors
- 108-case original benchmark suite v1.0.0 (6 categories, programmatic + manual checks)
- Performance dashboard with honest N/A metrics
- Failure analysis and Markdown/JSON/CSV feedback-report export
- Offline DEMO mode with clearly-labelled simulated responses
- English/简体中文 UI, dark/light themes, responsive layout
- Unit + integration tests, GitHub Actions CI
