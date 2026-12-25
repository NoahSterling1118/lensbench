# NVIDIA Strategic Roadmap — Realignment 001 (2026-12-24)

EXP008 local GPU experiment permanently cancelled by Owner. Objective
restated: independent, valuable open-source projects aligned with
NVIDIA's developer ecosystem; legitimate program participation;
eligible certifications; developer resources via verified official
opportunities. Zero expenditure. No fabricated company status,
credentials, affiliation, or adoption. Simulated results are never
represented as real NVIDIA/GPU results.

## Opportunity research (official sources, checked 2026-12-24)
- NVIDIA Developer Program: free membership; free access to tools,
  SDKs, NGC catalog, early-access programs, forums, DLI; new members
  receive a pass for one free DLI course. Owner-personal enrolment.
  https://developer.nvidia.com/developer-program
  https://www.nvidia.com/en-au/learn
- Hosted NIM API Catalog (build.nvidia.com): free rate-limited
  trial inference for Developer Program members via OpenAI-compatible
  https://integrate.api.nvidia.com/v1 (third-party summary of
  official terms: ~40 RPM cap, trial/prototyping only, production
  requires paid NVIDIA AI Enterprise; phone verification may apply).
  Eligibility/caps to re-verify on the official page before use;
  no key is requested or stored by Muse.
- DLI self-paced: many free courses; certificates only on select
  (paid, $30/$90 class) courses per current catalog checks by
  independent audits; certification exams $125+ (Associate) /
  $200-500 (Professional). Free-course completion != certificate.
  https://www.nvidia.com/en-us/training/self-paced-courses
  https://www.nvidia.com/en-eu/training/online/
- Inception: startup accelerator; not eligible as an individual
  project; no artificial company identity will be created.
- Academic grants: qualified researchers only; not eligible.
- Hackathons: NVIDIA co-branded events recur (e.g. Nebius x NVIDIA
  Global AI Hackathon 2026, closed 2026-10-30, $50k pool, credits
  for entrants; regional AI Day events with Brev credits/hardware
  prizes, on-site restrictions). Monitor official channels; enter
  only events whose eligibility, region, and cost terms verify at
  $0 with no card/billing requirement.
  https://nebiusglobalaihackathon.devpost.com/rules

## Project selection decision
Extend LensBench; do NOT create a third repository. Justification:
LensBench already contains the reusable core (NIM/Triton/vLLM/Ollama
endpoint benchmarking with honest labelling, evaluation science,
quantization comparison, evidence/provenance tooling, CI). A new
repo would split maintenance and duplicate that core for repository
count, which is explicitly not a goal. Daily Tools remains separate
routine maintenance.

## Recommended direction (original code, developer utility)
LensBench NVIDIA-focused extension, endpoint-first (no local GPU):
1. NIM API Catalog evaluation pack: reproducible benchmark suites
   against hosted NIM endpoints (when Owner provides lawful trial
   access), with rate-limit-aware scheduling, cost/limit labelling,
   and evidence manifests distinguishing hosted-endpoint timings
   from GPU benchmarks.
2. Inference-serving comparison harness: same workload across
   NIM/Triton/TensorRT-LLM-compatible OpenAI-style endpoints
   (mock-verified contracts first; live only with lawful access).
3. Agent reliability + RAG evidence evaluation tracks aligned with
   NeMo/NemoClaw themes; AI security/observability checks.
4. CUDA performance-analysis education track: original practice
   material mapped to DLI free courses; no exam content copying.
Each increment: original code, tests in CI, documented research,
honest NOT_TESTED states for anything not actually run.

## Free certification / resource roadmap
1. Owner joins Developer Program (free) -> claim free DLI course
   pass; choose a certificate-bearing course only if the pass
   verifiably covers it at $0.
2. Complete free DLI courses relevant to LensBench tracks
   (agentic AI, CUDA intro); record completion honestly, no
   certificate claimed where none is issued.
3. Certification exams remain BLOCKED at $125+ until a legitimate
   voucher (hackathon/program) is verified in writing.
4. Monitor hackathons/competitions monthly; enter only $0,
   eligibility-verified events; credits used only within terms.
5. NIM trial API: verify current terms/region/phone requirements
   on build.nvidia.com before any use; trial only, no production.

## Costs and eligibility restrictions
Budget remains $0. Paid courses/exams, cloud GPU, paid API, and
production NIM licensing are BLOCKED. Inception/academic grants
ineligible for an individual. Regional availability of DLI paid
purchase and some events varies; verify per opportunity. No
affiliation, endorsement, certification, or sponsorship is claimed.
