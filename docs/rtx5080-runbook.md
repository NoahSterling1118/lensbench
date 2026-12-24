# RTX 5080 16GB owner-hardware runbook (prepare-only)

Target: GeForce RTX 5080 16GB (Blackwell), Windows + WSL2/Docker.
**Status: NOT_TESTED.** Nothing here has been executed on the target
machine. The operator runs every step personally; LensBench automation
must not access or modify the machine. No paid services or downloads
beyond free official installers and open-weight models with permissive
licences (verify each model licence before download).

## Runtime comparison (ranked for this hardware, to verify locally)

| Runtime | Blackwell/Win support expectation | VRAM fit 16GB | Complexity | Verdict |
| --- | --- | --- | --- | --- |
| Ollama | Native Windows app, GGUF quantization | Excellent (INT4 8–14B) | Lowest | **Start here** |
| llama.cpp | Native Windows/WSL2 builds, GGUF | Excellent | Low–medium | Quantization studies |
| vLLM | Linux/WSL2; Blackwell support version-dependent | Good (AWQ/GPTQ) | Medium | Throughput/concurrency studies |
| TensorRT-LLM | Linux/WSL2; build complexity high | Good | High | Defer until basics proven |
| NVIDIA NIM | Container; consumer-Blackwell support **unverified** | Model-dependent | Medium | Verify support matrix first; do not assume |

## Prerequisite checklist
- [ ] NVIDIA driver current (record version: `nvidia-smi`)
- [ ] WSL2 + Ubuntu (for vLLM/TensorRT-LLM paths): `wsl --status`
- [ ] Docker Desktop with WSL2 backend + GPU support: `docker run --rm --gpus all nvidia/cuda:12.x-base nvidia-smi` (free official image; verify tag)
- [ ] Node 20+ for LensBench CLI: `node --version`
- [ ] Disk space for one 8B-class quantized model (~5GB) minimum

## Procedure (Ollama baseline)
1. Install Ollama (official installer). Pull one permissively-licensed
   8B-class instruct model; record exact tag/digest.
2. Verify: `curl http://127.0.0.1:11434/v1/models`
3. Capture telemetry before/during/after:
   `nvidia-smi --query-gpu=name,driver_version,memory.total,memory.used,utilization.gpu,temperature.gpu,power.draw --format=csv`
4. Performance: `node cli.mjs bench-endpoint --endpoint http://127.0.0.1:11434/v1 --model <tag> --requests 20 --concurrency 1 --hardware "RTX 5080 16GB operator-supplied"`
   Repeat at concurrency 4 and 8.
5. Quality (same endpoint): `node cli.mjs run --mode live --endpoint http://127.0.0.1:11434/v1 --model <tag> --format json --out quality.json`
6. Build experiment manifest (experiment.mjs) with telemetry-observed
   hardware only via a LIVE_CAPTURED evidence record (real nvidia-smi
   execution with raw output + SHA256 + GPU UUID); parsed CSV text is
   PARSED_INPUT and operator notes are OPERATOR_SUPPLIED — neither can
   support LIVE_GPU, which then stays LIVE_MODEL.
7. Quantization comparison: repeat with a second quantization of the
   same model revision; compare with `compareQuantization` (paired
   dataset fingerprint required).

## Expected outputs / failure diagnostics
- `/v1/models` empty → model not pulled or server not running.
- bench-endpoint all errors → wrong port/model tag; check server logs.
- `outputTokens: null` → engine did not return usage; throughput is
  then unmeasurable — report chunks, never invent tokens.
- OOM / model offload to CPU → quantization too large for 16GB; drop
  precision or context length, record the change in the manifest.

## Rollback
Stop the server, delete pulled models (`ollama rm <tag>`), remove
containers/images. No system settings are changed by this runbook.

## Evidence capture
Save: `nvidia-smi` CSV, bench-endpoint JSON, quality JSON, manifest
JSON (integrity hash), model tag/digest, driver/CUDA versions, exact
commands. Results without this bundle are not publishable GPU claims.

## Evidence provenance and claim rules (007C)

- **LIVE_MODEL**: a real model endpoint was exercised. **LIVE_GPU**:
  additionally, a validated LIVE_CAPTURED telemetry record (resolved
  nvidia-smi path + executable hash, args, exit code 0, timestamp within
  24h and not future, raw output SHA256, GPU UUID/driver/model bound to
  the raw output) matches the manifest hardware identity.
- Provenance states: OPERATOR_SUPPLIED (human notes), PARSED_INPUT
  (parsed text), LIVE_CAPTURED (tool execution record), NOT_AVAILABLE.
  **VERIFIED_HARDWARE_IDENTITY is not claimed by any current mechanism**:
  SHA256 is tamper-evidence, not cryptographic proof of authenticity,
  and a same-named executable can be substituted — identity is bounded
  by resolved path + file hash, nothing stronger.
- GPU claims are prohibited when: telemetry is missing/stale/unbound,
  hardware identity mismatches, tokens are chunk-counted, or quality
  and performance were not measured on the same configuration.
- Reproducible quantization comparisons require paired quality fields
  (model/revision/weights/dataset/suite/prompt/sampling/context/
  quantization config) and paired hardware fields (provider/engine/
  runtime/GPU UUID/driver/CUDA/mode/batch/concurrency); missing fields
  yield INSUFFICIENT_EVIDENCE, never a silent pass.

## Owner-operated validation checklist (007E, prepare-only)

Record each item in the experiment manifest; missing = null, never zero.
- [ ] Driver + GPU identity: `nvidia-smi` name/UUID/driver captured via
      LIVE_CAPTURED evidence (resolved path + executable hash)
- [ ] VRAM capacity/utilization before, during, after load
- [ ] Temperature + power draw under sustained load
- [ ] Model load time + warm-up requests (excluded, reported)
- [ ] TTFT (first content event) p50/p95
- [ ] Tokens/sec from provider usage only (null if unreported)
- [ ] Latency p50/p95/p99 at concurrency 1/4/8
- [ ] Quantization pair: same model revision/dataset/prompt/sampling,
      quality + performance + VRAM compared with pairing rules
- [ ] Memory pressure: longest context that fits; OOM behaviour recorded
      as an error result, not hidden
- [ ] Evidence bundle exported with manifest integrity hash; offline
      limits understood (consistency only, no hardware attestation)

## Verification limits (007F — baseline frozen)

Offline manifest inspection caps evidence at LIVE_CAPTURED.
INTEGRITY_VERIFIED is awarded only by verifyEvidenceLive() recomputing
executable bytes on the capture machine; exported manifests retain this
limitation and historical evidence is never upgraded retroactively.
Capture checks canonical path + file identity (dev:ino) + hash before
and after execution; residual TOCTOU against privileged attackers is
not claimed as protected. Evidence-validator redesign stops here;
next phase is owner-operated RTX 5080 experimentation.
