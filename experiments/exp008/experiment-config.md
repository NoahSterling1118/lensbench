# EXPERIMENT_008 Phase C/D — Baseline Experiment Design (PREPARED)

Status: PREPARED / OWNER_EXECUTION_REQUIRED. Nothing executed.
Baseline commit note: order stated BASELINE_COMMIT with a concatenated
suffix; actual v1.7.5 commit is 6404fd6f6912a09c1651a69821804c9900b68a6b.

## Workload (bounded)
- Runtime: existing Ollama (else llama.cpp); model: already-installed only
- Concurrency 1, warm-up 1, measured repetitions 3, timeout 120 s/request
- Prompt: fixed moderate prompt (fingerprint recorded, ~200 tokens)
- Output cap: 256 tokens; temperature 0, seed fixed, context 4096
- No parallel experiments; existing services untouched

## Recorded identity
Model name/revision, model file SHA256 (Get-FileHash, read-only),
runtime + version, GPU name/UUID/driver (LIVE_CAPTURED evidence),
precision/quantization, context, prompt fingerprint, sampling,
warm-up/repetitions/concurrency, execution mode LIVE_MODEL/LIVE_GPU,
measurement source per metric.

## Metrics & definitions
- Load time / cold-start: first request after model not loaded
- Warm-up latency: reported separately, excluded from percentiles
- First-content-event latency: dispatch -> first valid content chunk
  (NOT true token TTFT unless runtime reports token timing; Ollama
  reports prompt_eval/eval durations — record both, label precisely)
- Tokens: provider-reported only (Ollama eval_count); never SSE chunks
- Generation tok/s: eval_count / eval_duration (provider-reported)
- Latency p50/p95/p99: nearest-rank over repetitions (n=3 caveat stated)
- GPU util/VRAM/temp/power: nvidia-smi samples before/during/after
- Errors/OOM: recorded as results, never hidden; missing = null

## Provider semantics (audited 2026-12-24, REVISION 2)
Measurement semantics are NOT equivalent across runtimes; every metric
records its provider and definition, and cross-runtime comparisons
state the semantic difference instead of silently merging numbers.
- Fixed seed: Ollama supports `options.seed`; llama.cpp supports
  `--seed` / API `seed`. A fixed seed plus temperature 0 reduces but
  does not guarantee bit-identical GPU output (kernel/batch
  nondeterminism), so reproducibility is reported, never assumed.
  vLLM sampling supports seed but is deferred (no native Windows);
  TensorRT-LLM / NIM seed support is NOT_VERIFIED and both are
  deferred — no seed claim is made for them.
- Token counts: Ollama reports `eval_count` / `prompt_eval_count`
  (provider-reported; prompt caching can change `prompt_eval_count`
  semantics between cold and warm runs — record cache state).
  llama.cpp server reports its own timing/token fields
  (`predicted_n` / `prompt_n` family) with different accounting.
  Neither is interchangeable with the other, and SSE chunk counts are
  never used as token counts. Providers without reliable
  provider-reported counts record null, never an estimate.
- Context 4096 must be set explicitly per runtime (Ollama
  `options.num_ctx=4096`; llama.cpp `-c 4096`); runtime defaults are
  never assumed to equal 4096.
- Timeout 120 s is a client-side per-request bound; a timeout is a
  recorded result, not a retry trigger (AUTO_RETRY=0).
- Warm-up 1 may include model load; it is reported separately and
  excluded from percentiles. n=3 percentiles are nearest-rank with
  the small-sample caveat stated wherever p50/p95/p99 appear.

## Owner execution (Phase D gate)
1. Run phase-a-inventory.ps1 (read-only) -> return report.
2. Confirm model choice from existing inventory.
3. Separate explicit gate before any baseline run.
Muse does not start anything on the workstation.

## Phase E (after valid baseline)
Paired quantization with existing variants only (Q8/Q6/Q5/Q4/F16 as
available); identical family/revision/dataset/prompt/sampling/context;
quality vs hardware comparability separated; no composite score;
insufficient pairs = INSUFFICIENT_EVIDENCE.

## Evidence bundle (Phase F)
Frozen v1.7.5 manifest schema; telemetry, raw outputs, fingerprints,
runtime config, conditions, error logs, definitions, SHA256SUMS,
limitations. INTEGRITY_VERIFIED != attestation;
VERIFIED_HARDWARE_IDENTITY unavailable.
