# Grok for Builders & Grok API — research notes

Accessed: 2026-12-23. Public web sources only. Every claim below cites the page it came from;
anything not stated on an opened official page is marked UNKNOWN. Note: official docs now brand
the operator as "SpaceXSI" and live at docs.grok.com (docs.x.ai URLs still resolve).

## 1. Grok for Builders

Source: https://grok.com/builders (opened 2026-12-23)

What the page actually says:

- Heading "Grok for Builders" / "Grok Builders", described as: "For developers and open source
  maintainers building with Grok".
- Program benefits listed:
  - **Early access to new features** — "Try new models and features before they launch, and help
    shape them with your feedback."
  - **Ultra subscription** — "Everyone in the program gets Ultra to build with Grok."
  - **A direct line to the team** — "Bring your questions and feedback straight to the people
    building Grok."
- "Included with Ultra" — "Everything you need to build, under one account with one shared usage
  pool":
  - **Grok Build** — "A coding agent across your editor, terminal, and cloud agents."
  - **Grok API** — "API access to Grok models for text, code, images, video, and voice."
  - **Grok** — "Chat, image and video, and Voice for research, assets, and prototypes."
  - **Grok Bot** — "An SI that lives on its own computer and does real work for you."
  - **X** — "Benefits on X, where you share what you build."
- Page metadata: "Grok is an AI-powered assistant built by SpaceXSI." Price shown: 0 USD.

NOT stated on the fetched page text (UNKNOWN): application form/URL, eligibility criteria,
selection criteria, deadlines, cohort size, whether a public GitHub project is required or
weighted, what "Ultra" normally costs, usage-pool limits, program duration/renewal. The fetched
text contained no apply button or requirements section; whether interactive elements exist that
text extraction missed is UNKNOWN.

Implication for an applicant project (inference, not a stated criterion): the page targets
developers/open-source maintainers building with Grok, and the stated exchange is early access +
feedback to the team — a project that actually uses/tests the Grok API and produces structured
feedback fits the described audience. This is not a published selection rule.

## 2. Grok API (official docs)

### Base URL & authentication

- Default base URL: `https://api.x.ai/v1` (TypeScript SDK `baseURL` default).
  Source: https://docs.grok.com/developers/sdk/typescript/configuration
- One official streaming example instead uses `base_url="https://api.grok.com/v1"` with the OpenAI
  Python SDK. Whether the two hosts are equivalent aliases is UNKNOWN from opened pages.
  Source: https://docs.grok.com/developers/model-capabilities/text/streaming
- Auth: API key created in the console (console.x.ai → API Keys page) after signing up and loading
  credits; stored as env var `XAI_API_KEY` (TS SDK also accepts `GROK_API_KEY`, `XAI_API_KEY`
  takes precedence); sent in the `Authorization` header.
  Sources: https://docs.x.ai/developers/quickstart ;
  https://docs.grok.com/developers/sdk/typescript/configuration
- The exact header scheme string (e.g. `Bearer <key>`) was not shown verbatim on the official
  pages opened (key values were redacted in extraction) — UNKNOWN from official pages opened;
  third-party guides consistently describe `Authorization: Bearer $XAI_API_KEY` (unverified here).
- Credits: quickstart says sign up at console.x.ai "then load it with credits to start using the
  API" — i.e. prepaid credits required; free tier / trial credit amount: UNKNOWN.
  Source: https://docs.x.ai/developers/quickstart

### Endpoints

- Responses API is "the preferred endpoint for text generation"; Chat Completions is a "legacy
  endpoint". Source: https://docs.grok.com/developers/model-capabilities/text/streaming
- Chat Completions: `POST /v1/chat/completions` — "Create a chat response from text/image chat
  prompts." Deferred variant: `deferred: true` returns a `request_id`, fetched via
  `GET /v1/chat/deferred-completion/{request_id}`.
  Source: https://docs.grok.com/developers/rest-api-reference/inference/chat-completions
- Responses: `client.responses.create({ model, input, stream })` in SDK examples; REST path
  `/v1/responses` referenced in docs text (e.g. `prompt_cache_key` "same as on `/v1/responses`").
  Sources: https://docs.x.ai/developers/quickstart ;
  https://docs.grok.com/developers/rest-api-reference/inference/chat-completions

### Chat Completions parameters (official reference)

Source: https://docs.grok.com/developers/rest-api-reference/inference/chat-completions
(page updated 2026-10-20)

- `model` (string), `messages` (array) — core fields. Model names obtainable from
  https://docs.x.ai/docs/models or the console.
- `temperature`: default 1, min 0, max 2; "Values above 1 are sampled at 1."
- `top_p`: default 0.95, (0, 1]; values above model default 0.95 sampled at 0.95.
- `max_completion_tokens`: caps visible output tokens only (not reasoning/function-call tokens);
  defaults to 128,000 when unset. `max_tokens` is DEPRECATED in its favor.
- `stream`: default false (see Streaming). `stream_options`: object (details not extracted).
- `reasoning_effort`: constrains reasoning; supported values/default depend on model.
- `response_format`: object (structured output; see below).
- `tools` / `tool_choice` / `parallel_tool_calls` (default true): function tools, max 1000.
- `n`: default 1; billed per choice. `seed`: best-effort determinism, not guaranteed.
- `frequency_penalty` / `presence_penalty`: −2..2, not supported by reasoning models
  (presence also not by `grok-3`). `stop`: up to 4 sequences, not on reasoning models.
- `logprobs` / `top_logprobs` (0–8): not supported by `grok-4.20` and newer (silently ignored).
- Also: `guidelines`, `logit_bias` (marked Unsupported), `prompt_cache_key`,
  `safety_identifier`, `search_parameters`, `service_tier` (`default` | `priority` | `fast`),
  `user`, `web_search_options`.
- Response fields: `id`, `object` = `"chat.completion"`, `created` (Unix ts), `model`,
  `choices` (length = `n`), `service_tier`.

### Streaming (SSE)

Source: https://docs.grok.com/developers/model-capabilities/text/streaming (updated 2026-12-16)

- SSE supported by all text-output models; not by image-generation models. Enable with
  `"stream": true`. Docs advise manually overriding request timeout for reasoning models.
- Responses API stream: each event is an SSE frame with `event:` line + `data:` JSON line whose
  `type` repeats the event name. Event types in order: `response.created`, `response.in_progress`,
  `response.output_item.added/.done`, `response.reasoning_summary_part.added/.done`,
  `response.reasoning_summary_text.delta/.done`, `response.content_part.added/.done`,
  `response.output_text.delta/.done`, `response.completed`. No `[DONE]` sentinel;
  `response.completed` ends the stream and carries the full response incl. `usage`.
- Chat Completions stream: frames are `chat.completion.chunk` objects; `choices[0].delta` carries
  `reasoning_content` while thinking, then `content`; stream ends with literal `data: [DONE]`.
  Also stated in the REST reference: "Tokens will be sent as data-only server-sent events… with
  the stream terminated by a `data: [DONE]` message."
  (https://docs.grok.com/developers/rest-api-reference/inference/chat-completions)

### Usage / token fields

Source: https://docs.grok.com/developers/model-capabilities/text/streaming (example payloads)

- Responses API `usage`: `input_tokens`, `input_tokens_details.cached_tokens`, `output_tokens`,
  `output_tokens_details.reasoning_tokens`, `total_tokens`, `cost_in_usd_ticks`.
- Chat Completions chunk `usage`: `prompt_tokens`, `completion_tokens`, `total_tokens`,
  `prompt_tokens_details` (`text_tokens`, `audio_tokens`, `image_tokens`, `cached_tokens`);
  chunks also carry `system_fingerprint`.

### Models & pricing (official models page)

Source: https://docs.x.ai/docs/models (updated 2026-12-07)

- Flagship text/code model: **Grok 4.7**, id `grok-4.7`, 500k-token context, configurable
  reasoning, knowledge cutoff May 2026. Pricing: **$2.00 / 1M input tokens, $6.00 / 1M output
  tokens**. Page recommends Grok 4.7 for code and chat ("For everything else… use Grok 4.7").
- Image: "Image 2.0" (SDK example model id `grok-imagine-image-2.0`, from quickstart);
  image pricing "starting at $0.02 / image" (1K/2K). Video: "Video 1.5", "starting at
  $0.02 / sec" (480p/720p/1080p). Voice API: STS $0.08/min, TTS $15.00/1M chars,
  STT batch $0.10/hour, STT streaming $0.20/hour.
- Other language-model ids appear on the official rate-limits page (below): `grok-4.20-0309-reasoning`,
  `grok-4.20-0309-non-reasoning`, `grok-4.20-multi-agent-0309`, `grok-4.3`, `grok-4.5`,
  `grok-4.6`, `grok-4.7`; image `grok-imagine-image`, `grok-imagine-image-2.0`; video
  `grok-imagine-video`, `grok-imagine-video-1.5`, `grok-imagine-video-1.5-lite`; voice
  `grok-voice-3.0`. Per-model pricing/context for these (other than grok-4.7) was not on the
  opened models-page text — UNKNOWN.
- Aliases: `<modelname>` → latest stable, `<modelname>-latest` → latest,
  `<modelname>-<date>` → pinned release. (docs.x.ai/docs/models)
- Chat notes: no role-order limitation (`system`/`user`/`assistant` in any sequence); no realtime
  knowledge without server-side search tools (Web Search / X Search). (docs.x.ai/docs/models)

### Structured outputs / JSON mode

Source: https://docs.grok.com/developers/model-capabilities/text/structured-outputs

- Supported. "When using supported schema features, the response is *guaranteed* to match your
  schema."
- Primary method: Responses API `text.format` =
  `{"type": "json_schema", "name": "...", "schema": {...}}`; also `{"type": "json_object"}` for
  any well-formed JSON, `{"type": "text"}` (default) for free-form text.
- Second method: tool calling — tool-call arguments always strictly conform to the tool's input
  JSON Schema (`strict` implicitly always true).
- Chat Completions exposes a `response_format` object parameter (REST reference); its exact
  sub-shape was not detailed on the opened pages — UNKNOWN beyond existence.
- Schema support: practical subset of JSON Schema; Draft 2020-12 best, Draft-07 accepted.
  Enforced: `type`, `enum`, `const`, `anyOf`/`oneOf`/`allOf`, `$ref`/`$defs` (incl. recursive),
  string `minLength`/`maxLength`/`pattern`/`format` (listed formats: date, time, date-time,
  duration, email, hostname, ipv4, ipv6, uuid, uri, uri-reference, uri-template, json-pointer,
  relative-json-pointer; syntax-only checks), numeric bounds (not `multipleOf`), object
  `properties`/`required`/`additionalProperties`/`patternProperties`/`propertyNames`/
  `unevaluatedProperties`/`minProperties`/`maxProperties`, array `items`/`prefixItems`/
  `unevaluatedItems`/`minItems`/`maxItems`. Accepted but not enforced: `not`, `if/then/else`,
  external-URL `$ref`, other `format` values, `multipleOf`, `dependentRequired`,
  `dependentSchemas`, `uniqueItems`, `contains`, `minContains`, `maxContains`.
- `additionalProperties` defaults to `false` for objects declaring `properties`.
- Certain schema shapes return HTTP 400 (empty `enum`/`anyOf`/`oneOf`/`allOf`, `false` property
  schemas, `items` as array, invalid/unsupported `pattern`, nullable or non-object tool
  `parameters` root, etc.). `pattern` supports a subset of ECMA-262 regex (no backreferences,
  Unicode property escapes, or word boundaries).
- Schemas can be authored with Pydantic or Zod. Combinable with server-side tools (web/X search,
  code execution) and function calling.

### Rate limits

Source: https://docs.grok.com/developers/rate-limits (updated 2026-12-16)

- Per-team, per-model limits: requests per second (RPS) and tokens per minute (TPM).
  RPS derived as RPM/48, minimum 2. Exceeding returns HTTP 429; honor `retry-after`, use
  exponential backoff. Ramp limits can 429 (`"code": "slow_down"`) after sudden usage spikes even
  under RPS/TPM.
- Tiers by cumulative API spend since 2026-01-01: Tier 0 $0 (default), Tier 1 $50, Tier 2 $250,
  Tier 3 $1,000, Tier 4 $5,000, Enterprise on request. Tiers never downgrade.
- Example Tier 0 limits: `grok-4.5`/`grok-4.6`/`grok-4.7` 150 RPS / 50M TPM;
  `grok-4.3` and `grok-4.20-0309-*` 37 RPS / 10M TPM; `grok-4.20-multi-agent-0309`
  9 RPS / 2.5M TPM; image models 6 RPS; video models 10 RPS. (Full per-tier table on the page.)
- All tokens count toward TPM: prompt, completion, reasoning, and cached prompt tokens.

### SDKs

- TypeScript: official `@grok/sdk` (`npm install @grok/sdk`), typed ESM client for Node.js;
  `new Grok()` reads `XAI_API_KEY`/`GROK_API_KEY`; `dangerouslyAllowBrowser` defaults false
  (browser use opt-in — keys should not ship to browsers).
  Sources: https://docs.x.ai/developers/quickstart ;
  https://docs.grok.com/developers/sdk/typescript/configuration
- OpenAI SDK compatibility: official streaming example uses the OpenAI Python SDK pointed at the
  Grok base URL for Chat Completions. Source:
  https://docs.grok.com/developers/model-capabilities/text/streaming
- Official Python SDK package name: not shown on official pages opened (quickstart extraction
  showed only the TypeScript tab) — UNKNOWN from official sources here; third-party guides name
  `xai-sdk` (unverified).

## 3. Unknowns / to verify before relying

- Builders: application process, criteria, deadlines, Ultra value/limits — UNKNOWN.
- Exact `Authorization` header scheme verbatim from official docs — UNKNOWN (Bearer per
  third parties).
- `api.x.ai/v1` vs `api.grok.com/v1` equivalence — UNKNOWN.
- Free credits/trial for new API accounts — UNKNOWN (quickstart implies prepaid credits required).
- Per-model pricing/context for models other than grok-4.7 — UNKNOWN from opened pages.
- Chat Completions `response_format` exact sub-shape — UNKNOWN beyond parameter existence.
- Official Python SDK package name — UNKNOWN from opened official pages.
