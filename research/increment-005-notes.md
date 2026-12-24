# Increment 005 research notes (2026-12-23)

## Citation evaluation (ALCE lineage)
- ALCE (Gao et al., EMNLP 2023, arXiv:2305.14627): citation recall = share of
  statements entailed by their cited passages; citation precision = share of
  citations that are not irrelevant (leave-one-out test). Judged with an NLI
  model (TRUE); human agreement kappa 0.698 recall / 0.525 precision.
- Metric names are reused with different definitions across papers (TREC RAG,
  FActScore); numbers are not interchangeable. LensBench therefore documents
  its own deterministic keyword-entailment-over-frozen-corpus definition and
  does not claim ALCE equivalence.
- Sources: https://arxiv.org/abs/2305.14627 ·
  https://www.azcunadynamics.com/blog/measuring-citation-correctness ·
  https://insightful-data-lab.com/2025/04/06/citation-precision-and-recall/

## Evaluation frameworks
- Inspect AI (UK AI Security Institute + Meridian Labs, MIT): Task = dataset +
  solver + scorer; mock model provider for keyless development; inspect_evals
  200+ benchmarks. LensBench adopts the dataset/solver/scorer separation and
  mock-first development in original zero-dependency form; it does not execute
  model-generated code.
- Sources: https://github.com/UKGovernmentBEIS/inspect_ai ·
  https://inspect.aisi.org.uk/

## Statistics
- Cluster bootstrap: repeats of one case are correlated, so resample cases,
  not runs (Miller, "Adding Error Bars to Evals", arXiv:2411.00640).
- pass@k unbiased estimator from HumanEval (Chen et al., arXiv:2107.03374).
- Paired differences remove case-difficulty variance when comparing models on
  shared cases.
