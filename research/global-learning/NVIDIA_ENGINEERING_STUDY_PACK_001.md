# NVIDIA Engineering Study Pack 001 (original notes, $0)
## CUDA architecture fundamentals
GPU = many SMs; each SM runs warps (32 threads) with SIMT execution; occupancy limited by registers/shared memory/blocks per SM. Memory hierarchy: registers > shared memory/L1 > L2 > HBM/GDDR VRAM; coalesced global accesses and tiling in shared memory are the core optimization pattern. Blackwell (RTX 5080): compute capability 12.0/sm_120, 5th-gen Tensor Cores, FP4 support; native kernels need CUDA 12.8+/13.x builds. Documentation research only here; no GPU testing claimed (EXP008 cancelled).
## Inference serving stack
NIM: containerized OpenAI-compatible microservices; hosted API Catalog trial is rate-limited, trial-only. Triton: multi-framework serving, dynamic batching, model ensembles. TensorRT-LLM: optimized LLM inference (inflight batching, paged KV cache, quantization FP8/INT8/AWQ/GPTQ). NeMo: training/customization + agent toolkit themes.
## Quantization evaluation
Compare FP16/BF16 vs FP8/INT8/INT4 on quality (task metrics), latency, throughput, memory; never composite-score across incomparable setups; provider-reported tokens only.
## Practice exercises (original, mock-verified)
1. Occupancy worksheet: given regs/thread, shared/block, compute blocks/SM limits.
2. Coalescing analysis: stride patterns and transaction counts.
3. KV-cache sizing: layers x heads x head_dim x context x bytes for GQA models.
4. NIM endpoint contract test in LensBench (mock server): streaming, error, rate-limit handling.
5. Agent reliability drill: tool-call failure injection against LensBench agent lab.
## Quiz (answers in study session, not for any exam)
Q1 Why does seed+temperature 0 not guarantee bit-identical GPU output? (parallel reduction order / kernel nondeterminism)
Q2 First-content-event latency vs TTFT? (chunking/tokenization boundaries)
Q3 Why is SHA256 of a report tamper-evidence, not hardware attestation? (no trusted measurement chain)
