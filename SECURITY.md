# Security Policy

## Key handling design

- API keys entered in the UI are kept **in tab memory only**: never written to
  `localStorage`/`sessionStorage`, cookies, logs, reports, or this repository.
- Keys are sent only to the endpoint the user selects, over HTTPS (or to the
  user's own `127.0.0.1` proxy).
- The local proxy (`server.mjs`) binds to `127.0.0.1`, never logs keys or
  request bodies, and can take the key from the `XAI_API_KEY` environment
  variable so it never enters the browser.
- Model output is rendered as text (escaped), never as HTML.

## Reporting a vulnerability

Please open a GitHub issue with the label `security`, or contact the maintainer
via GitHub. Do not include real API keys in reports — use a revoked/dummy key
to demonstrate. We aim to acknowledge within a few days.

## Scope

LensBench is a client-side tool plus an optional local proxy. Vulnerabilities
in third-party model APIs should be reported to those providers.
