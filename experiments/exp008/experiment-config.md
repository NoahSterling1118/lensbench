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
