# NVIDIA ecosystem alignment — research record

Verified 2026-12-23. LensBench is an independent open-source project.
**No NVIDIA affiliation, certification, endorsement, grant, or GPU
sponsorship is claimed or implied.** Statuses: DOCUMENTED / MOCK_VERIFIED /
LIVE_VERIFIED / NOT_TESTED.

## 1. Technology research matrix

| Technology | What it is | Licence / access | LensBench relevance | Decision |
| --- | --- | --- | --- | --- |
| CUDA | GPU programming platform | Proprietary toolkit, free download | Kernel-level work needs local GPU + native toolchain | Defer: no GPU in build environment; CPU/mock paths first |
| TensorRT | Inference optimizer/runtime | Proprietary, free with NVIDIA account | Engine-level precision/quantization studies | Defer until local RTX hardware is in the loop |
| TensorRT-LLM | LLM inference library | Apache-2.0 (GitHub) | Optimized serving baseline vs NIM/vLLM | Candidate for local RTX 5080 track |
| Triton Inference Server | Model serving | BSD-3-Clause | Multi-model serving, metrics endpoints | Candidate; OpenAI-compatible frontends benchmarkable today |
| NeMo | Training/customization framework | Apache-2.0 | Fine-tuning evaluation, guardrails | Reference only; training out of zero-cost scope |
| **NIM** | Inference microservices, OpenAI-compatible API (chat/completions/responses, streaming, tool calling) per official docs | Container images via NGC; hosted catalog at integrate.api.nvidia.com | **Direct fit**: existing OpenAI-compatible adapter + new endpoint benchmark | **Adopted**: provider presets + `bench-endpoint` (MOCK_VERIFIED; live NIM NOT_TESTED) |
| Nsight Systems/Compute | Profiling | Free download | Kernel/timeline profiling on local GPU | Defer to local hardware track |
| GPU Operator | Kubernetes GPU management | Apache-2.0 | Cluster deployments | Out of scope (no cluster, zero budget) |
| NGC | Container/model registry | Account required | NIM image distribution | Operator-side only; no account actions by automation |
| RAPIDS | GPU data science | Apache-2.0 | Large-scale eval analytics | Reference; current data sizes don't justify it |
| NVML | GPU telemetry API | Proprietary library | Utilization/memory recording in manifests | Planned for local track (operator-recorded `nvidia-smi` first) |

Primary source for NIM API surface: NVIDIA NIM for LLM/VLM API reference
(docs.nvidia.com/nim) — OpenAI-compatible `/v1/chat/completions`,
`/v1/completions`, `/v1/responses`, `/v1/models`, health/version endpoints,
streaming and tool calling. Hosted catalog base URL
`https://integrate.api.nvidia.com/v1` with `vendor/model` IDs; self-hosted
container default port 8000. Both are now LensBench provider presets.

## 2. GPU inference benchmarking methodology (implemented)

`gpu-bench.mjs` + `node cli.mjs bench-endpoint` measure, per endpoint:
warm-up requests (executed, excluded, latencies reported — cold start never
hidden), latency p50/p95/p99/mean, TTFT p50/p95 (streaming), mean
inter-token latency, output tokens, throughput (tokens/s), requests/s,
error rate, at configurable concurrency. Quality regression is measured by
running the existing benchmark suites against the same endpoint and joining
on the experiment manifest — performance numbers without quality numbers are
not accepted as optimization evidence.

Integrity rules: results carry `executionMode`; without operator-recorded
hardware metadata the tool labels output "endpoint timings, not GPU
benchmarks"; precision/quantization/batch comparisons require manifest
records of engine, precision, batch/concurrency, driver and GPU model.

Status: MOCK_VERIFIED against a local mock OpenAI-compatible streaming
server (tests/gpu-bench.test.mjs). Live NIM/Triton/GPU runs: NOT_TESTED.

## 3. Hardware compatibility report

- Build/CI environment (this VM): **no GPU** (`nvidia-smi` absent, no
  `/dev/nvidia*`). All CUDA-dependent work is therefore unverifiable here.
- Owner hardware target: RTX 5080 16GB (Blackwell, consumer). Expected
  constraints to verify locally before any claim: driver/CUDA toolkit
  versions, NIM container support for consumer Blackwell, TensorRT-LLM
  build support, 16GB VRAM ceiling (≤8B-class models at FP16, larger only
  quantized), Windows vs Linux/WSL2 container GPU passthrough.
- CPU-only and mock alternatives exist for every LensBench feature; GPU is
  an optional acceleration target, never a requirement.

## 4. DLI certification roadmap (zero-cost)

Catalog facts verified 2026-12-23 from NVIDIA training pages and two
independent December 2026 catalog checks: DLI self-paced courses run on
browser GPU workstations; ~10 free self-paced courses exist (agentic AI,
Omniverse/OpenUSD, robotics) and **none of the free courses currently
carries a certificate**; certificate-bearing self-paced courses cost
$30–$90; NVIDIA certification exams are separate ($125 Associate,
$200–$500 Professional). Prices/catalog change frequently — re-verify on
enrolment day.

Zero-cost learning map (course → exercise → evidence):
1. Agentic AI Explained (free, 1h) → map concepts to LensBench agent lab → notes in research register.
2. Securing Agents with NemoClaw and OpenShell (free, 4h) → adversarial scenario review → new injection cases if gaps found.
3. An Even Easier Introduction to CUDA (free, 1h, when listed) → original CUDA exercises on local RTX 5080 → timing notes.
4. Fundamentals of Deep Learning (open-source, Apache-2.0/CC BY) → reproduce one notebook → write-up.
5. Certificate/exam track: **blocked by zero budget** until a legitimate
   voucher/free-seat program is verified; no purchases, no fabricated
   eligibility. DLI course certificates ≠ NVIDIA professional certification.

## 5. Free-resource opportunity matrix

| Program | Eligibility (as documented) | Cost | Status for this project |
| --- | --- | --- | --- |
| NVIDIA Developer Program | Individual developers | Free | Candidate: owner-personal registration only; not submitted by automation |
| DLI free courses | Worldwide enrolment | Free | Usable now (owner-personal learning) |
| NVIDIA API Catalog (hosted NIM) | Developer account + API key; free tier/credits have existed | Verify charge-proof terms before any use | NOT_TESTED; do not use until zero-charge boundary verified |
| Inception | Startups (company required) | Free | **Not eligible as an individual project**; no artificial company identity |
| Academic grants / research collaboration | Academic institutions | — | Not eligible; monitor only |
| GPU Hackathons / GTC programs | Varies | Varies | Monitor; prepare technical evidence (this repo) |
| NGC / NIM containers | Account; some public images | Free download | Local RTX track candidate |

## 6. Architecture proposal (NVIDIA-oriented track)

LensBench core stays zero-dependency and provider-agnostic. NVIDIA track =
(1) NIM/Triton-compatible provider presets (done), (2) endpoint performance
benchmark joined with quality suites via manifests (done, mock-verified),
(3) local RTX 5080 runbook: NIM container or TensorRT-LLM serving an
open-weight model, `bench-endpoint` sweeps over concurrency/precision,
`nvidia-smi` telemetry recorded into manifests, quality regression vs
baseline, (4) publish reproducible results with full hardware/software
provenance. No CUDA code ships until it can be built and measured on real
hardware.

## 7. Zero-cost development plan

Phase A (done): research matrix, presets, benchmark harness, mock tests.
Phase B (owner hardware): local NIM/TensorRT-LLM smoke test, first real
GPU numbers with provenance. Phase C: precision/quantization quality-vs-
performance study. Phase D: DLI free courses + Developer Program
(owner-personal). No phase requires expenditure; paid training/exams/cloud
GPU remain blocked.
