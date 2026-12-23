# Changelog

## 1.1.0 — 2026-12-23

- Provider presets: Grok (xAI), OpenAI, OpenRouter, Ollama (local), Custom
- A/B benchmark comparison against a second model (pass-rate/latency/TTFT deltas, per-category)
- Custom benchmark case import (JSON, validated, size-capped) with example file
- Security hardening: Content-Security-Policy + referrer policy on the app;
  local proxy request-size cap (1 MB) and upstream timeout (120 s)
- Maintenance: issue/PR templates, Dependabot for GitHub Actions
- Tests: 18 (added provider presets, custom-case validation, A/B deltas)

## 1.0.0 — 2026-12-23

Initial release.

- Playground with streaming, cancellation, latency/TTFT/token metrics, JSON export
- Grok (xAI) preset + generic OpenAI-compatible endpoints; memory-only API keys
- Optional local proxy (`server.mjs`) with environment-variable key support
- Prompt Lab: versioning, `{{variable}}` templates, version comparison
- Structured Output Validator with field-level JSON Schema errors
- 108-case original benchmark suite v1.0.0 (6 categories, programmatic + manual checks)
- Performance dashboard with honest N/A metrics
- Failure analysis and Markdown/JSON/CSV feedback-report export
- Offline DEMO mode with clearly-labelled simulated responses
- English/简体中文 UI, dark/light themes, responsive layout
- Unit + integration tests, GitHub Actions CI
