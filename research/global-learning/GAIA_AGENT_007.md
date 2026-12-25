# GAIA Agent Architecture & Local Benchmark 007
Architecture: planner LLM -> tool router (web search, calculator, file reader, code executor sandbox) -> observation summarizer -> answer formatter (exact-match discipline). Guardrails: step budget, tool allowlist, no credential access, deterministic formatting.
Local diagnostics: mock 20-question GAIA-style set (original questions), scripted tool stubs; internal target >=40%. Local result: NOT_RUN against live model (no lawful free endpoint configured; mock contract only). Official GAIA score: none; preserved separately when candidate submits. Conservative certificate threshold: above 30%.
Use-case assignment draft prepared for candidate personal submission.
