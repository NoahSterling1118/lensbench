# EXPERIMENT_008 Phase A2 — Compatibility Analysis (PREPARED)

Status: analysis prepared 2026-12-24. Phase A completed by Owner
(RTX 5080, 16,303 MiB VRAM, driver 621.40, 63.8 GB RAM, H: free
1,640.9 GB, CUDA Toolkit executable discovered, PowerShell 5.1 x64).
Asset reconciliation itself is OWNER_EXECUTION_REQUIRED via
phase-a2-reconcile.ps1 (read-only). Nothing below promotes file
presence to runtime or inference success.

## Model identity (public sources, to confirm against GGUF header)
- Muse Glimmer 1.5 30B: Meta, Apache-2.0, released 2026-12-10;
  architecture `muse-glimmer`, ~29.6B params incl. ~1.8B ViT
  perception encoder; 52 layers, hidden 6656, GQA 32Q/2KV x128,
  hybrid sliding-window (2048, 39 layers) + global (13 layers).
- Owner file `Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf` is an Unsloth
  Dynamic Q4_K_XL quant (filename evidence only until header parse).
- `mmproj-Muse-Glimmer-1.5-30B-BF16.gguf`: BF16 vision projector;
  full-precision projectors for this family are ~3.6 GB class.
  Compatibility with the UD text quant is NOT_VERIFIED until the
  header `clip.*` metadata and a later load test confirm pairing.

## Runtime compatibility (verified vs assumed)
- llama.cpp gained `muse-glimmer` support at b10353 or newer
  (third-party GGUF release notes; older builds refuse the arch).
  Muse Glimmer 1.5 support is fresher (llama.cpp PRs #35153 vision,
  #35154 hybrid SWA KV cache, Dec 2026) — the exact minimum build
  for 1.5 is NOT_VERIFIED. Existing build version is therefore the
  decisive unknown the A2 scan must return.
- Blackwell sm_120 native kernels require CUDA 12.8+ builds;
  CUDA 13.x builds have full sm_120 support. Driver 621.40 is new
  enough for CUDA 13.x runtimes. The scan identifies the existing
  backend from DLL names (ggml-cuda, cudart64_12 vs cudart64_13).
- Ollama: muse-glimmer support NOT_VERIFIED; do not assume.
- LocModel: version/engine unknown until scan; treat as a wrapper
  whose bundled llama.cpp engine version decides compatibility.

## VRAM feasibility estimate (estimate, not measurement)
- UD-Q4_K_XL text weights: ~17-20 GiB class for ~28B text params.
  This exceeds 16,303 MiB total VRAM and the ~14.5 GiB practically
  usable after desktop/WDDM reserve. Full GPU residency:
  NOT_FEASIBLE. Partial layer offload (majority GPU, remainder in
  63.8 GB system RAM) is the expected operating point.
- mmproj BF16 adds ~3.6 GB class if vision is loaded; the text
  baseline excludes it.
- KV cache is small by design (2 KV heads, 39 windowed layers):
  ~136 MB at context 4096 in F16 (13 global layers scale with
  context; 39 local layers capped at the 2048 window). Context
  4096 is not the VRAM constraint; weights are.

## Recommendation (conditional on scan results)
1. If an existing llama.cpp build >= b10353 with a CUDA backend
   (12.8+/13.x) exists under H:\Llama, H:\AI_TOOLS or a LocModel
   engine directory: that build is the recommended existing
   runtime. No download, install, or upgrade.
2. If all existing builds predate muse-glimmer support or lack a
   CUDA backend: STOP and report; acquiring a newer runtime is a
   separate Owner gate (reuse policy forbids downloads here).
3. Baseline design unchanged: concurrency 1, warm-up 1,
   repetitions 3, context 4096, temperature 0, fixed seed,
   partial offload recorded as an explicit condition.

## Classifications at this stage
FILE_PRESENT / HASH_VERIFIED / RUNTIME_PRESENT: pending Owner A2
report. RUNTIME_EXECUTION_VERIFIED / MODEL_LOADABLE /
LIVE_MODEL_VERIFIED / LIVE_GPU_VERIFIED: NOT_TESTED.
