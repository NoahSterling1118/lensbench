# Research register

| Source | Date verified | Finding | Limitation | Licence | Decision |
| --- | --- | --- | --- | --- | --- |
| ALCE (arXiv:2305.14627) | 2026-12-23 | Citation recall/precision definitions | NLI judge agreement κ 0.70/0.53; definitions vary across papers | Paper | Adopt definitions, document divergence; lexical baseline, no NLI dependency |
| Inspect AI (UK AISI) | 2026-12-23 | Dataset/solver/scorer separation, mock-first | Python framework, sandbox code execution | MIT | Adopt separation + mock-first in original zero-dep form; reject code execution |
| Miller error bars (arXiv:2411.00640) | 2026-12-23 | Clustered SEs, paired differences | Assumes case sampling model | Paper | Adopt cluster bootstrap + paired comparison |
| HumanEval pass@k (arXiv:2107.03374) | 2026-12-23 | Unbiased pass@k estimator | Needs repeated samples | Paper | Adopt |
| tau-bench / BFCL / AgentDojo | 2026-12-23 | pass^k, call-shape taxonomy, utility-under-attack | Heavy environments / datasets | MIT/Apache-2.0 | Adopt metrics concepts; original simulated scenarios only |
| SWE-bench Verified retirement | 2026-12-23 | Contamination + flawed tests | Secondary reporting | — | Adopt contamination governance; no code execution |
| MMMU/MathVista/ChartQA/DocVQA | 2026-12-23 | Multimodal task taxonomy | Dataset licences vary, contamination | Varies | Reject dataset reuse; original generated assets with exact ground truth |
| xAI/Grok official docs | 2026-12-23 | Responses API, api.grok.com, store:false | Live behaviour unverified | Docs | Documented adapter + mock contract; LIVE NOT_TESTED |
| HELM / lm-eval-harness / Promptfoo / DeepEval / Ragas | 2026-12-23 | Broad eval coverage patterns | Heavy dependencies, judge reliance | Varies | Reference only; zero-dependency original implementation |
