# LensBench

**An open-source AI evaluation and developer playground for reproducible model testing, structured output validation, and performance analysis.**

[![CI](https://github.com/NoahSterling1118/lensbench/actions/workflows/ci.yml/badge.svg)](https://github.com/NoahSterling1118/lensbench/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Live demo (free, no key, no sign-up):** https://noahsterling1118.github.io/lensbench/

![LensBench benchmark view](docs/screenshot-benchmark.png)

> LensBench is an independent open-source project. It is **not affiliated with xAI or Grok**. Grok support is one provider option among generic OpenAI-compatible endpoints.

## Why LensBench?

Serious LLM evaluation tools usually need Python, a server, an account, or a proxy that sees your traffic. LensBench is the opposite:

- **Zero install, zero backend, zero dependencies** — plain HTML/CSS/JS. Open the demo or `index.html` and start testing.
- **Privacy-first BYO-key** — your API key lives only in the tab's memory. Never persisted, never logged, never sent anywhere except the endpoint you choose. Prefer keeping the key out of the browser entirely? Run the included local proxy with the key in an environment variable.
- **Deterministic-first validation** — JSON parsing, JSON Schema checks, exact/regex/numeric assertions. Reproducible and free, before you ever pay for an LLM-as-judge.
- **Honest metrics** — latency, time-to-first-token, success rate, validation pass rate, token usage. Anything the provider doesn't report shows **N/A**, never an invented number.
- **Offline demo mode** — every feature works with clearly-labelled **DEMO / SIMULATED** responses. Simulated results are never presented as real model scores.

## Features

| Area | What it does |
| --- | --- |
| **Playground** | Model + parameter controls, streaming output, TTFT/latency/token readout, request cancellation, JSON export |
| **Grok integration** | Preset for the Grok API (`https://api.grok.com/v1`); Chat Completions **and Responses API** modes with SSE streaming, tool calling, timeouts; presets for OpenAI, OpenRouter, and local Ollama; any OpenAI-compatible endpoint works too |
| **Prompt Lab** | Prompt versioning, `{{variable}}` templates, side-by-side comparison of versions on identical inputs |
| **Structured Output Validator** | Paste a JSON Schema + model output (or ask the model to produce it) and get field-level errors: missing, type, enum, range, pattern, unexpected fields |
| **Benchmark Suite** | 108 original, reproducible cases across reasoning, extraction, structured output, multilingual, instruction following, and edge cases; programmatic checkers + clearly-flagged manual-review cases; import your own cases (JSON), A/B-compare two models, repeat cases for pass^k reliability with Wilson confidence intervals, and run a 12-case simulated tool-calling suite |
| **Performance Dashboard** | Pass rate, success rate, latency p50/p95, TTFT, tokens, per-category bars, error taxonomy |
| **Failure Analysis & Reports** | Filterable failures with prompts/outputs/checks; export Markdown / JSON / CSV reports with environment, model, parameters, benchmark version, and reproduction steps — ready to attach to a developer-feedback issue. Reports are never sent automatically. |
| **UI** | English / 简体中文， dark / light themes, responsive for desktop, tablet, and phone, keyboard shortcut (Ctrl/Cmd+Enter to run) |

## Quick start

**Option A — just use the demo:** https://noahsterling1118.github.io/lensbench/ (simulated responses; switch mode to Grok/Custom and paste your own key for real models).

**Option B — run locally (static):**

```bash
git clone https://github.com/NoahSterling1118/lensbench.git
cd lensbench
# open index.html in any modern browser — no build step
```

**Option C — local proxy (recommended for real API use):** some providers block browser CORS. The included zero-dependency Node proxy serves the app and forwards requests from your machine only:

```bash
XAI_API_KEY=xai-your-key node server.mjs
# open http://127.0.0.1:4173, choose "Custom" mode, endpoint http://127.0.0.1:4173/api
```

With `XAI_API_KEY` set, the key never enters the browser at all. Without it, the key you type in the UI is forwarded by your own local proxy. The proxy binds to `127.0.0.1` only and never logs keys.

## Using Grok

1. Get an API key from the [xAI console](https://console.x.ai/) (API usage is billed by xAI; check their pricing — LensBench itself is free).
2. In LensBench choose **Grok API** mode (endpoint preset `https://api.grok.com/v1`; choose Chat Completions or Responses API style), pick a model (e.g. `grok-4.7`), paste your key.
3. If your browser blocks the direct call (CORS), use Option C above.

Model names and parameters follow the official xAI documentation; see [research/grok-builders-and-api.md](research/grok-builders-and-api.md) for the sources used. The chat-completions interface is OpenAI-compatible, so other providers work via Custom mode.

## Demo vs. real mode

| | Demo | Grok / Custom |
| --- | --- | --- |
| Responses | Local deterministic simulator | Real model via your key |
| Label | `DEMO · SIMULATED` badge everywhere | `LIVE` badge |
| Scores | Exercise the pipeline only — **not** model quality | Real, reproducible with the exported report |
| Cost | Free | Your provider's API pricing |

An example (simulated) report is in [examples/example-report.md](examples/example-report.md).

## Tests

```bash
node --test tests/logic.test.js tests/integration.test.mjs
```

Unit tests cover schema validation, templates, checkers, benchmark-suite integrity (≥100 unique cases), statistics/N/A handling, and report export. Integration tests run the local proxy against a mock OpenAI-compatible upstream (streaming, auth forwarding, error propagation, path-traversal blocking). CI runs both on every push.

**Real-model verification status:** the Grok API integration is implemented against the official documentation and contract-tested against a mock upstream. It has **not** been run against the live Grok API by the maintainer yet (no free credits were available; status: `NOT_TESTED` against live Grok). Reports from users with keys are very welcome.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | The web app (no framework, no build) |
| `logic.js` | Pure logic: schema validation, checkers, statistics, report export, demo simulator |
| `benchmarks.js` | The 108-case benchmark suite (versioned) |
| `server.mjs` | Optional local static server + API proxy |
| `tests/` | Unit + integration tests (Node built-in runner) |
| `research/` | Public research notes with sources (Grok for Builders, xAI API, 19 comparable projects) |
| `examples/` | Example evaluation report (simulated) |
| `docs/` | Screenshots |

## Known limitations

- JSON Schema support is a practical subset (type, required, properties, items, enum, numeric/string bounds, pattern, additionalProperties) — not full Draft 2020-12 (`$ref`, `oneOf`, etc. are not evaluated).
- Direct browser calls depend on the provider's CORS policy; the local proxy is the reliable path.
- Benchmark cases are original and intentionally lightweight; they complement, not replace, large academic suites.
- Manual-review cases need a human verdict; LensBench flags them but doesn't fake a score.
- Prompt Lab versions are stored in `localStorage` (prompts only). API keys are never stored anywhere.

## CLI

```bash
node cli.mjs run --categories security --repeats 3 --format json --out report.json
node cli.mjs tools            # simulated tool-calling suite
node cli.mjs citations        # frozen-corpus citation suite
node cli.mjs compare a.json b.json   # paired comparison + manifest diff
node cli.mjs run --mode live --model grok-4.7 --threshold 0.5   # CI gate (key via LENSBENCH_API_KEY)
```

## Roadmap

- Live Grok verification report once credits are available
- Responses API mode alongside chat completions
- Run-to-run comparison across parameter sets
- More structured-output schema features

## Contributing

Issues and pull requests welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please keep the zero-dependency principle and never commit API keys.

## License

[MIT](LICENSE) © 2026 Ethan Yin
