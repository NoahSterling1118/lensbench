# Grok / xAI Developer Ecosystem — Research Notes (Dec 2026)

Accessed: 2026-12-23 (EST). Public web sources only; no signups, no API keys, no paid calls.
Companion to `grok-builders-and-api.md` and `competitor-research.md` in this directory — this file
focuses on exact API shapes needed to implement Responses API, tool calling, and search evaluation.

**Labeling:** `[OFFICIAL]` = stated on an official SpaceXSI/xAI page or repo opened/searched this
session. `[THIRD-PARTY]` = independent publication/repo claim, not independently verified here.
`[UNVERIFIED]` = conflicting or single-source; do not code against it without a live check.

## 0. Naming / host migration (important for implementation)

- `[OFFICIAL]` Docs now brand the operator **"SpaceXSI"** and live at **docs.grok.com**; page
  footers show updates 2026-12-16/17. Source: https://docs.grok.com/developers/model-capabilities/text/generate-text
- `[OFFICIAL]` Current official curl examples use **`https://api.grok.com/v1`** (e.g. image
  prompting guide: `curl -X POST https://api.grok.com/v1/images/generations`), and a US regional
  endpoint `https://us.api.grok.com/v1` (+10% token premium) is documented in the Grok 4.7 guide.
  Sources: https://docs.grok.com/developers/model-capabilities/images/prompting-guide ,
  https://docs.grok.com/developers/grok-4-7
- `[THIRD-PARTY]` You.com (checked 2026-12-20) says docs.x.ai redirects to docs.grok.com, examples
  moved to api.grok.com, and the older `api.x.ai` host still answered a dummy-key request
  identically on 2026-12-20. FreakyJolly (Dec 2026) instead says "the API itself still lives at
  https://api.x.ai/v1". Sources: https://you.com/resources/grok-api-web-search ,
  https://freakyjolly.com/grok-api-search-tools/
- `[UNVERIFIED]` Whether `api.x.ai` remains a supported alias long-term. **LensBench action:**
  default Grok preset to `https://api.grok.com/v1`, keep endpoint user-editable, note the legacy
  host in docs. Do not hard-fail on either host.
- `[OFFICIAL]` API key env var remains `XAI_API_KEY`; keys created in Grok Console
  (console.x.ai). Source: https://docs.grok.com/developers/model-capabilities/text/generate-text

## 1. Responses API — request shape `[OFFICIAL]`

Preferred surface; Chat Completions is legacy/deprecated (see §3).
Source: https://docs.grok.com/developers/model-capabilities/text/generate-text ;
migration: https://docs.grok.com/developers/model-capabilities/text/comparison

- Endpoint: `POST /v1/responses` (migration guide: change `/v1/chat/completions` →
  `/v1/responses`, rename `messages` → `input`).
- Request fields seen in official examples:
  - `model: "grok-4.7"`
  - `input`: string **or** array of items. Message item: `{role: "system"|"user"|"assistant",
    content: string}`. No role-order limitation (models page).
  - `store: boolean` — **default ON**: responses stored server-side **30 days**; set
    `store: false` to opt out. (TS SDK streaming page says "Responses are not stored by default"
    for that SDK path — `[UNVERIFIED]` discrepancy; LensBench should send `store:false`
    explicitly for eval privacy/reproducibility.)
    Sources: generate-text page above; https://docs.grok.com/developers/sdk/typescript/responses
  - `previous_response_id: string` — continue stateful conversation; or replay
    `response.output` items + new input (encrypted reasoning must be carried verbatim).
  - `include: ["reasoning.encrypted_content"]` — reasoning models always return
    `reasoning.encrypted_content` on Responses API even if not listed; non-reasoning models
    never return it.
  - `stream: true` — SSE streaming (see §2).
  - `tools: [...]`, `tool_choice`, `parallel_tool_calls` (see §4–5).
  - `text: {format: {type:"json_schema", name, schema, strict?}}` — structured outputs (§6).
  - `reasoning: {effort: "low"|"medium"|"high"|"xhigh"}` (grok-4.7 default high).
    Source: https://docs.grok.com/developers/grok-4-7
  - `prompt_cache_key` — "highly recommend setting" (Responses API; Chat Completions uses
    `x-grok-conv-id` header instead). Source: https://docs.grok.com/developers/grok-4-7
  - `safety_identifier` — opaque end-user ID, accepted on Responses/Chat/Batch/gRPC
    (release notes, Dec 2026). Source: https://docs.grok.com/developers/release-notes
  - `temperature`, `max_output_tokens` etc.: `[UNVERIFIED]` exact names on Responses API from
    pages opened this session — confirm against REST reference before shipping; Chat Completions
    reference documents `max_completion_tokens`, `n`, `parallel_tool_calls`, `tool_choice`,
    `tools`. Source: https://docs.grok.com/developers/rest-api-reference/inference/chat-completions
- Retrieve/delete stored response: `GET`/`DELETE` by response id (SDK:
  `client.responses.get(id)` / `.delete(id)`). Exact REST paths `[UNVERIFIED]` from opened pages.
- `logprobs`/`top_logprobs` unsupported on grok-4.20+ (silently ignored).
  Source: https://docs.grok.com/developers/models

### Response shape `[OFFICIAL]`

- Top level: `{id, output: [typed items...], usage, ...}` — content is **not**
  `choices[0].message.content` (that's Chat Completions); Responses returns an `output` array
  of typed items. Source: https://docs.grok.com/developers/model-capabilities/text/comparison
- Output item types observed in official docs: `reasoning` (with `encrypted_content`),
  `message` (text content parts, incl. `output_text` with `url_citation` annotations when search
  tools used), `function_call` (`{type, call_id, name, arguments}` — `arguments` is a JSON
  **string**; parse it), plus server-side tool call items.
  Sources: https://docs.grok.com/developers/tools/function-calling ,
  https://docs.grok.com/developers/tools/overview
- Multi-turn correctness rule: append **all** output items verbatim (incl. reasoning) before
  tool results, or reasoning continuity breaks.
  Source: https://docs.grok.com/developers/advanced-api-usage/troubleshooting-reasoning
- Usage fields: `[THIRD-PARTY]`/prior research — Chat Completions: `prompt_tokens`,
  `completion_tokens`, reasoning token detail; Responses API usage naming
  (`input_tokens`/`output_tokens` OpenAI-style) `[UNVERIFIED]` from pages opened this session.
  TS SDK exposes `usage.cost_usd` (from `cost_in_usd_ticks`) on image results; whether text
  responses carry cost fields is `[UNVERIFIED]`.
  Source: https://docs.grok.com/developers/sdk/typescript/images-and-video
  **LensBench action:** parse usage defensively (accept both naming schemes), show N/A if absent.

## 2. Streaming events `[OFFICIAL]`

Source: https://docs.grok.com/developers/sdk/typescript/responses ;
https://docs.grok.com/developers/sdk/typescript/structured-outputs

Raw SSE event `type` values documented:
- `response.output_text.delta` — `{delta: string}` text chunk.
- `response.function_call_arguments.delta` — `{delta}` argument chunk (note: function-calling
  guide says with streaming the call is "returned in whole in a single chunk" — treat delta
  events as possible but don't depend on granularity).
- `response.output_item.added` — item (incl. tool call) started, before args complete.
- `response.completed` / `response.incomplete` — final event carrying full response object
  (take output items from here when streaming).
- Unknown events must be tolerated (SDK surfaces them as `'unknown'` with `event.raw`).

SDK-level helper events (`@grok/sdk` `stream.on(...)`): `'text'`, `'reasoning'`, `'tool_call'`,
`'client_tool_call'`, `'server_tool_call'`, `'image'`, `'citation'` (`citation.url`), `'json'`
(partial parsed structured output), plus any raw SSE type. `stream.done()` resolves final
response, rejects on failure/early close; `stream.close()` cancels.
**LensBench action:** TTFT = first `response.output_text.delta` (or first reasoning delta —
record both separately; reasoning models may think minutes at default effort).

## 3. Chat Completions (legacy) `[OFFICIAL]`

- `POST /v1/chat/completions`, `messages[]`, returns `choices[0].message.content`, streaming
  SSE `choices[0].delta.content` ending `data: [DONE]` (prior research, still consistent).
- Marked **deprecated** in migration comparison; agentic (server-side) tools are
  Responses-only — Chat Completions supports function calling only `[THIRD-PARTY: You.com]`.
- Tool forcing shape differs per endpoint and each rejects the other's:
  Responses `tool_choice: {"type":"function","name":"..."}` vs Chat
  `{"type":"function","function":{"name":"..."}}`.
  Source: https://docs.grok.com/developers/tools/function-calling
- Anthropic-style `/v1/messages`, `/v1/complete` deprecated `[THIRD-PARTY: grokmag]`.
  Source: https://grokmag.com/grok-api/

## 4. Function / tool calling `[OFFICIAL]`

Source: https://docs.grok.com/developers/tools/function-calling ;
https://docs.grok.com/developers/sdk/typescript/tools

Tool definition (Responses API, flat shape — no nested `function` wrapper):
```json
{"type":"function","name":"get_temperature","description":"...",
 "parameters":{"type":"object","properties":{...},"required":["location"],
               "additionalProperties":false}}
```
- `name` required, `parameters` required (JSON Schema), `description` optional.
- `parameters` root must be object (or anyOf/oneOf of objects); otherwise `400` naming the tool.
- Max **1,000 tools** per request; over → `400`.
- Tool-call arguments **always strictly conform** to schema (`strict` implicitly true).
  Source: https://docs.grok.com/developers/model-capabilities/text/structured-outputs
- Model returns output item `{type:"function_call", call_id, name, arguments:"<JSON string>"}`.
- Client returns result as next input item:
  `{"type":"function_call_output","call_id":<call_id>,"output":"<string, usually JSON.stringify(result)>"}`.
- `tool_choice`: `"auto"` (default) | `"required"` | `"none"` | `{"type":"function","name":"..."}`.
- `parallel_tool_calls` default `true`; `false` = max one call per turn.
- Mixing: built-in tools execute server-side automatically; custom function calls pause and
  return to client. In Python SDK `response.tool_calls` also lists server-run calls — check
  `get_tool_call_type(...) == "client_side_tool"` before dispatching locally.
- Security guidance (official): treat names/arguments as untrusted; allowlist dispatch;
  validate args; return handler errors as tool output so model can recover.

## 5. Built-in server-side tools (live search etc.) `[OFFICIAL]`

Source: https://docs.grok.com/developers/tools/overview

Built-ins: **Web Search, X Search, Code Interpreter/Execution, Image Generation,
Collections Search** (+ remote MCP `[THIRD-PARTY]`). Priced as tokens + per-invocation fees.
Model loops server-side (decide → call → read results → repeat) and returns final answer with
citations where applicable. No realtime knowledge without search tools enabled.
Source: https://docs.grok.com/developers/models

Web search tool object: `{"type":"web_search", ...options}` (SDK `webSearch({...})`).
Options `[OFFICIAL]` https://docs.grok.com/developers/tools/web-search :
- `allowed_domains` (max 5) XOR `excluded_domains` (max 5) — cannot set both.
- `enable_image_understanding` (adds `view_image`; usage shows `SERVER_SIDE_TOOL_VIEW_IMAGE`
  in `response.server_side_tool_usage`; also enables it for X Search in same request).
- `enable_image_search` (Markdown image embeds in answer; `SERVER_SIDE_TOOL_IMAGE_SEARCH`).
- `user_location: {type:"approximate", country, city, region, timezone}` (all optional).

X search: `{"type":"x_search"}`; code execution: `{"type":"code_execution"}` (Python sandbox).
Exact option fields for x_search/code_execution `[UNVERIFIED]` from pages opened this session.
Citations: `url_citation` annotations on output text + SDK `'citation'` events with `.url`;
dedicated Citations page exists (linked from tools overview).

**Legacy Live Search is retired** `[THIRD-PARTY, consistent across sources]`: old
`search_parameters` on Chat Completions now fails (`410 Gone` on Responses per OpenAPI spec
summary); migrate to `web_search`/`x_search` tools.
Sources: https://you.com/resources/grok-api-web-search , https://freakyjolly.com/grok-api-search-tools/ ,
https://skillmd.com/skills/adriendidoudid/grok

Tool pricing `[THIRD-PARTY]`: web_search $5 / 1,000 successful calls + tokens; x_search
$5 / 1,000 posts fetched + $10 / 1,000 profiles fetched + tokens (since 2026-09-21).
Sources: You.com + FreakyJolly above. Confirm on official pricing page before cost estimation UI.

## 6. Structured outputs `[OFFICIAL]`

Source: https://docs.grok.com/developers/model-capabilities/text/structured-outputs ;
https://docs.grok.com/developers/sdk/typescript/structured-outputs

- Primary: Responses API `text.format = {"type":"json_schema","name":"...","schema":{...}}`
  (example also sets `additionalProperties:false`, `required:[...]`).
- Guaranteed to match schema for supported keywords. Draft 2020-12 best; Draft-07 accepted.
- Enforced: `type`, `enum`, `const`, `anyOf`/`oneOf`/`allOf`, string `minLength`/`maxLength`/
  `pattern` (ECMA-262 subset) / listed `format` values (syntax only). Accepted-not-enforced:
  `not`, `if/then/else`, unlisted formats. Some constructs → `400`.
- Combinable with tool calling in one request.
- Python SDK alternative: Pydantic model via `response_format` + `parse()`.
- Chat Completions structured-output field name (`response_format` json_schema) `[UNVERIFIED]`
  from opened pages; Foundry guide says "ask for `response_format`".
  Source: https://docs.grok.com/developers/community/microsoft-foundry

## 7. Models & pricing `[OFFICIAL unless noted]`

Source: https://docs.grok.com/developers/models (updated 2026-12-07);
https://docs.grok.com/developers/grok-4-7 ; https://docs.grok.com/developers/release-notes

- Flagship **`grok-4.7`** (alias `grok-4.7-latest`): 500k context, text+image input, text output,
  no text output limit, knowledge cutoff May 2026, reasoning effort low/medium/high(default)/xhigh.
  Pricing: **$2 / $0.50 cached / $6 per 1M** (in/cached/out) below 200k prompt tokens;
  **$4 / $1 / $12** above 200k. Released 2026-09-21 per release notes.
- Grok 4.7 Fast: 2× rates (1.5× long-context), **not on public API** (Grok Build/plans only).
- Image input: max 25 MiB/image, JPEG/PNG/WebP/ICO, min 8px sides & 512px total, https URLs
  must download within 5s.
- Voice: STS $0.08/min, TTS $15/1M chars, STT $0.10/hr batch, $0.20/hr streaming.
  Image from $0.02/image, video from $0.02/sec.
- Older models (grok-4.6/4.5/4.3, grok-4.20-*, grok-build-0.1) still referenced by third parties
  and plan pools `[THIRD-PARTY]`; official models page now pushes 4.7 for everything text/code.
  Exact current full model list + per-model prices: `[UNVERIFIED]` — implement `GET /v1/models`
  discovery in LensBench instead of hardcoding (third parties confirm endpoint exists).
- Aliases: `<name>` = latest stable, `<name>-latest` = latest, `<name>-<date>` = pinned.
  **Eval implication:** record requested vs returned model id; prefer pinned ids for regression.

## 8. Rate limits & errors `[OFFICIAL]`

Sources: https://docs.grok.com/developers/rate-limits ;
https://docs.grok.com/developers/debugging ;
https://docs.grok.com/developers/sdk/typescript/configuration

- Per-team, per-model **RPS + TPM**; tier by cumulative spend since 2026-01-01:
  Tier 0 $0, T1 $50, T2 $250, T3 $1,000, T4 $5,000, Enterprise on request.
- grok-4.7 limits by tier (RPS / TPM): T0 150/50M, T1 172/53M, T2 208/60M, T3 312/74M,
  T4 500/100M (table parsing from search extract — `[UNVERIFIED]` exact row alignment; model
  page states 150 RPS / 50M TPM baseline). All request tokens count toward TPM.
- **Ramp limits:** sudden usage spikes can 429 (`code: "slow_down"`, Dec 14 release note) even
  under RPS/TPM. Honor `Retry-After` header; exponential backoff.
- Error statuses: `400` invalid argument (also incorrect key per debugging page), `401`
  missing/invalid `Authorization: Bearer <XAI_API_KEY>`, `403` permission, `404`, `429` rate
  limit, `503` unavailable, `529` overloaded (SDK `OverloadedError`).
- Structured error body exposes `error.type`, `error.code`, `error.param`; request id via
  `error.requestId` / `response.http.requestId` — capture in LensBench failure reports.
  Exact JSON envelope `[UNVERIFIED]` from opened pages (OpenAI-style `{error:{...}}` assumed;
  parse defensively).
- SDK retries: create-type calls retry only explicit 429 by default, jittered backoff from 1s,
  honoring Retry-After. **LensBench should NOT auto-retry eval runs** (distorts latency/cost);
  classify and record instead.

## 9. SDKs & official repos `[OFFICIAL]`

- GitHub org **xai-org** — 12 public repos incl.: `xai-sdk-python` (official Python, gRPC,
  Apache-2.0, PyPI `xai-sdk`, Python ≥3.10), `xai-sdk-ts` (official TypeScript, Apache-2.0,
  npm `@grok/sdk`, pre-1.0 experimental, Node ≥22.13; `@xai-official/sdk` deprecated at 0.2.14),
  `xai-cookbook` (examples), `xai-proto` (gRPC protobufs), `grok-build` (coding agent harness/TUI),
  `grok-build-plugin-cc`, `plugin-marketplace`, `grok-prompts`, `grok-1` (open weights),
  `x-algorithm`, `customer-education-workshops`.
  Sources: https://github.com/orgs/xai-org/repositories ,
  https://github.com/xai-org/xai-sdk-python , https://docs.grok.com/developers/sdk/typescript
- Also supported: OpenAI SDKs pointed at base URL; Vercel AI SDK `@ai-sdk/xai` (≥4.0 Responses
  by default; 5.0 removed `xai.chat()`).
  Source: https://docs.grok.com/developers/model-capabilities/text/comparison
- Python SDK covers Collections/Files/Batch/image/video/key info via gRPC; Responses REST
  better for chatbots/REST. Source: generate-text page.

## 10. Grok for Builders `[OFFICIAL page + THIRD-PARTY launch coverage]`

- Official page: "For developers and open source maintainers building with Grok"; benefits =
  early access, Ultra subscription for everyone in program, direct line to team; Ultra includes
  Grok Build + Grok API + Grok chat/Imagine/Voice + Grok Bot + X benefits, one shared pool.
  Source: https://grok.com/builders
- `[THIRD-PARTY]` Launched 2026-12-04, rolling review, sign-in required to apply; Ultra lists
  $200/mo or $2,000/yr (50× Plus usage). No published criteria, capacity, duration, country
  eligibility, or whether API usage is covered. Form reportedly asks name/email/X/GitHub/work
  links + category (Builder/Creator, OSS Maintainer, Team/Company).
  Sources: https://i10x.ai/news/grok-for-builders-free-ultra-vs-claude-codex-open-source-programs ,
  https://news.sulat.com/2026/12/05/grok-for-builders/ , https://plusplusjeff.com/blog/grok-for-builders
- `[UNVERIFIED]` acceptance odds/timeline — never promise; LensBench value must stand alone.

## 11. Notable Grok-related open-source projects `[THIRD-PARTY]`

Small/new ecosystem; several Dec-2026 eval tools (likely Builders-motivated) — differentiation
matters more than feature count:
- **murcii1/grokbench** (MIT, created 2026-12-07): Grok-specific latency/deterministic grading/
  200k-context cost workbench, browser studio + zero-dep Node CLI, TTFT/ITL percentiles,
  server-tool dispatch tests, regional/batch cost planner. Closest direct competitor.
  https://github.com/murcii1/grokbench
- **rohitm16/groundCheck** (MIT, 2026-12-11): grounding/citation-audit eval, 20-case Grok pilot,
  deterministic screening + human verification, client-side. https://github.com/rohitm16/groundCheck
- **wr3never/saintbench-science** (2026-12-18): auditable scientific-reasoning benchmark for
  Grok, evidence selection + uncertainty calibration, stdlib Python. https://github.com/wr3never/saintbench-science
- **Gummadianand27/Hybrid-SLM-LLM-Router**: local Qwen + Grok 4.6 (OpenRouter) cascade,
  cost/accuracy harness. https://github.com/Gummadianand27/Hybrid-SLM-LLM-Router
- **bigsk1/xai-api**: community Responses API guide/proxy with native agentic tools.
  https://github.com/bigsk1/xai-api/blob/HEAD/docs/responses_api.md
- General eval landscape (promptfoo, Langfuse, Inspect AI, etc.) — see `competitor-research.md`.

## 12. Gaps LensBench can fill (derived, not official claims)

1. **Responses API native mode** with `store:false`, encrypted-reasoning-safe history replay,
   raw event capture, TTFT split (reasoning vs text) — most tools still Chat-Completions-shaped.
2. **Search/citation evaluation**: run `web_search`/`x_search` cases, verify `url_citation`
   presence, domain allowlist compliance, citation-to-claim support (manual + deterministic
   checks), freshness probes — official docs give mechanics, no eval harness.
3. **Tool-calling eval in isolated mock environment**: schema-conformance of arguments,
   tool-choice accuracy, parallel-call handling, error-recovery loops, permission-boundary
   (refuse/ask) cases — with zero real side effects.
4. **Cost truthfulness**: 200k pricing cliff, cached-token accounting, tool invocation fees,
   regional premium — pre-run cost estimate + post-run reconciliation from usage fields; N/A
   when usage absent. (grokbench overlaps; differentiate via multi-provider + reports.)
5. **Regression lab**: pinned model ids vs `-latest` alias drift detection, parameter-set
   comparison (reasoning effort × temperature), repeated-run variance (p50/p95, pass-rate CI),
   structured failure taxonomy incl. 429 `slow_down` vs quota vs capacity.
6. **Structured-output reliability**: schema-feature matrix (enforced vs accepted-not-enforced
   keywords) as test cases; partial-JSON streaming validation.
7. **Developer feedback reports**: reproducible bundle (request shape sans key, model id
   requested/returned, requestId, error type/code/param, timestamps) exportable MD/JSON/CSV —
   ready to attach to Builders feedback channel, never auto-sent.
8. **Multi-provider fairness**: same suite across Grok/OpenAI/OpenRouter/Ollama with
   provider-specific shape adapters isolated in one module; demo mode clearly SIMULATED.

## 13. Source list (≥12 substantive)

Official: docs.grok.com generate-text, comparison/migration, tools overview, web-search,
function-calling, structured-outputs, models, grok-4-7, rate-limits, debugging, release-notes,
SDK typescript + responses + tools + structured-outputs + configuration, chat-completions
reference, grok.com/builders, github.com/orgs/xai-org/repositories, xai-org/xai-sdk-python.
Third-party: You.com Grok web-search guide, FreakyJolly search-tools guide, grokmag Grok API
overview, i10x + Sulat + plusplusjeff Builders coverage, murcii1/grokbench,
rohitm16/groundCheck, wr3never/saintbench-science. Full URLs inline above.

**Open verification items before coding against them:** Responses usage field names; exact
error envelope; `temperature`/`max_output_tokens` field names on Responses; x_search/code
execution option fields; full current model list/prices (use `GET /v1/models`); api.x.ai alias
longevity; store-default discrepancy between guides. All resolvable with one free/cheap live
key session or the REST reference pages — until then, code defensively and label NOT_TESTED.
