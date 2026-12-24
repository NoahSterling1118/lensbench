# EXPERIMENT_008 Phase B — Runtime Compatibility (RTX 5080 16GB, Windows)

Research date: 2026-12-24. Verified facts vs assumptions separated.
No installation or activation performed.

## Decision matrix

| Runtime | RTX 5080 (sm_120) | Windows native | GGUF quants | Flash attn | Cont. batching | Spec. decoding | KV quant | Verdict |
|---|---|---|---|---|---|---|---|---|
| Ollama | Verified: official docs list RTX 5080, CC 12.0, driver 550+ | Yes | Yes (Q4/Q5/Q6/Q8/F16) | Yes (llama.cpp backend) | Limited (parallel slots) | Limited | Yes (q8_0/q4_0 KV) | **Selected** |
| llama.cpp | Verified with CUDA 12.8+ builds (sm_120); older CUDA 12.4 builds lack native kernels | Yes (prebuilt win-cuda) | Yes, widest | Yes | Server slots | Yes (draft models) | Yes | Priority 2 |
| vLLM | Blackwell supported on Linux; FP8 kernels uneven on consumer Blackwell | **No** — official docs: not native Windows; WSL2 only | Limited (GGUF experimental) | Yes | Yes (core feature) | Yes | FP8 KV | Deferred (WSL2 gate) |
| TensorRT-LLM | GeForce RTX 50 via WSL for limited models (0.17 notes); datacenter-first | Deprecated/no | No (own quant: FP8/NVFP4/AWQ) | Yes | Yes | Yes | FP8 KV | Deferred |
| NVIDIA NIM | Some NIMs list RTX 5080 (visual-genai FP4/FP8, Maxine); LLM NIM consumer support NOT verified generally | No — Linux containers (WSL2/Docker) | No | Internal | Internal | Internal | Internal | Deferred; do not assume |

## Verified facts (official sources)
- Ollama hardware support: NVIDIA CC 5.0+, driver 550+; RTX 5080 listed
  under CC 12.0. https://docs.ollama.com/gpu
- RTX 5080: Blackwell, 16GB GDDR7, 10,752 CUDA cores (NVIDIA spec page).
- TensorRT-LLM 0.17: "support for GeForce RTX 50 series using WSL for
  limited models"; Blackwell pip install unsupported then, NGC container
  recommended. https://nvidia.github.io/TensorRT-LLM/0.19.0/release-notes.html
- NIM visual-genai support matrix lists GeForce RTX 5080 16GB FP4/FP8,
  OS Linux/WSL2, Docker GPU required.
  https://docs.nvidia.com/nim/visual-genai/latest/support-matrix.html
- vLLM: no native Windows; WSL2 route only (project docs via secondary
  summary; treat exact wording as to-reverify at install gate).

## Assumptions / untested
- Owner's installed driver version, Ollama presence/version, existing
  model inventory: UNKNOWN until Phase A inventory returns.
- Ollama vision path on Blackwell had reported CUDA crashes (issue
  #14446, Feb 2026); text inference reported working. Baseline is
  text-only; multimodal on GPU = NOT_TESTED.
- VRAM usable after WDDM/desktop reserve (~1-1.4GB reported) is an
  estimate, not a measurement on the owner machine.

## Decision
Simplest viable existing runtime: **Ollama** (if already installed),
else llama.cpp prebuilt. No install in this increment. If neither
exists, stop and report blocker; installation needs separate gate.

## Licensing notes
Ollama MIT; llama.cpp MIT; vLLM Apache-2.0; TensorRT-LLM Apache-2.0
(NVIDIA components vary); NIM under NVIDIA AI Enterprise / NGC terms —
commercial use restrictions apply, verify before any use. Model
licences are per-model and recorded in the manifest.
