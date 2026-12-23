# Competitor / Reference Research — Lightweight Browser LLM Eval Playground

Date: 2026-12-23. Method: existence, stars, license and last-push verified live via GitHub API (`gh api repos/<owner>/<repo>`, license file read for NOASSERTION repos). Feature/limitation notes are from the projects' public positioning (repo descriptions verified; deeper feature claims are general public knowledge, marked where estimated). No third-party code was copied; this is clean-room reference research only.

## Verified projects (19)

| # | Project | URL | Stars* | License* | Last push* | Stack* |
|---|---------|-----|--------|----------|-----------|--------|
| 1 | promptfoo | https://github.com/promptfoo/promptfoo | 28,768 | MIT | 2026-12-23 | TypeScript |
| 2 | Langfuse | https://github.com/langfuse/langfuse | 38,979 | Mixed (MIT core portions + proprietary/EE portions; LICENSE says "portions licensed as follows") | 2026-12-23 | TypeScript |
| 3 | Helicone | https://github.com/Helicone/helicone | 6,327 | Apache-2.0 | 2026-12-20 | TypeScript |
| 4 | OpenAI Evals | https://github.com/openai/evals | 19,990 | MIT (LICENSE file) | 2026-12-22 | Python |
| 5 | lm-evaluation-harness (EleutherAI) | https://github.com/EleutherAI/lm-evaluation-harness | 14,733 | MIT | 2026-12-21 | Python |
| 6 | HELM (Stanford CRFM) | https://github.com/stanford-crfm/helm | 2,996 | Apache-2.0 | 2026-09-01 | Python |
| 7 | DeepEval | https://github.com/confident-ai/deepeval | 20,440 | Apache-2.0 | 2026-12-21 | Python |
| 8 | Ragas | https://github.com/vibrantlabsai/ragas | 16,673 | Apache-2.0 | 2026-11-14 | Python |
| 9 | Arize Phoenix | https://github.com/Arize-ai/phoenix | 12,771 | Elastic License 2.0 (source-available, NOT OSI open source) | 2026-12-23 | Python |
| 10 | W&B Weave | https://github.com/wandb/weave | 1,156 | Apache-2.0 | 2026-12-23 | Python |
| 11 | Vercel AI SDK | https://github.com/vercel/ai | 28,706 | Apache-2.0 (LICENSE file) | 2026-12-23 | TypeScript |
| 12 | LibreChat | https://github.com/LibreChat-AI/LibreChat | 48,522 | MIT | 2026-12-23 | TypeScript |
| 13 | Open WebUI | https://github.com/open-webui/open-webui | 161,838 | Custom "Open WebUI License" (branding restrictions; not plain MIT/Apache) | 2026-12-23 | Svelte/Python |
| 14 | Inspect AI (UK AISI) | https://github.com/UKGovernmentBEIS/inspect_ai | 3,617 | MIT | 2026-12-23 | Python |
| 15 | garak (NVIDIA) | https://github.com/NVIDIA/garak | 12,790 | Apache-2.0 | 2026-12-22 | Python |
| 16 | LobeChat / LobeHub | https://github.com/lobehub/lobehub | 86,871 | Custom "LobeHub Community License" (not OSI) | 2026-12-23 | TypeScript |
| 17 | Cherry Studio | https://github.com/CherryHQ/cherry-studio | 54,735 | AGPL-3.0 (copyleft) | 2026-12-23 | TypeScript |
| 18 | Gradio | https://github.com/gradio-app/gradio | 44,400 | Apache-2.0 | 2026-12-23 | Python |
| 19 | Braintrust (commercial; SDKs public) | https://github.com/braintrustdata/braintrust-sdk-python | 25 (SDK repo; product is hosted/commercial) | SDK public; platform proprietary (estimate) | — | Python/JS |

Also checked: LangSmith — SDK repo `langchain-ai/langsmith-sdk` is archived (moved to langsmith-python/-javascript); platform itself is commercial hosted. PromptLayer — commercial hosted product; only small public library repos found (MagnivOrg/prompt-layer-library, 792 stars). Both are reference points for UX, not reusable open-source bases.

\* Verified via GitHub API on 2026-12-23.

## Per-project notes

### 1. promptfoo — prompt/agent/RAG testing CLI + web viewer
- Problem: regression-testing prompts and red-teaming across providers with declarative YAML configs, CI/CD integration.
- Core: config-driven test cases, assertions (contains, regex, JSON schema, model-graded), side-by-side matrix results viewer, caching.
- Maintenance cost: high (large TS monorepo, many providers); very active.
- Limitations / user needs: CLI/config-first can intimidate non-CLI users; no zero-install browser demo; results viewer is local-server based.
- Borrow: declarative test-case + assertion model; pass/fail matrix grid; assertion type taxonomy; exportable results.
- Differentiation: instant browser-only version of the matrix/assertion idea with offline demo, no install, no YAML required.

### 2. Langfuse — LLM observability + evals + prompt management platform
- Problem: tracing, prompt versioning, datasets and evals for production LLM apps; self-host or cloud.
- Core: OpenTelemetry-based traces, prompt management, datasets, LLM-as-judge evals, dashboards.
- Maintenance cost: very high (full platform, DB, workers). License is mixed MIT/proprietary portions — reuse requires per-directory checks.
- Limitations: heavy to self-host for an individual; overkill for quick model comparison.
- Borrow: prompt versioning + dataset + run comparison information architecture.
- Differentiation: single-file/static, no backend, no account.

### 3. Helicone — observability proxy
- Problem: one-line proxy integration to monitor cost/latency/requests.
- Core: gateway/proxy logging, dashboards, experiments.
- Maintenance: medium-high (hosted infra). Apache-2.0.
- Limitations: requires routing traffic (and keys) through a proxy — trust/privacy concern for some users.
- Borrow: latency/cost dashboard layout; error categorization.
- Differentiation: keys never leave the user's browser/local machine; no proxy.

### 4. OpenAI Evals — eval framework + benchmark registry
- Problem: standardized, reproducible eval definitions.
- Core: registry of eval specs, completion-function abstraction, record/match grading.
- Maintenance: medium; Python-only, research-flavored UX (no friendly UI).
- Borrow: eval-spec-as-data; exact-match/graded-by-model distinction; reproducible run metadata.
- Differentiation: same reproducibility in a visual tool for non-Python users.

### 5. lm-evaluation-harness — academic few-shot benchmark harness
- Problem: comparable academic benchmark scores across models (MMLU etc.).
- Core: hundreds of tasks, loglikelihood + generation scoring, HF/vLLM backends.
- Maintenance: high; Python/GPU oriented; not an app-testing tool.
- Borrow: task definition format (prompt + target + metric); few-shot templating.
- Differentiation: app-level behavior tests (JSON validity, instruction following) instead of academic knowledge tests; runs against APIs in browser.

### 6. HELM — holistic foundation-model evaluation
- Problem: multi-metric (accuracy, calibration, robustness, fairness, efficiency) transparent model comparison.
- Core: scenario/metric taxonomy, published leaderboard-style reports. Slower push cadence (last push 2026-09-01, verified).
- Borrow: multi-dimensional scorecards rather than a single score; transparency about what was measured.
- Differentiation: per-user, per-prompt scorecards generated on demand, not a fixed public leaderboard.

### 7. DeepEval — pytest-style LLM unit testing
- Problem: unit-test LLM outputs in CI with metrics (faithfulness, relevancy, etc.).
- Core: Python test cases, LLM-as-judge metrics, synthetic data generation.
- Maintenance: medium-high; many judge prompts to maintain; judge calls cost money.
- Borrow: test-case = input + expected + metric; threshold-based pass/fail.
- Differentiation: deterministic programmatic checks first (free, instant), judge optional; browser UI for non-pytest users.

### 8. Ragas — RAG evaluation
- Problem: evaluating retrieval-augmented generation quality (context precision/recall, faithfulness).
- Core: reference-free metrics, dataset generation. Apache-2.0.
- Limitations: RAG-specific; judge-model dependent.
- Borrow: reference-free metric ideas; per-sample score breakdowns.
- Differentiation: general-purpose (not RAG-only) checks.

### 9. Arize Phoenix — observability & evaluation
- Problem: tracing + evals, notebook-friendly.
- Core: OpenTelemetry traces, evals, datasets/experiments UI.
- License caution: Elastic License 2.0 — source-available; cannot offer as hosted service; do not copy code into an MIT project.
- Borrow: trace timeline visualization concepts only.
- Differentiation: MIT-licensed, static hosting.

### 10. W&B Weave — tracing/eval toolkit
- Problem: trace and evaluate LLM apps inside the W&B ecosystem.
- Core: decorators for tracing, scorers, comparison UI (hosted).
- Limitations: tied to W&B account/platform.
- Borrow: scorer-as-function concept; run comparison tables.
- Differentiation: no account, vendor-neutral, export-first.

### 11. Vercel AI SDK — TypeScript AI app toolkit (+ hosted playground)
- Problem: unified provider API for building AI apps (streaming, structured output via schemas).
- Core: provider abstraction, `streamText`, `generateObject` with Zod schemas, UI hooks.
- Borrow: provider-abstraction shape; schema-first structured output UX; streaming-first design. (Apache-2.0, but a zero-dependency project should reimplement the pattern, not vendor the SDK.)
- Differentiation: end-user eval tool, not a developer library; works without a JS build step.

### 12. LibreChat — self-hosted multi-provider chat platform
- Problem: ChatGPT-like UI across providers with agents/MCP/artifacts.
- Maintenance: very high (full-stack, auth, DB). MIT.
- Limitations: deployment weight; chat-first, not eval-first.
- Borrow: provider/model picker UX; conversation export.
- Differentiation: evaluation-first, static, no server/auth/DB.

### 13. Open WebUI — Ollama/OpenAI-compatible chat UI
- Problem: friendly local-model chat interface; huge adoption (161,838 stars, verified).
- License caution: custom license with branding terms — do not reuse code/assets in an MIT project.
- Borrow: model selector + parameter panel UX patterns only.
- Differentiation: benchmark/validation focus vs chat focus; clean MIT.

### 14. Inspect AI (UK AISI) — eval framework
- Problem: rigorous, composable safety/capability evals (dataset → solver → scorer).
- Core: Python tasks, sandboxed tools, log viewer.
- Borrow: dataset/solver/scorer separation; structured eval logs; sample-level drill-down.
- Differentiation: same rigor pattern in-browser for API models, zero install.

### 15. garak — LLM vulnerability scanner
- Problem: probing models for jailbreaks, leakage, toxicity etc. (probes/detectors/generators).
- Core: probe taxonomy, detector scoring, HTML reports. Apache-2.0.
- Borrow: failure-category taxonomy; probe→detector pipeline; report format.
- Differentiation: quality/correctness evals for builders, not only security probing; include a small "robustness/edge-case" category inspired by the taxonomy (original cases).

### 16. LobeChat/LobeHub — polished multi-provider chat client
- Problem: beautiful chat UX, plugins, artifacts. Custom community license — no code reuse.
- Borrow: visual polish bar for consumer-grade AI UI; theme/i18n completeness (estimate: strong zh/en support).
- Differentiation: eval tooling depth; MIT; lighter.

### 17. Cherry Studio — desktop AI workspace
- Problem: desktop multi-model chat/agents/productivity. AGPL-3.0 — copyleft; no code reuse in MIT project.
- Borrow: multi-model side-by-side comparison UX concept.
- Differentiation: web-based, no download; eval/benchmark focus.

### 18. Gradio — ML demo UI builder
- Problem: turn Python functions into shareable web UIs (playgrounds).
- Core: components, queueing, Hugging Face Spaces hosting.
- Limitations: Python server required; generic components, not eval-specific.
- Borrow: "shareable demo" expectation; input/output component pairing.
- Differentiation: static GitHub Pages demo, no server, purpose-built eval components.

### 19. Braintrust / LangSmith / PromptLayer — commercial eval/observability platforms
- Problem: team-scale evals, datasets, human review, CI gates (hosted, paid tiers).
- Borrow: dataset + experiment + human-feedback workflow concepts; comparison diffs.
- Limitations: accounts, cost, data leaves the machine; not usable offline.
- Differentiation: free, private, offline-capable, individual-builder scale.

## Top 5 borrowable public methods (patterns, not code)
1. **Declarative test cases + assertion taxonomy** (promptfoo): each case = prompt/vars + expected + typed assertions (exact, contains, regex, JSON-schema, numeric tolerance); render a pass/fail matrix.
2. **Dataset → solver → scorer separation with sample-level logs** (Inspect AI / OpenAI Evals): reproducible runs with full metadata (model, params, version, timestamps).
3. **Multi-dimensional scorecards, not one score** (HELM): latency, TTFT, success rate, validation pass rate, cost/tokens shown separately; N/A when unavailable.
4. **Prompt versioning + run comparison diff** (Langfuse/Braintrust): version prompts, re-run same dataset, diff outcomes case by case.
5. **Failure taxonomy + categorized failure reports** (garak/Helicone): classify errors (parse, schema, refusal, timeout, HTTP, wrong-answer), filter and export reproduction bundles.

## Top 3 differentiation opportunities
1. **Zero-install, zero-backend, zero-dependency browser tool with a full offline DEMO mode** — every serious competitor needs Python, a server, an account, or a proxy. A static GitHub Pages app usable in 10 seconds with clearly-labelled simulated data fills a real gap for independent builders.
2. **Privacy-first key handling**: bring-your-own-key used only in-memory in the browser (or optional local proxy), never persisted/logged/proxied through third parties — directly addresses the trust issue of proxy/hosted platforms (Helicone/LangSmith/Braintrust model).
3. **Deterministic-first validation + structured-output focus**: free, instant, reproducible programmatic checks (JSON parse, JSON Schema subset, field/type checks, exact/regex/numeric) before any paid LLM-as-judge — cheaper and more reproducible than DeepEval/Ragas-style judge-heavy flows, and directly useful for API builders (e.g. Grok structured outputs).

## License cautions
- Safe pattern references (MIT/Apache-2.0): promptfoo, OpenAI Evals, lm-eval-harness, Inspect AI, LibreChat (MIT); Helicone, HELM, DeepEval, Ragas, Weave, Vercel AI SDK, garak, Gradio (Apache-2.0). Still: reimplement patterns clean-room; if any code were ever reused, keep notices — plan is zero reuse.
- Do NOT copy code from: Arize Phoenix (Elastic License 2.0, source-available), Open WebUI (custom license/branding), LobeHub (custom community license), Cherry Studio (AGPL-3.0 copyleft), Langfuse (mixed MIT + proprietary portions — per-directory terms).
- Commercial platforms (Braintrust, LangSmith, PromptLayer): UX concepts only; no assets, no branding, no implied affiliation.
- Benchmark datasets from academic harnesses may carry their own dataset licenses — author original test cases instead of importing datasets.
