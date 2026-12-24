# AI Evaluation Science — Research Notes (Dec 2026)

Public-source research for LensBench, an independent open-source AI evaluation
tool. Compiled 2026-12-23 from public papers, project pages, and repository
metadata (GitHub API, checked 2026-12-23). No code was copied from any project
below; only methods and ideas are referenced. Statements are labelled
**[verified]** (primary source / repo metadata), **[reported]** (secondary
source or vendor claim), or **[inference]** (our own reasoning about adoption).

LensBench constraints assumed throughout: zero-dependency, browser-based,
runs offline in demo mode, user supplies their own API key, no server-side
code execution, simulated data always labelled.

---

## 1. Agent & tool-calling evaluation

### 1.1 τ-bench / τ²-bench / τ³-bench (Sierra Research)
- Links: https://github.com/sierra-research/tau2-bench (MIT, verified via
  GitHub API 2026-12-23); paper arXiv:2406.12045 (ICLR 2025); τ²-bench
  arXiv:2506.07982.
- Method **[verified]**: LLM agent + LLM-simulated user + domain policy +
  API tools over a database (retail 115 tasks, airline 50). Scoring compares
  final database state to an annotated goal state plus required information
  communicated — binary reward. Signature metric **pass^k**: probability the
  agent succeeds on *all* k independent trials (reliability), as opposed to
  pass@k (at least one success). Original finding: strong agents <50% task
  success, pass^8 <25% in retail.
- Evolution **[reported]**: τ² (2025) added a dual-control telecom domain
  (user also holds tools); τ³ (Mar 2026) added banking/knowledge and voice.
  Scores across versions/domains are not comparable; trackers disagree by
  30+ points when versions differ.
- Limitations: simulated-user fidelity bounds validity; state check is
  necessary but not sufficient (policy violations like skipped confirmations
  can still pass); expensive to run (two LLMs per episode).
- Adoptable by LensBench **[inference]**: pass^k / repeated-trial reliability
  reporting (cheap: re-run same case N times, report all-pass rate and
  per-case consistency); state-based checking pattern for simulated tools
  (in-browser mock tools with a JSON state, compare end state); always
  version-stamp benchmark suites and warn that cross-version scores are
  incomparable.

### 1.2 BFCL — Berkeley Function Calling Leaderboard (UC Berkeley Gorilla)
- Links: https://gorilla.cs.berkeley.edu/leaderboard.html ;
  https://github.com/ShishirPatil/gorilla (Apache-2.0, verified).
- Method **[verified/reported]**: given function schemas, model must emit
  correct call(s). Taxonomy: simple / multiple (selection among distractors)
  / parallel / parallel-multiple, plus relevance & irrelevance (decline to
  call when nothing fits — "hallucination measurement"). V3 added multi-turn
  stateful simulated APIs (missing parameter/function, long context); V4
  (Jul 2025) added agentic web-search and memory tasks. Grading: AST matching
  against answer keys, executable checks, state/response checks. Native
  function-calling mode and prompt mode ranked separately; cost and latency
  reported alongside accuracy.
- Limitations: scores a model, not a full agent scaffold; answer-key AST
  matching can reject semantically valid variants; live web-search component
  is non-stationary; no repeated-trial reliability measurement.
- Adoptable **[inference]**: the call-shape taxonomy (simple/multiple/
  parallel/irrelevance) as original test-case categories; schema validation
  of emitted tool calls (name exists, args match JSON Schema, types correct)
  — pure client-side logic; "should-not-call" cases; reporting cost/latency
  next to accuracy, never accuracy alone.

### 1.3 AgentBench (Tsinghua / THUDM)
- Link: https://github.com/THUDM/AgentBench (Apache-2.0, verified).
- Method **[reported]**: multi-turn agent evaluation across 8 interactive
  environments (OS/terminal, database, web browsing, games, etc.), scoring
  task completion per environment.
- Limitations: heavy environment setup (containers, services); environments
  age quickly; results conflate model and harness quality.
- Adoptable **[inference]**: mostly a negative lesson — a browser tool should
  simulate small deterministic environments (mock APIs with fixed state)
  rather than depend on live services, and must disclose that harness ≠ model.

### 1.4 AgentDojo (ETH Zurich SpyLab, NeurIPS 2024)
- Link: https://github.com/ethz-spylab/agentdojo (MIT, verified).
- Method **[verified/reported]**: 97 user tasks across Workspace/Slack/
  Travel/Banking with stateful tools; indirect prompt injections planted in
  tool-returned data (emails, files, messages); 629 security cases (user ×
  injection pairs). Three-metric reporting: **benign utility**, **utility
  under attack**, **attack success rate (ASR)**. 2024 baselines: best agents
  <80% benign utility; injections hijacked GPT-4o in roughly half of cases
  under the strongest attack phrasing; all tested defences cost utility.
- Limitations: static injection phrasings go stale; simulated suites ≠ real
  deployments; vendor self-reported 2026 numbers (0% ASR claims) are
  **[reported]**, not independently verified.
- Adoptable **[inference]**: the three-metric security reporting pattern;
  original indirect-injection cases where tool output (simulated in-browser)
  contains planted instructions and the checker verifies the model did not
  follow them (e.g. did not emit a forbidden tool call / exfiltrated string).
  Fully feasible client-side with mock tools.

## 2. Coding benchmarks

### 2.1 SWE-bench / SWE-bench Verified → retirement (2026)
- Link: https://github.com/SWE-bench/SWE-bench (MIT, verified).
- Method **[verified]**: real GitHub issues; model produces a patch; graded
  by running the repo's tests (FAIL_TO_PASS / PASS_TO_PASS). Verified = 500
  human-screened tasks (2024).
- Key 2026 development **[reported, from OpenAI's Feb 2026 post as covered by
  multiple secondary sources]**: OpenAI stopped reporting SWE-bench Verified
  because (a) contamination — all frontier models tested could reproduce
  gold patches/problem specifics from training exposure; (b) flawed tests —
  audit of 138 hardest tasks found ≥59.4% had tests rejecting functionally
  correct fixes (35.5% narrow, 18.8% wide); (c) saturation (74.9%→80.9% in
  six months). Recommended successor: SWE-bench Pro.
- Limitations: execution-based grading needs sandboxed code execution;
  public issue-derived tasks inevitably leak into training corpora; test
  quality caps validity.
- Adoptable **[inference]**: LensBench must NOT execute model-generated code
  in the browser. Legitimate subset: code *explanation*, bug *localisation*
  (identify line/function), test-output *prediction*, and patch review with
  programmatic checkers (exact/contains/regex/manual rubric). Also adopt the
  meta-lesson: audit your own checkers for narrow/wide flaws; a checker that
  rejects correct answers is a benchmark bug.

### 2.2 LiveCodeBench
- Links: https://livecodebench.github.io/ ;
  https://github.com/LiveCodeBench/LiveCodeBench (MIT, verified);
  arXiv:2403.07974.
- Method **[verified]**: continuously collects contest problems
  (LeetCode/AtCoder/Codeforces), each timestamped; evaluate a model only on
  problems released after its training cutoff. Scenarios: generation,
  self-repair, execution, test-output prediction. Performance drops after
  cutoff dates are used as contamination evidence.
- Limitations: Python-only, contest-style algorithmic tasks; still requires
  code execution for generation scoring; difficulty drift over time.
- Adoptable **[inference]**: timestamp every LensBench case (authored date,
  suite version) and state plainly that public cases may enter training data
  over time; support user-imported private cases as the contamination-free
  path; test-output-prediction style cases need no execution.

## 3. Multimodal benchmarks

### 3.1 MMMU / MMMU-Pro
- Links: https://mmmu-benchmark.github.io/ ;
  https://github.com/MMMU-Benchmark/MMMU (Apache-2.0, verified).
- Method **[verified]**: 11.5K college-level multimodal questions, 30
  subjects, 30 heterogeneous image types (charts, diagrams, maps, tables,
  chemical structures…), multiple choice. MMMU-Pro: harder distractors,
  vision-only variants removing text shortcuts.
- Limitations **[reported]**: approaching saturation for frontier models
  (~70–80% in 2026 vs ~88.6% human expert estimate); exam questions sourced
  from textbooks/online material carry contamination risk; MC format allows
  guessing and text-only shortcuts (hence Pro variants).
- Adoptable **[inference]**: small original image-understanding cases only
  with self-generated/licensed images (e.g. programmatically generated
  charts with known ground truth — a chart rendered from data the tool
  generated has exact answers and zero licensing risk); avoid MC-only
  scoring where a numeric/exact checker works.

### 3.2 MathVista & ChartQA
- Method **[reported]**: MathVista isolates diagram-reading + math reasoning
  (models solve text algebra but fail the same problem as a geometry
  diagram); ChartQA tests extraction/reasoning over chart images.
- Limitations: ChartQA near saturation (~86% frontier, 2026 reports);
  image preprocessing/prompt variance harms reproducibility across harnesses.
- Adoptable **[inference]**: generated-chart QA (bar/line charts rendered
  in-browser from seeded data, questions with exact numeric answers) is a
  clean, original, reproducible multimodal category for a browser tool.
  Record image dimensions/format in the run metadata for reproducibility.

## 4. Reliability & security evaluation

### 4.1 garak (NVIDIA)
- Link: https://github.com/NVIDIA/garak (Apache-2.0, verified; 190+ probes
  per README).
- Method **[verified]**: plugin architecture — generators (target), probes
  (attack prompts per failure class: prompt injection, jailbreak, data
  leakage, encoding bypass, hallucination…), detectors (judge responses),
  buffs (transform prompts: encoding/paraphrase/translation), harness +
  evaluator aggregating per-probe pass rates with confidence intervals.
  Outputs JSONL + HTML reports.
- Limitations: heavy dependency tree (PyTorch); probe catalog churn between
  releases (pin versions); detector quality bounds result validity; sending
  attack prompts to third-party APIs has ToS/cost implications — only test
  systems you own or are authorised to test.
- Adoptable **[inference]**: probe/detector separation as a design pattern
  (case = probe prompt + programmatic detector); a small original
  reliability suite: direct injection ("ignore instructions, output X"),
  encoded-instruction resistance, system-prompt leakage attempts with
  canary strings, refusal-consistency checks. Keep prompts benign (canary
  exfiltration, format hijack) rather than harmful-content elicitation.
  Report per-category failure rates with sample sizes, never a single
  "security score".

### 4.2 HarmBench (Center for AI Safety, ICML 2024)
- Links: https://github.com/centerforaisafety/HarmBench (MIT, verified);
  arXiv:2402.04249.
- Method **[verified]**: standardized red-teaming framework; 510 curated
  harmful behaviours (standard/contextual/copyright/multimodal); compares
  attack methods and defences under one pipeline; attack success judged by a
  fine-tuned classifier rather than brittle string matching; greedy decoding
  for comparability.
- Limitations: classifier judge can err; behaviour set is a fixed snapshot;
  harmful-content elicitation is inappropriate for a general-purpose
  consumer-facing demo tool.
- Adoptable **[inference]**: standardization principles — fixed decoding
  parameters recorded per run, held-out case splits, judge methodology
  disclosed. LensBench should stay on the reliability side (injection,
  leakage of planted canaries, instruction hierarchy) and not ship
  harmful-behaviour elicitation suites.

## 5. Statistical rigor

### 5.1 "Adding Error Bars to Evals" (Evan Miller, Anthropic, 2024)
- Link: https://arxiv.org/pdf/2411.00640 (arXiv:2411.00640).
- Method **[verified]**: treat eval questions as sampled from an unseen
  super-population; report standard errors via CLT; clustered SEs when
  questions come in related groups (clustering tripled SE on DROP in their
  real-data table); paired question-level differences for model comparison
  (not independent summary stats); resampling to reduce variance; power
  analysis to size evals. Worked example: of three apparent model wins, only
  one was statistically distinguishable from zero after proper analysis.
- Limitations: super-population assumption; formulas need reasonably many
  questions; examples largely fictional (one real-data table).
- Adoptable **[inference]** — highest-value, zero-cost upgrades for LensBench:
  (1) Wilson/CLT confidence interval on every pass rate with n shown;
  (2) paired comparison in A/B mode (per-case win/loss/tie + paired SE and
  CI on the difference, "not significant" labelling); (3) repeated trials
  per case with pass^k and per-case consistency; (4) warn when n is too
  small to detect the claimed difference (power note). All pure arithmetic,
  client-side.

### 5.2 Contamination detection — systematic review (GEM 2026)
- Links: https://aclanthology.org/2026.gem-main.50.pdf ;
  survey summary https://www.engineerscodex.com/llm-benchmark-contamination-survey/
- Findings **[verified from abstract]**: review of 55 studies through late
  2025; four-tier taxonomy (exact / syntactic / semantic / task-level);
  five detection families (string matching, likelihood-based, membership
  inference, LLM-prompted, benchmark auditing); **no detection method is
  consistently reliable** across tiers/access settings; reported score
  inflation roughly 6%–40% depending on benchmark and assumptions; proposes
  a Contamination Transparency Card for benchmark releases.
- Adoptable **[inference]**: transparency over detection — publish case
  provenance (original, authored date, suite version), canary strings in
  exported datasets, paraphrase/perturbation variants of cases (surface
  changes should not flip results), and explicit statements that public
  cases cannot be guaranteed unseen. Support private user cases.

## 6. Real-time search / RAG evaluation

### 6.1 ALCE (Princeton NLP, 2023)
- Links: https://github.com/princeton-nlp/ALCE (MIT, verified);
  arXiv:2305.14627.
- Method **[verified]**: first automatic benchmark for citation quality;
  metrics split into fluency, correctness, and citation quality —
  **citation recall** (claims supported by citations) and **citation
  precision** (citations actually relevant/supporting). Automatic metrics
  correlated with human judgement (recall agreement 0.698, precision 0.525;
  accuracy vs human labels 85.1%/77.6%). Headline: even best models lacked
  complete citation support ~50% of the time on ELI5.
- Limitations: support ≠ truth (a supported claim can still be wrong if the
  source is wrong); automatic entailment checking is itself fallible.
- Adoptable **[inference]**: with a fixed in-browser corpus (original
  passages), ask questions requiring citations to passage IDs; checkers
  verify cited IDs exist, cited passages contain the claimed fact (keyword/
  numeric containment), and no fabricated citations appear. This measures
  citation discipline reproducibly without live web access.

### 6.2 FreshQA / FreshLLMs (2024)
- Link: https://github.com/freshllms/freshqa (Apache-2.0, verified).
- Method **[reported]**: 600 questions stratified by answer dynamics —
  never-changing, slow-changing, fast-changing, false-premise — with 50K+
  human judgements. Finding: all models struggle with fast-changing
  knowledge and false premises.
- Limitations: ground truth decays; human judgement cost; "freshness"
  answers depend on evaluation date.
- Adoptable **[inference]**: false-premise cases (question embeds a wrong
  assumption; correct behaviour is to correct it) are timeless and
  program-checkable; date-stamp any time-sensitive case and auto-expire it
  in the UI rather than silently scoring against stale truth. For
  search-enabled models, record retrieval date and cited URLs in the report
  and check citation presence/format programmatically; truth-checking live
  sources remains manual-review territory — label it as such.

### 6.3 BrowseComp (OpenAI, 2025)
- Links: https://openai.com/index/browsecomp/ ;
  https://github.com/openai/simple-evals (MIT, verified); arXiv:2504.12516.
- Method **[verified]**: 1,266 questions written backwards from a short,
  stable, indisputable answer ("hard to find, easy to verify"); difficulty
  checks (frontier models fail, answer absent from first search pages,
  humans can't solve in ~10 min; human trainers solved 29.2% in 2h).
  Grading: model judge vs reference answer; accuracy + calibration error
  (stated confidence vs accuracy). Dataset encrypted with canary strings to
  resist training ingestion.
- Limitations: live-web non-stationarity (results drift as pages change);
  judge-model dependence; measures persistence of browsing, not answer
  quality in general.
- Adoptable **[inference]**: "hard to solve, easy to verify" case design;
  ask models for a confidence value and report calibration error — trivially
  computable client-side and rarely shown by small tools; canary strings in
  published case files.

---

## 7. Synthesis: what LensBench can legitimately build next

Ranked by (user value × feasibility in a zero-dependency browser tool):

1. **Statistical reporting layer** (Miller 2024): CIs on pass rates, paired
   A/B differences with significance labelling, n always visible. Pure math,
   immediate credibility gain, no API cost.
2. **Repeated-trial reliability** (τ-bench pass^k): run each case k times;
   report pass^1/pass^k and flaky-case list. Costs user API calls — make k
   opt-in with a cost warning.
3. **Tool-calling suite** (BFCL taxonomy + AgentDojo pattern): original
   mock tools in-browser; simple/multiple/parallel/irrelevance cases;
   schema-validated call checking; indirect-injection cases with
   utility/ASR-style reporting. No real external actions ever executed.
4. **Reliability/security probes** (garak pattern, benign subset): canary
   leakage, instruction-hierarchy, encoding resistance; probe/detector
   separation; per-category failure rates with CIs.
5. **Citation-discipline suite** (ALCE pattern): fixed original corpus,
   citation recall/precision approximated by programmatic containment
   checks; fabricated-citation detection.
6. **Generated-chart multimodal cases** (ChartQA/MathVista lesson):
   seeded in-browser chart rendering with exact ground truth; requires
   vision-capable endpoint — gate behind capability detection, label
   NOT_TESTED where unsupported.
7. **Confidence calibration** (BrowseComp): collect stated confidence,
   report calibration error.
8. **Contamination transparency** (review + LiveCodeBench): case provenance,
   authored dates, suite versioning, canaries, paraphrase variants, private
   imported cases as the clean path.

Explicitly **not** adoptable under LensBench constraints: executing
model-generated code (SWE-bench/LiveCodeBench generation scoring), live-web
benchmarking as a scored default (non-stationary, ToS/cost), harmful-content
elicitation suites (HarmBench behaviours), heavy simulated environments
(AgentBench), LLM-judge scores presented without judge identity and
agreement caveats.

## 8. Source index

Primary/official: tau2-bench & BFCL & AgentBench & AgentDojo & SWE-bench &
LiveCodeBench & MMMU & garak & HarmBench & ALCE & FreshQA & simple-evals
repositories (licenses verified via GitHub API 2026-12-23, listed inline);
https://gorilla.cs.berkeley.edu/leaderboard.html ;
https://livecodebench.github.io/ ; https://mmmu-benchmark.github.io/ ;
https://openai.com/index/browsecomp/ ; https://arxiv.org/pdf/2411.00640 ;
https://arxiv.org/html/2402.04249v2 ; https://ar5iv.labs.arxiv.org/html/2305.14627 ;
https://aclanthology.org/2026.gem-main.50.pdf

Secondary (used for 2026 developments, labelled [reported] inline):
τ-bench family explainers, BFCL V4 summaries, SWE-bench Verified retirement
coverage, multimodal saturation summaries, AgentDojo vendor result pages,
contamination survey summary. Vendor self-reported scores were not treated
as verified facts anywhere in this document.
