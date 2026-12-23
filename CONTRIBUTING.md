# Contributing to LensBench

Thanks for your interest! LensBench aims to stay **zero-dependency** and
**privacy-first**. Please keep those principles in mind.

## Ground rules

- No runtime dependencies, no build step. Plain HTML/CSS/JS + Node built-ins.
- Never commit API keys, tokens, or personal data. Keys must never be persisted
  by the app (memory only) or logged by the proxy.
- Simulated/demo data must always be labelled DEMO/SIMULATED.
- Metrics that aren't measured must display N/A — never invent numbers.
- Benchmark cases must be original (no copied datasets) and non-duplicative.

## Development

```bash
node --test tests/logic.test.js tests/integration.test.mjs
node server.mjs   # http://127.0.0.1:4173
```

## Pull requests

- Describe the change and how you tested it.
- Add or update tests for logic changes.
- External code is reviewed before merging; CI must pass.

## Reporting model/API issues

Export a report from the Failures & Reports tab and attach it to your issue —
it contains the environment, model, parameters, and reproduction steps.
Redact anything sensitive first (reports never contain your API key).
