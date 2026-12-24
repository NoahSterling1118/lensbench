# EXPERIMENT_008 Phase A/B/C — Acceptance, Admission Gate, Provisional Plan

## Phase A acceptance (frozen)
PHASE_A=PASS_OWNER_EXECUTED. REV4 script SHA256
60db42d3ffadd1368942a3a9946e10f343b9de56dcfe5f4f92ebef3f2814d35c,
commit 3a5e1637488bd4c8f596ba4fc5bb2f443bee6002, baseline v1.7.5
6404fd6f6912a09c1651a69821804c9900b68a6b. Owner-reported evidence
2026-12-24T17:51:38Z: RTX 5080 16303 MiB, driver 621.40, GPU used
15788 MiB / free 515 MiB (96.84% occupied), 46.16 C, 37.40 W, 6%
util, RAM 63.8/29.1 GB free, H: free 1640.8 GB, CUDA Toolkit v13.2
+ nvcc detected, Python 3.10.19, Node 24.15.0, WSL present;
Ollama/llama-cli/llama-server/Docker not resolved via PATH.
Evidence classification: OWNER_REPORTED console evidence, not
independent cryptographic attestation. Report file hash pending
(verified by phase-a2-assets.ps1 without repeating inventory).
Internet-origin marker removed by Owner after hash verification;
RemoteSigned preserved. REV4 frozen; no REV5.

## GPU memory admission gate (mandatory before Phase D)
Current free VRAM 515 MiB admits nothing. No process termination,
model unloading, GPU reset, or workload interruption is authorised
to create headroom. Phase D may be proposed only when, measured
immediately before the run by the same nvidia-smi query:
  free_VRAM >= GPU_resident_weights + KV_cache(4096) +
               runtime_overhead + 1024 MiB safety margin
and GPU utilisation is quiescent (<10% sustained) without any
action by Muse or the experiment to force that state. If the gate
is not met, Phase D stays BLOCKED and the observation is recorded.

## Compatibility research (official sources)
- RTX 5080 = Blackwell, compute capability 12.0 (sm_120).
  https://developer.nvidia.com/cuda/gpus
- CUDA 12.8 added compiler support for SM_120; CUDA 13.2 supports
  Blackwell CC 12.0 on Windows/WSL. Cubin-only binaries built for
  older CC need rebuild or PTX JIT; PTX-including binaries are
  forward compatible.
  https://docs.nvidia.com/cuda/archive/13.2.0/cuda-toolkit-release-notes/index.html
- nvcc presence proves toolkit installation only, NOT functional
  compilation (NOT_TESTED) and not runtime backend compatibility.
- llama.cpp: Windows-native CUDA backend exists; native sm_120
  requires a CUDA 12.8+/13.x build. Existing build identity is
  unknown until A2 scan (PATH absence != runtime absence).
- Ollama: Windows-native, RTX 5080 listed in official GPU support;
  not resolved via PATH in Phase A; standalone presence unknown.
- WSL2: executable detected; distro/GPU passthrough NOT_TESTED.
- TensorRT-LLM / NIM: deferred (WSL2/container routes, consumer
  Blackwell LLM support not assumed) per runtime-decision-matrix.md.
Documented support != experimentally verified compatibility:
RUNTIME_EXECUTION_VERIFIED / LIVE_GPU_VERIFIED remain NOT_TESTED.

## Provisional runtime/model selection matrix
Preference order, all conditional on A2 scan + admission gate:
1. Existing llama.cpp Windows CUDA build (12.8+/13.x backend) in
   H:\LENSBENCH + existing independently sourced 1B-8B GGUF
   (Q4_K_M/Q5_K_M class, ~0.7-5.5 GB weights): fits admission
   gate with large headroom once GPU is quiescent; KV at 4096 is
   tens-to-hundreds of MB for this class.
2. Existing Ollama standalone + existing small model, same size
   class, if present and provenance/licence are clear.
3. Larger existing models (incl. 30B Q4 class, ~17-20 GiB) are
   NOT baseline candidates: weights alone exceed usable VRAM;
   partial CPU offload is a later, separately gated experiment.
No model download is authorised to fill a gap; absence of a
suitable existing asset is a recorded blocker, not a purchase or
download trigger. Provenance/licence UNKNOWN assets are not
selected until clarified.

## Frozen experiment configuration (unchanged)
Concurrency 1, warm-up 1, repetitions 3, timeout 120 s/request,
fixed prompt corpus, temperature 0 and fixed seed where supported,
context 4096 where feasible, provider-reported token counts only,
first-content-event latency distinguished from true TTFT, missing
metrics = null, no fabricated measurements. Phase D BLOCKED until
A2 report + admission gate + explicit Owner gate.
