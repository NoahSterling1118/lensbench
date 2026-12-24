# LensBench statistical methods

Definitions, assumptions, and limits. Nominal confidence levels do not
guarantee empirical coverage; small-sample calibration is exploratory.

| Metric | Definition | Notes / failure conditions |
| --- | --- | --- |
| Wilson 95% CI | Score interval for a binomial proportion | Better small-n behaviour than Wald; still assumes independent scored runs |
| Cluster bootstrap CI | Resample **cases** (keeping repeats together), percentile interval, seeded RNG | Corrects repeat correlation; needs ≥2 cases; deterministic under fixed seed |
| Case-level accuracy | Mean of per-case pass rates | Weights cases equally regardless of repeats |
| Run-level accuracy | Pooled passes / scored runs | Weights repeated cases more; report both |
| pass@k | Unbiased estimator 1 − C(n−c,k)/C(n,k) (HumanEval) | Needs n ≥ k repeats per case |
| pass^k | Fraction of repeated cases passing **every** repeat | Reliability, complementary to pass@k |
| Paired comparison | Per-case pass-rate difference (B−A), cluster bootstrap CI | Shared cases only; removes case-difficulty variance |
| Brier / ECE | Mean squared error / binned calibration error of **self-reported** confidence | Self-report is not a true probability; requires ≥5 stated confidences; exploratory when small |
| Risk–coverage / AURC | Selective accuracy as coverage shrinks to most-confident answers | Confidence-ordered; same self-report caveat |
| Abstention | Explicit refusal markers, reported separately | Abstentions are neither passes nor failures in selective accuracy |

Validation: reference values (Wilson 0/10, 10/10; pass@k exact fractions),
edge cases (zero/all success, unequal clusters, extreme confidence,
insufficient samples), seed/iteration determinism, and a seeded synthetic
coverage experiment for Wilson intervals (n=40, p=0.6, 400 trials) run in
`tests/logic.test.js`. Coverage measured there validates the implementation
under those conditions only.

References: Miller, *Adding Error Bars to Evals* (arXiv:2411.00640);
Chen et al., *Evaluating Large Language Models Trained on Code*
(arXiv:2107.03374); Wilson (1927) score interval.
