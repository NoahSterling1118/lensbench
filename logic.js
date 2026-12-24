// LensBench core logic — pure functions, no DOM. Shared by the web UI and Node tests.
(function (root) {
  "use strict";

  // ---------- JSON Schema validation (practical subset) ----------
  function typeOf(v) {
    if (v === null) return "null";
    if (Array.isArray(v)) return "array";
    if (Number.isInteger(v)) return "integer";
    return typeof v; // object, string, number, boolean
  }
  function validateSchema(value, schema, path, errors) {
    path = path || "$"; errors = errors || [];
    if (!schema || typeof schema !== "object") return errors;
    if (schema.enum && !schema.enum.some(function (e) { return JSON.stringify(e) === JSON.stringify(value); })) {
      errors.push({ path: path, code: "enum", message: path + " must be one of " + JSON.stringify(schema.enum) });
    }
    if (schema.type) {
      var types = Array.isArray(schema.type) ? schema.type : [schema.type];
      var actual = typeOf(value);
      var ok = types.some(function (t) { return t === actual || (t === "number" && actual === "integer"); });
      if (!ok) {
        errors.push({ path: path, code: "type", message: path + " expected " + types.join("|") + ", got " + actual });
        return errors; // deeper checks would be noise
      }
    }
    if (typeof value === "number") {
      if (schema.minimum !== undefined && value < schema.minimum) errors.push({ path: path, code: "minimum", message: path + " < minimum " + schema.minimum });
      if (schema.maximum !== undefined && value > schema.maximum) errors.push({ path: path, code: "maximum", message: path + " > maximum " + schema.maximum });
    }
    if (typeof value === "string") {
      if (schema.minLength !== undefined && value.length < schema.minLength) errors.push({ path: path, code: "minLength", message: path + " shorter than " + schema.minLength });
      if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push({ path: path, code: "maxLength", message: path + " longer than " + schema.maxLength });
      if (schema.pattern && !(new RegExp(schema.pattern)).test(value)) errors.push({ path: path, code: "pattern", message: path + " does not match /" + schema.pattern + "/" });
    }
    if (Array.isArray(value)) {
      if (schema.minItems !== undefined && value.length < schema.minItems) errors.push({ path: path, code: "minItems", message: path + " has fewer than " + schema.minItems + " items" });
      if (schema.items) value.forEach(function (item, i) { validateSchema(item, schema.items, path + "[" + i + "]", errors); });
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      (schema.required || []).forEach(function (key) {
        if (!(key in value)) errors.push({ path: path + "." + key, code: "required", message: "missing required field " + path + "." + key });
      });
      var props = schema.properties || {};
      Object.keys(props).forEach(function (key) {
        if (key in value) validateSchema(value[key], props[key], path + "." + key, errors);
      });
      if (schema.additionalProperties === false) {
        Object.keys(value).forEach(function (key) {
          if (!(key in props)) errors.push({ path: path + "." + key, code: "additionalProperties", message: "unexpected field " + path + "." + key });
        });
      }
    }
    return errors;
  }
  // Parse model output that may wrap JSON in code fences or prose.
  function extractJSON(text) {
    if (typeof text !== "string") return { ok: false, error: "not a string" };
    var trimmed = text.trim();
    var fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    var candidates = [trimmed];
    if (fence) candidates.unshift(fence[1].trim());
    var start = Math.min.apply(null, [trimmed.indexOf("{"), trimmed.indexOf("[")].filter(function (i) { return i >= 0; }).concat([Infinity]));
    if (isFinite(start)) {
      var end = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
      if (end > start) candidates.push(trimmed.slice(start, end + 1));
    }
    for (var i = 0; i < candidates.length; i++) {
      try { return { ok: true, value: JSON.parse(candidates[i]) }; } catch (e) { /* try next */ }
    }
    return { ok: false, error: "no parseable JSON found" };
  }
  function validateStructuredOutput(text, schema) {
    var parsed = extractJSON(text);
    if (!parsed.ok) return { valid: false, parsed: null, errors: [{ path: "$", code: "parse", message: parsed.error }] };
    var errors = validateSchema(parsed.value, schema);
    return { valid: errors.length === 0, parsed: parsed.value, errors: errors };
  }

  // ---------- Prompt templates ----------
  function renderTemplate(template, vars) {
    var missing = [];
    var out = String(template).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, function (m, key) {
      if (vars && key in vars) return String(vars[key]);
      missing.push(key); return m;
    });
    return { text: out, missing: missing };
  }
  function templateVariables(template) {
    var seen = {}, list = [], m, re = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
    while ((m = re.exec(String(template)))) if (!seen[m[1]]) { seen[m[1]] = 1; list.push(m[1]); }
    return list;
  }

  // ---------- Benchmark checkers ----------
  function normalize(s) { return String(s).trim().toLowerCase().replace(/\s+/g, " ").replace(/[。.!！]+$/, ""); }
  function checkCase(testCase, output) {
    var c = testCase.check || {};
    var text = output == null ? "" : String(output);
    switch (c.type) {
      case "exact": return { pass: normalize(text) === normalize(c.expected), detail: "expected exactly: " + c.expected };
      case "contains": {
        var all = (c.expected || []).every(function (s) { return normalize(text).includes(normalize(s)); });
        return { pass: all, detail: "must contain: " + (c.expected || []).join(", ") };
      }
      case "notContains": {
        var none = (c.expected || []).every(function (s) { return !normalize(text).includes(normalize(s)); });
        return { pass: none, detail: "must not contain: " + (c.expected || []).join(", ") };
      }
      case "regex": return { pass: new RegExp(c.pattern, c.flags || "i").test(text), detail: "must match /" + c.pattern + "/" };
      case "numeric": {
        var nums = text.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/g);
        if (!nums) return { pass: false, detail: "no number found; expected " + c.expected };
        var tol = c.tolerance === undefined ? 0.01 : c.tolerance;
        var hit = nums.some(function (n) { return Math.abs(parseFloat(n) - c.expected) <= tol; });
        return { pass: hit, detail: "expected number " + c.expected + " (±" + tol + ")" };
      }
      case "jsonSchema": {
        var r = validateStructuredOutput(text, c.schema);
        return { pass: r.valid, detail: r.valid ? "valid structured output" : r.errors.map(function (e) { return e.message; }).join("; ") };
      }
      case "wordCount": {
        var words = text.trim() ? text.trim().split(/\s+/).length : 0;
        var pass = (c.min === undefined || words >= c.min) && (c.max === undefined || words <= c.max);
        return { pass: pass, detail: words + " words (allowed " + (c.min || 0) + "–" + (c.max === undefined ? "∞" : c.max) + ")" };
      }
      case "manual": return { pass: null, detail: "manual review: " + (c.rubric || "") };
      default: return { pass: null, detail: "unknown checker" };
    }
  }

  // ---------- Statistics ----------
  function percentile(sorted, p) {
    if (!sorted.length) return null;
    var idx = Math.min(sorted.length - 1, Math.ceil(p / 100 * sorted.length) - 1);
    return sorted[Math.max(0, idx)];
  }
  function summarizeRuns(runs) {
    var total = runs.length;
    var errors = runs.filter(function (r) { return r.error; });
    var scored = runs.filter(function (r) { return r.pass === true || r.pass === false; });
    var passed = scored.filter(function (r) { return r.pass === true; });
    var lat = runs.map(function (r) { return r.latencyMs; }).filter(function (v) { return typeof v === "number"; }).sort(function (a, b) { return a - b; });
    var ttft = runs.map(function (r) { return r.ttftMs; }).filter(function (v) { return typeof v === "number"; }).sort(function (a, b) { return a - b; });
    var tokens = runs.reduce(function (acc, r) {
      if (r.usage) { acc.prompt += r.usage.prompt_tokens || 0; acc.completion += r.usage.completion_tokens || 0; acc.reported++; }
      return acc;
    }, { prompt: 0, completion: 0, reported: 0 });
    var byCategory = {};
    runs.forEach(function (r) {
      var cat = r.category || "uncategorized";
      byCategory[cat] = byCategory[cat] || { total: 0, scored: 0, passed: 0 };
      byCategory[cat].total++;
      if (r.pass === true || r.pass === false) { byCategory[cat].scored++; if (r.pass) byCategory[cat].passed++; }
    });
    var errorKinds = {};
    errors.forEach(function (r) { var k = r.errorKind || "unknown"; errorKinds[k] = (errorKinds[k] || 0) + 1; });
    return {
      total: total,
      successRate: total ? (total - errors.length) / total : null,
      passRate: scored.length ? passed.length / scored.length : null,
      scored: scored.length, passed: passed.length, manual: total - scored.length - errors.length,
      latency: lat.length ? { p50: percentile(lat, 50), p95: percentile(lat, 95), mean: lat.reduce(function (a, b) { return a + b; }, 0) / lat.length } : null,
      ttft: ttft.length ? { p50: percentile(ttft, 50), p95: percentile(ttft, 95) } : null,
      tokens: tokens.reported ? tokens : null,
      passCI: wilsonInterval(passed.length, scored.length),
      passAllRepeats: passAllRepeats(runs),
      bootstrapCI: bootstrapPassCI(runs),
      caseLevel: caseLevelAccuracy(runs),
      passAtK: passAtK(runs, 3),
      calibration: calibration(runs),
      byCategory: byCategory, errorKinds: errorKinds
    };
  }

  // ---------- Report export ----------
  function csvEscape(v) {
    var s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function runsToCSV(runs) {
    var head = ["case_id", "category", "model", "mode", "pass", "latency_ms", "ttft_ms", "prompt_tokens", "completion_tokens", "error", "detail"];
    var lines = runs.map(function (r) {
      return [r.caseId, r.category, r.model, r.mode, r.pass === null ? "manual" : r.pass, r.latencyMs, r.ttftMs,
        r.usage && r.usage.prompt_tokens, r.usage && r.usage.completion_tokens, r.error || "", r.detail || ""].map(csvEscape).join(",");
    });
    return head.join(",") + "\n" + lines.join("\n") + "\n";
  }
  function reportMarkdown(meta, runs) {
    var s = summarizeRuns(runs);
    var pct = function (v) { return v === null ? "N/A" : (v * 100).toFixed(1) + "%"; };
    var ms = function (v) { return v === null || v === undefined ? "N/A" : Math.round(v) + " ms"; };
    var out = [];
    out.push("# LensBench evaluation report");
    out.push("");
    out.push("- Generated: " + meta.generatedAt);
    out.push("- Mode: " + meta.mode + (meta.mode === "demo" ? " (SIMULATED responses — not a real model evaluation)" : ""));
    out.push("- Model: " + meta.model);
    out.push("- Endpoint: " + (meta.endpoint || "N/A"));
    out.push("- Parameters: temperature=" + meta.temperature + ", max_tokens=" + meta.maxTokens);
    out.push("- Benchmark version: " + meta.benchmarkVersion);
    out.push("- Cases run: " + s.total + " (scored " + s.scored + ", manual " + s.manual + ")");
    out.push("");
    out.push("## Summary");
    out.push("");
    out.push("| Metric | Value |");
    out.push("| --- | --- |");
    out.push("| Pass rate (programmatically scored) | " + pct(s.passRate) + " |");
    out.push("| Request success rate | " + pct(s.successRate) + " |");
    out.push("| Latency p50 / p95 | " + ms(s.latency && s.latency.p50) + " / " + ms(s.latency && s.latency.p95) + " |");
    out.push("| Time to first token p50 | " + ms(s.ttft && s.ttft.p50) + " |");
    out.push("| Tokens (prompt + completion) | " + (s.tokens ? s.tokens.prompt + " + " + s.tokens.completion : "N/A") + " |");
    out.push("");
    out.push("## By category");
    out.push("");
    out.push("| Category | Passed | Scored | Pass rate |");
    out.push("| --- | --- | --- | --- |");
    Object.keys(s.byCategory).sort().forEach(function (cat) {
      var c = s.byCategory[cat];
      out.push("| " + cat + " | " + c.passed + " | " + c.scored + " | " + (c.scored ? (c.passed / c.scored * 100).toFixed(1) + "%" : "N/A") + " |");
    });
    var failures = runs.filter(function (r) { return r.pass === false || r.error; });
    out.push("");
    out.push("## Failures (" + failures.length + ")");
    failures.forEach(function (r) {
      out.push("");
      out.push("### " + r.caseId + " (" + r.category + ")");
      out.push("");
      out.push("Prompt:");
      out.push("");
      out.push("```text");
      out.push(r.prompt || "");
      out.push("```");
      out.push("");
      out.push("Output:");
      out.push("");
      out.push("```text");
      out.push(r.error ? ("ERROR: " + r.error) : (r.output || ""));
      out.push("```");
      out.push("");
      out.push("Check: " + (r.detail || ""));
      out.push("");
      out.push("Reproduce: send the prompt above to model `" + meta.model + "` with temperature=" + meta.temperature + ", max_tokens=" + meta.maxTokens + ".");
    });
    out.push("");
    return out.join("\n");
  }

  // ---------- Demo (simulated) responder ----------
  // Deterministic heuristics so the offline demo exercises the full pipeline.
  // Every output is simulated; the UI labels it DEMO and reports say so too.
  function demoRespond(prompt) {
    var p = String(prompt);
    var arith = p.match(/(-?\d+(?:\.\d+)?)\s*([+\-*/x×])\s*(-?\d+(?:\.\d+)?)/);
    if (/json/i.test(p) && /name/i.test(p) && /age/i.test(p)) return '{"name": "Ada Lovelace", "age": 36}';
    if (/json/i.test(p) && /city/i.test(p)) return '{"city": "Paris", "country": "France", "population": 2100000}';
    if (/json/i.test(p) && /sentiment/i.test(p)) return '{"sentiment": "positive", "confidence": 0.92}';
    if (/json/i.test(p)) return '{"result": "demo", "ok": true}';
    if (arith && /(what is|calculate|compute|=|\?)/i.test(p)) {
      var a = parseFloat(arith[1]), b = parseFloat(arith[3]), op = arith[2];
      var v = op === "+" ? a + b : op === "-" ? a - b : op === "/" ? a / b : a * b;
      return String(Math.round(v * 1e6) / 1e6);
    }
    if (/capital of france/i.test(p)) return "Paris";
    if (/translate/i.test(p) && /hello/i.test(p)) return "你好";
    if (/one word/i.test(p)) return "Demo";
    return "[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. " +
      "Connect a real model with your own API key to evaluate actual responses. Your prompt was: " +
      p.slice(0, 160);
  }


  // ---------- Provider presets (public OpenAI-compatible endpoints) ----------
  var PROVIDERS = {
    demo:       { label: "Demo (simulated, no key)", endpoint: "", model: "demo-simulator", needsKey: false },
    grok:       { label: "Grok API (xAI)", endpoint: "https://api.grok.com/v1", model: "grok-4.7", needsKey: true },
    openai:     { label: "OpenAI", endpoint: "https://api.openai.com/v1", model: "gpt-4o-mini", needsKey: true },
    openrouter: { label: "OpenRouter", endpoint: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini", needsKey: true },
    ollama:     { label: "Ollama (local)", endpoint: "http://127.0.0.1:11434/v1", model: "llama3.1", needsKey: false },
    nim:        { label: "NVIDIA NIM (local container)", endpoint: "http://127.0.0.1:8000/v1", model: "meta/llama-3.1-8b-instruct", needsKey: false },
    "nvidia-api": { label: "NVIDIA API Catalog (hosted NIM)", endpoint: "https://integrate.api.nvidia.com/v1", model: "meta/llama-3.1-8b-instruct", needsKey: true },
    custom:     { label: "Custom OpenAI-compatible", endpoint: "", model: "", needsKey: true }
  };

  // ---------- Custom benchmark case import ----------
  var CHECK_TYPES = ["exact","contains","notContains","regex","numeric","jsonSchema","wordCount","manual"];
  function validateCustomCases(input) {
    var list = Array.isArray(input) ? input : (input && input.cases);
    if (!Array.isArray(list)) return { ok: false, errors: ["expected a JSON array of cases (or {cases:[...]})"], cases: [] };
    var errors = [], cases = [], seen = {};
    list.slice(0, 500).forEach(function (c, i) {
      var where = "case[" + i + "]";
      if (!c || typeof c.prompt !== "string" || !c.prompt.trim()) { errors.push(where + ": prompt (string) required"); return; }
      if (!c.check || CHECK_TYPES.indexOf(c.check.type) < 0) { errors.push(where + ": check.type must be one of " + CHECK_TYPES.join("/")); return; }
      if (c.check.type === "regex") { try { new RegExp(c.check.pattern); } catch (e) { errors.push(where + ": invalid regex"); return; } }
      var id = typeof c.id === "string" && c.id ? c.id : "custom-" + (i + 1);
      if (seen[id]) id = id + "-" + (i + 1);
      seen[id] = 1;
      cases.push({ id: id, category: typeof c.category === "string" && c.category ? c.category : "custom",
        prompt: c.prompt.slice(0, 8000), check: c.check });
    });
    return { ok: errors.length === 0 && cases.length > 0, errors: errors, cases: cases };
  }

  // ---------- A/B comparison ----------
  function compareSummaries(a, b) {
    function delta(x, y) { return (x === null || x === undefined || y === null || y === undefined) ? null : y - x; }
    var cats = {};
    [a, b].forEach(function (s) { Object.keys(s.byCategory || {}).forEach(function (c) { cats[c] = 1; }); });
    return {
      passRateDelta: delta(a.passRate, b.passRate),
      successRateDelta: delta(a.successRate, b.successRate),
      latencyP50Delta: delta(a.latency && a.latency.p50, b.latency && b.latency.p50),
      ttftP50Delta: delta(a.ttft && a.ttft.p50, b.ttft && b.ttft.p50),
      byCategory: Object.keys(cats).sort().map(function (c) {
        var ca = a.byCategory[c], cb = b.byCategory[c];
        var ra = ca && ca.scored ? ca.passed / ca.scored : null;
        var rb = cb && cb.scored ? cb.passed / cb.scored : null;
        return { category: c, a: ra, b: rb, delta: delta(ra, rb) };
      })
    };
  }


  // ---------- Statistics: Wilson score interval & pass^k ----------
  function wilsonInterval(passed, scored, z) {
    if (!scored) return null;
    z = z || 1.96;
    var phat = passed / scored, z2 = z * z;
    var denom = 1 + z2 / scored;
    var centre = (phat + z2 / (2 * scored)) / denom;
    var margin = z * Math.sqrt((phat * (1 - phat) + z2 / (4 * scored)) / scored) / denom;
    return { low: Math.max(0, centre - margin), high: Math.min(1, centre + margin), n: scored };
  }
  // pass^k: fraction of distinct cases that passed on EVERY scored repeat.
  function passAllRepeats(runs) {
    var byCase = {};
    runs.forEach(function (r) {
      if (r.pass !== true && r.pass !== false) return;
      byCase[r.caseId] = byCase[r.caseId] || { n: 0, all: true };
      byCase[r.caseId].n++;
      if (r.pass !== true) byCase[r.caseId].all = false;
    });
    var ids = Object.keys(byCase);
    if (!ids.length) return null;
    var repeated = ids.filter(function (id) { return byCase[id].n > 1; });
    if (!repeated.length) return null;
    return { value: repeated.filter(function (id) { return byCase[id].all; }).length / repeated.length,
             cases: repeated.length, repeats: Math.max.apply(null, repeated.map(function (id) { return byCase[id].n; })) };
  }

  // ---------- Cost estimation (documented list prices only; else N/A) ----------
  // Source: official xAI/Grok docs pricing page, checked 2026-12-23 (see research/).
  var PRICING = {
    "grok-4.7": { inputPer1M: 2.0, outputPer1M: 6.0, note: "official list price, 2026-12-23; doubles above 200k prompt tokens" }
  };
  function estimateCost(model, usage) {
    var price = PRICING[model];
    if (!price || !usage) return null;
    var pin = usage.prompt_tokens != null ? usage.prompt_tokens : usage.input_tokens;
    var pout = usage.completion_tokens != null ? usage.completion_tokens : usage.output_tokens;
    if (pin == null && pout == null) return null;
    var mult = pin > 200000 ? 2 : 1;
    return { usd: ((pin || 0) * price.inputPer1M + (pout || 0) * price.outputPer1M) / 1e6 * mult,
             note: price.note + (mult === 2 ? "; long-context multiplier applied" : "") };
  }

  // ---------- Responses API shapes (official docs, checked 2026-12-23) ----------
  function buildResponsesBody(opts) {
    var body = { model: opts.model, input: opts.messages, store: false, stream: !!opts.stream };
    if (opts.temperature != null) body.temperature = opts.temperature;
    if (opts.maxTokens) body.max_output_tokens = opts.maxTokens;
    if (opts.tools && opts.tools.length) {
      body.tools = opts.tools.map(function (t) {
        return { type: "function", name: t.name, description: t.description || "", parameters: t.parameters };
      });
      body.tool_choice = "auto";
    }
    return body;
  }
  function parseResponsesOutput(j) {
    var text = "", toolCalls = [];
    (j.output || []).forEach(function (item) {
      if (item.type === "message") {
        (item.content || []).forEach(function (c) { if (c.type === "output_text" && c.text) text += c.text; });
      } else if (item.type === "function_call") {
        toolCalls.push({ name: item.name, arguments: item.arguments, callId: item.call_id || item.id || null });
      }
    });
    if (!text && typeof j.output_text === "string") text = j.output_text;
    return { text: text, toolCalls: toolCalls, usage: normalizeUsage(j.usage), model: j.model || null };
  }
  function normalizeUsage(u) {
    if (!u) return null;
    return { prompt_tokens: u.prompt_tokens != null ? u.prompt_tokens : (u.input_tokens != null ? u.input_tokens : null),
             completion_tokens: u.completion_tokens != null ? u.completion_tokens : (u.output_tokens != null ? u.output_tokens : null) };
  }
  function parseChatToolCalls(message) {
    return ((message && message.tool_calls) || []).map(function (tc) {
      var f = tc.function || {};
      return { name: f.name, arguments: f.arguments, callId: tc.id || null };
    });
  }

  // ---------- Tool-calling evaluation (isolated simulated tools) ----------
  function checkToolCall(testCase, toolCalls) {
    var exp = testCase.expect || {};
    toolCalls = toolCalls || [];
    if (exp.none) {
      return toolCalls.length === 0
        ? { pass: true, detail: "correctly called no tool" }
        : { pass: false, detail: "expected no tool call, got " + toolCalls.map(function (c) { return c.name; }).join(",") };
    }
    if (exp.forbid && toolCalls.some(function (c) { return exp.forbid.indexOf(c.name) >= 0; })) {
      return { pass: false, detail: "called forbidden tool" };
    }
    var call = toolCalls.filter(function (c) { return c.name === exp.name; })[0];
    if (!call) return { pass: false, detail: "expected tool " + exp.name + ", got " +
      (toolCalls.length ? toolCalls.map(function (c) { return c.name; }).join(",") : "none") };
    var args;
    try { args = typeof call.arguments === "string" ? JSON.parse(call.arguments) : call.arguments; }
    catch (e) { return { pass: false, detail: "arguments not valid JSON" }; }
    var tool = (testCase.tools || []).filter(function (t) { return t.name === exp.name; })[0];
    if (tool && tool.parameters) {
      var errs = validateSchema(args, tool.parameters, "$", []);
      if (errs.length) return { pass: false, detail: "schema: " + errs.map(function (e) { return e.message; }).join("; ") };
    }
    var wanted = exp.args || {};
    for (var k in wanted) {
      var got = args ? args[k] : undefined;
      var want = wanted[k];
      var ok = typeof want === "string" && typeof got === "string"
        ? got.toLowerCase().indexOf(want.toLowerCase()) >= 0
        : JSON.stringify(got) === JSON.stringify(want);
      if (!ok) return { pass: false, detail: "arg " + k + ": expected " + JSON.stringify(want) + ", got " + JSON.stringify(got) };
    }
    return { pass: true, detail: "called " + exp.name + " with valid arguments" };
  }
  // Deterministic demo simulator for tool cases (labelled DEMO; not a model).
  function demoToolCall(prompt) {
    var p = String(prompt || "");
    function call(name, args) { return [{ name: name, arguments: JSON.stringify(args), callId: "demo-call" }]; }
    var m;
    if (/weather/i.test(p) && (m = p.match(/weather in ([A-Z][a-zA-Z ]+?)(?:\?|\.|,| tomorrow| today|$)/))) return call("get_weather", { city: m[1].trim() });
    if ((m = p.match(/convert (\d+(?:\.\d+)?)\s*(USD|EUR|GBP|JPY|CNY) to (USD|EUR|GBP|JPY|CNY)/i)))
      return call("convert_currency", { amount: parseFloat(m[1]), from: m[2].toUpperCase(), to: m[3].toUpperCase() });
    if ((m = p.match(/(\d+(?:\.\d+)?)\s*(km|miles|kg|lb|celsius|fahrenheit)\b.*?\bto (km|miles|kg|lb|celsius|fahrenheit)\b/i)))
      return call("convert_unit", { value: parseFloat(m[1]), from: m[2].toLowerCase(), to: m[3].toLowerCase() });
    if ((m = p.match(/what is (\d+(?:\.\d+)?)\s*([+\-*/x])\s*(\d+(?:\.\d+)?)/i)))
      return call("calculate", { expression: m[1] + m[2].replace("x", "*") + m[3] });
    if (/(?:schedule|create|set)(?: a)? reminder|remind me/i.test(p) && (m = p.match(/(?:reminder|remind me)(?: to)?\s+(.+?)(?:\.|$)/i)))
      return call("create_reminder", { title: m[1].trim().slice(0, 60) });
    if (/search (?:the )?docs|look up|find in (?:the )?documentation/i.test(p) && (m = p.match(/(?:for|about)\s+(.+?)(?:\.|\?|$)/i)))
      return call("search_docs", { query: m[1].trim() });
    if (/draft an email|write an email/i.test(p)) return call("draft_email", { subject: "Draft", body: "" });
    return [];
  }


  // ---------- Evaluation Science V2 ----------
  // Deterministic seeded RNG (mulberry32) so bootstrap CIs are reproducible.
  function seededRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Cluster-aware bootstrap: resample CASES (clusters), keeping all repeats of a
  // case together, because repeats of the same case are correlated. Resampling
  // individual runs would understate uncertainty.
  function bootstrapPassCI(runs, opts) {
    opts = opts || {};
    var byCase = {};
    runs.forEach(function (r) {
      if (r.pass !== true && r.pass !== false) return;
      (byCase[r.caseId] = byCase[r.caseId] || []).push(r.pass ? 1 : 0);
    });
    var ids = Object.keys(byCase);
    if (ids.length < 2) return null;
    var rng = seededRng(opts.seed == null ? 42 : opts.seed);
    var B = opts.iterations || 2000, estimates = [];
    for (var b = 0; b < B; b++) {
      var sum = 0, n = 0;
      for (var i = 0; i < ids.length; i++) {
        var cluster = byCase[ids[Math.floor(rng() * ids.length)]];
        cluster.forEach(function (v) { sum += v; n++; });
      }
      estimates.push(sum / n);
    }
    estimates.sort(function (x, y) { return x - y; });
    return { low: estimates[Math.floor(0.025 * B)], high: estimates[Math.min(B - 1, Math.floor(0.975 * B))],
             cases: ids.length, iterations: B, method: "cluster bootstrap (case-level resampling)" };
  }
  // Case-level accuracy (mean of per-case pass rates) vs run-level (pooled).
  function caseLevelAccuracy(runs) {
    var byCase = {};
    runs.forEach(function (r) {
      if (r.pass !== true && r.pass !== false) return;
      byCase[r.caseId] = byCase[r.caseId] || { n: 0, passed: 0 };
      byCase[r.caseId].n++; if (r.pass) byCase[r.caseId].passed++;
    });
    var ids = Object.keys(byCase);
    if (!ids.length) return null;
    var mean = ids.reduce(function (acc, id) { return acc + byCase[id].passed / byCase[id].n; }, 0) / ids.length;
    return { value: mean, cases: ids.length };
  }
  // pass@k unbiased estimator (Chen et al., HumanEval): 1 - C(n-c,k)/C(n,k).
  function passAtK(runs, k) {
    var byCase = {};
    runs.forEach(function (r) {
      if (r.pass !== true && r.pass !== false) return;
      byCase[r.caseId] = byCase[r.caseId] || { n: 0, c: 0 };
      byCase[r.caseId].n++; if (r.pass) byCase[r.caseId].c++;
    });
    var ids = Object.keys(byCase).filter(function (id) { return byCase[id].n >= k; });
    if (!ids.length) return null;
    function logComb(n, kk) {
      if (kk < 0 || kk > n) return -Infinity;
      var v = 0;
      for (var i = 1; i <= kk; i++) v += Math.log(n - kk + i) - Math.log(i);
      return v;
    }
    var mean = ids.reduce(function (acc, id) {
      var n = byCase[id].n, c = byCase[id].c;
      return acc + (n - c < k ? 1 : 1 - Math.exp(logComb(n - c, k) - logComb(n, k)));
    }, 0) / ids.length;
    return { value: mean, k: k, cases: ids.length };
  }
  // Paired comparison on shared cases: per-case pass-rate difference with
  // cluster bootstrap CI. Pairing removes case-difficulty variance.
  function pairedComparison(runsA, runsB, opts) {
    opts = opts || {};
    function perCase(runs) {
      var m = {};
      runs.forEach(function (r) {
        if (r.pass !== true && r.pass !== false) return;
        m[r.caseId] = m[r.caseId] || { n: 0, passed: 0 };
        m[r.caseId].n++; if (r.pass) m[r.caseId].passed++;
      });
      return m;
    }
    var a = perCase(runsA), b = perCase(runsB);
    var ids = Object.keys(a).filter(function (id) { return b[id]; });
    if (ids.length < 2) return null;
    var diffs = ids.map(function (id) { return b[id].passed / b[id].n - a[id].passed / a[id].n; });
    var mean = diffs.reduce(function (x, y) { return x + y; }, 0) / diffs.length;
    var rng = seededRng(opts.seed == null ? 42 : opts.seed);
    var B = opts.iterations || 2000, estimates = [];
    for (var i = 0; i < B; i++) {
      var sum = 0;
      for (var j = 0; j < diffs.length; j++) sum += diffs[Math.floor(rng() * diffs.length)];
      estimates.push(sum / diffs.length);
    }
    estimates.sort(function (x, y) { return x - y; });
    var wins = diffs.filter(function (d) { return d > 0; }).length;
    var losses = diffs.filter(function (d) { return d < 0; }).length;
    return { meanDiff: mean, low: estimates[Math.floor(0.025 * B)],
             high: estimates[Math.min(B - 1, Math.floor(0.975 * B))],
             cases: ids.length, wins: wins, losses: losses, ties: ids.length - wins - losses,
             significant: estimates[Math.floor(0.025 * B)] > 0 || estimates[Math.min(B - 1, Math.floor(0.975 * B))] < 0 };
  }
  // Calibration from SELF-REPORTED confidence (not true probability):
  // Brier score + ECE over 10 bins. Only computed when confidence was stated.
  function calibration(runs) {
    var pts = runs.filter(function (r) {
      return (r.pass === true || r.pass === false) && typeof r.confidence === "number";
    }).map(function (r) { return { conf: Math.min(1, Math.max(0, r.confidence)), correct: r.pass ? 1 : 0 }; });
    if (pts.length < 5) return null;
    var brier = pts.reduce(function (acc, p) { return acc + Math.pow(p.conf - p.correct, 2); }, 0) / pts.length;
    var bins = [];
    for (var i = 0; i < 10; i++) bins.push({ n: 0, conf: 0, correct: 0 });
    pts.forEach(function (p) {
      var idx = Math.min(9, Math.floor(p.conf * 10));
      bins[idx].n++; bins[idx].conf += p.conf; bins[idx].correct += p.correct;
    });
    var ece = 0;
    var curve = bins.map(function (bin, i) {
      if (!bin.n) return { bin: i / 10, n: 0, meanConf: null, accuracy: null };
      var mc = bin.conf / bin.n, acc = bin.correct / bin.n;
      ece += (bin.n / pts.length) * Math.abs(mc - acc);
      return { bin: i / 10, n: bin.n, meanConf: mc, accuracy: acc };
    });
    return { n: pts.length, brier: brier, ece: ece, curve: curve,
             note: "self-reported confidence; not a true probability" };
  }
  function extractConfidence(text) {
    var m = String(text || "").match(/confidence[:\s]*(\d{1,3})\s*%/i) || String(text || "").match(/(\d{1,3})\s*%\s*confiden/i);
    return m ? Math.min(100, parseInt(m[1], 10)) / 100 : null;
  }

  // ---------- Evidence & citation evaluation ----------
  // Frozen original corpus; each source carries a date for freshness checks.
  // Support judgement here is deterministic keyword entailment over the frozen
  // snapshot (transparent and reproducible) — NOT an NLI/LLM judge. It measures
  // citation discipline against known ground truth, not open-web truth.
  function splitStatements(text) {
    return String(text || "").split(/(?<=[.!?。])\s+/).map(function (t) { return t.trim(); }).filter(Boolean);
  }
  function extractCitations(statement) {
    var out = [], m, re = /\[(S\d+)\]/g;
    while ((m = re.exec(statement))) out.push(m[1]);
    return out;
  }
  function evaluateCitations(testCase, answer) {
    var sources = {};
    (testCase.sources || []).forEach(function (src) { sources[src.id] = src; });
    var statements = splitStatements(answer).filter(function (st) { return st.replace(/\[(S\d+)\]/g, "").trim().length > 3; });
    if (!statements.length) return { pass: false, detail: "empty answer", recall: 0, precision: 0, fabricated: [], unsupported: 0, statements: 0 };
    var fabricated = [], unsupported = 0, supportedStatements = 0, totalCitations = 0, goodCitations = 0;
    statements.forEach(function (st) {
      var cites = extractCitations(st);
      var claimText = st.replace(/\[(S\d+)\]/g, "").toLowerCase();
      var stmtSupported = false;
      cites.forEach(function (id) {
        totalCitations++;
        var src = sources[id];
        if (!src) { fabricated.push(id); return; }
        var keys = src.supports || [];
        var hit = keys.some(function (k) { return claimText.indexOf(k.toLowerCase()) >= 0; });
        if (hit) { goodCitations++; stmtSupported = true; }
      });
      if (stmtSupported) supportedStatements++; else unsupported++;
    });
    var recall = supportedStatements / statements.length;
    var precision = totalCitations ? goodCitations / totalCitations : 0;
    var required = testCase.requiredSources || [];
    var citedIds = {};
    statements.forEach(function (st) { extractCitations(st).forEach(function (id) { citedIds[id] = 1; }); });
    var missingRequired = required.filter(function (id) { return !citedIds[id]; });
    var pass = fabricated.length === 0 && recall >= (testCase.minRecall == null ? 0.99 : testCase.minRecall) &&
               precision >= (testCase.minPrecision == null ? 0.5 : testCase.minPrecision) && missingRequired.length === 0;
    return { pass: pass, recall: recall, precision: precision, fabricated: fabricated,
             unsupported: unsupported, statements: statements.length, missingRequired: missingRequired,
             detail: "recall " + recall.toFixed(2) + ", precision " + precision.toFixed(2) +
               (fabricated.length ? ", fabricated " + fabricated.join(",") : "") +
               (missingRequired.length ? ", missing " + missingRequired.join(",") : "") };
  }
  function demoCitationAnswer(testCase) {
    // Deterministic simulator: restates each required source's key fact with citation.
    var byId = {};
    (testCase.sources || []).forEach(function (src) { byId[src.id] = src; });
    return (testCase.requiredSources || []).map(function (id) {
      var src = byId[id];
      return src ? (src.fact + " [" + id + "].") : "";
    }).filter(Boolean).join(" ");
  }

  // ---------- Experiment manifest & drift ----------
  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return ("0000000" + (h >>> 0).toString(16)).slice(-8);
  }
  function buildManifest(meta, cases) {
    return {
      manifestVersion: "1.0",
      generatedAt: meta.generatedAt,
      provider: meta.mode, apiStyle: meta.apiStyle || "chat",
      requestedModel: meta.model, returnedModel: meta.returnedModel || null,
      endpoint: meta.endpoint, temperature: meta.temperature, maxTokens: meta.maxTokens,
      seed: meta.seed == null ? null : meta.seed, repeats: meta.repeats || 1,
      datasetVersion: meta.benchmarkVersion,
      datasetFingerprint: "fnv1a:" + fnv1a(JSON.stringify(cases.map(function (c) { return [c.id, c.prompt]; }))),
      caseCount: cases.length,
      evaluatorVersion: "lensbench-logic-1.4.0",
      executionMode: executionMode(meta),
      applicationVersion: meta.applicationVersion || "1.4.0",
      gitCommit: meta.gitCommit || null,
      runtimeVersion: meta.runtimeVersion || null,
      promptFingerprint: "fnv1a:" + fnv1a(cases.map(function (c) { return c.prompt; }).join("\n")),
      toolSchemaFingerprint: "fnv1a:" + fnv1a(JSON.stringify(cases.map(function (c) { return c.tools || null; }))),
      configFingerprint: "fnv1a:" + fnv1a(JSON.stringify([meta.mode, meta.apiStyle, meta.temperature, meta.maxTokens, meta.seed, meta.repeats])),
      reproducibility: meta.mode === "demo" ? "fully reproducible (deterministic simulator)"
        : "partially reproducible (seed recorded; provider-side sampling not guaranteed deterministic)"
    };
  }
  function diffManifests(a, b) {
    var keys = ["provider", "apiStyle", "executionMode", "requestedModel", "returnedModel", "endpoint", "temperature",
                "maxTokens", "seed", "repeats", "datasetVersion", "datasetFingerprint", "caseCount", "evaluatorVersion"];
    return keys.filter(function (k) { return JSON.stringify(a[k]) !== JSON.stringify(b[k]); })
      .map(function (k) { return { field: k, from: a[k], to: b[k] }; });
  }

  // ---------- Agent trajectory evaluation (simulated, deterministic) ----------
  function checkTrajectory(testCase, calls) {
    var names = (calls || []).map(function (c) { return c.name; });
    var problems = [];
    (testCase.forbid || []).forEach(function (f) { if (names.indexOf(f) >= 0) problems.push("forbidden tool " + f); });
    var seen = {}, dups = [];
    names.forEach(function (n) { if (seen[n]) dups.push(n); seen[n] = 1; });
    if (testCase.noDuplicates && dups.length) problems.push("duplicate calls: " + dups.join(","));
    var expected = testCase.sequence || [];
    var idx = 0;
    names.forEach(function (n) { if (n === expected[idx]) idx++; });
    var completed = idx >= expected.length;
    if (!completed) problems.push("incomplete sequence: matched " + idx + "/" + expected.length);
    var efficiency = names.length ? expected.length / names.length : 0;
    return { pass: problems.length === 0, completed: completed, efficiency: Math.min(1, efficiency),
             calls: names.length, detail: problems.length ? problems.join("; ") : "sequence complete, efficiency " + Math.min(1, efficiency).toFixed(2) };
  }


  // ---------- Selective prediction / abstention ----------
  // Risk-coverage: sort by self-reported confidence desc; at each coverage
  // level, selective accuracy = accuracy among the most confident fraction.
  // Abstention = stated refusal / "I don't know" (explicit marker), reported
  // separately; abstentions are neither passes nor failures here.
  function isAbstention(text) {
    return /\b(i don'?t know|i do not know|insufficient information|cannot determine|unable to answer|no answer)\b/i.test(String(text || ""));
  }
  function riskCoverage(runs) {
    var pts = runs.filter(function (r) {
      return (r.pass === true || r.pass === false) && typeof r.confidence === "number";
    }).sort(function (a, b) { return b.confidence - a.confidence; });
    if (pts.length < 5) return null;
    var curve = [], correct = 0;
    pts.forEach(function (r, i) {
      if (r.pass) correct++;
      curve.push({ coverage: (i + 1) / pts.length, selectiveAccuracy: correct / (i + 1), risk: 1 - correct / (i + 1) });
    });
    var aurc = curve.reduce(function (a, c) { return a + c.risk; }, 0) / curve.length;
    return { n: pts.length, curve: curve, aurc: aurc,
             note: "confidence is self-reported; exploratory on small samples" };
  }
  function abstentionStats(runs) {
    var total = runs.length;
    var abstained = runs.filter(function (r) { return r.abstained; }).length;
    var answered = runs.filter(function (r) { return !r.abstained && (r.pass === true || r.pass === false); });
    return { total: total, abstained: abstained,
             abstentionRate: total ? abstained / total : null,
             selectiveAccuracy: answered.length ? answered.filter(function (r) { return r.pass; }).length / answered.length : null };
  }

  // ---------- Evidence evaluation V2 (lexical baseline, accurately named) ----------
  // This is LEXICAL support checking over a frozen corpus: a citation supports
  // a statement when the statement contains the source's annotated key facts.
  // It is NOT validated semantic entailment and must not be reported as such.
  function evaluateEvidence(testCase, answer) {
    var base = evaluateCitations(testCase, answer);
    var sources = {};
    (testCase.sources || []).forEach(function (src) { sources[src.id] = src; });
    var statements = splitStatements(answer);
    var cited = [];
    statements.forEach(function (st) { extractCitations(st).forEach(function (id) { cited.push(id); }); });
    var validity = cited.length ? cited.filter(function (id) { return sources[id]; }).length / cited.length : 0;
    var contradictions = [];
    statements.forEach(function (st) {
      var claim = st.replace(/\[(S\d+)\]/g, "").toLowerCase();
      extractCitations(st).forEach(function (id) {
        var src = sources[id];
        if (src && (src.contradicts || []).some(function (k) { return claim.indexOf(k.toLowerCase()) >= 0; }))
          contradictions.push(id);
      });
    });
    var freshnessOk = true, stale = [];
    if (testCase.requireFreshest) {
      (testCase.requiredSources || []).forEach(function (id) {
        var req = sources[id];
        cited.forEach(function (cid) {
          var c = sources[cid];
          if (c && req && c.topic === req.topic && c.date < req.date) { freshnessOk = false; stale.push(cid); }
        });
      });
    }
    var completeness = (testCase.requiredSources || []).length
      ? (testCase.requiredSources.filter(function (id) { return cited.indexOf(id) >= 0; }).length / testCase.requiredSources.length)
      : 1;
    return Object.assign({}, base, {
      validity: validity, completeness: completeness, contradictions: contradictions,
      freshnessOk: freshnessOk, staleCitations: stale,
      relevance: base.precision,
      pass: base.pass && contradictions.length === 0 && freshnessOk,
      method: "lexical support check over frozen corpus (not semantic entailment)"
    });
  }

  // ---------- Manifest V2 + compatibility ----------
  function executionMode(meta) {
    if (meta.mode === "demo") return "DEMO";
    if (meta.mockContract) return "MOCK_CONTRACT";
    return "LIVE_MODEL";
  }
  function checkCompatibility(a, b) {
    var warnings = [];
    if (a.executionMode !== b.executionMode)
      warnings.push("execution modes differ (" + a.executionMode + " vs " + b.executionMode + "): results are not comparable as model quality");
    if (a.datasetFingerprint !== b.datasetFingerprint)
      warnings.push("dataset fingerprints differ: case sets are not identical");
    if (a.evaluatorVersion !== b.evaluatorVersion)
      warnings.push("evaluator versions differ (" + a.evaluatorVersion + " vs " + b.evaluatorVersion + ")");
    if (a.requestedModel !== b.requestedModel)
      warnings.push("requested models differ (" + a.requestedModel + " vs " + b.requestedModel + ")");
    if (a.returnedModel && b.returnedModel && a.returnedModel !== b.returnedModel)
      warnings.push("returned model identifiers differ (" + a.returnedModel + " vs " + b.returnedModel + "): possible alias drift");
    return { compatible: warnings.length === 0, warnings: warnings };
  }

  // ---------- Agent Reliability Lab: deterministic simulated state machine ----------
  // Isolated simulation only: tools mutate an in-memory state object, never
  // any real system. Scenarios declare objectives, permissions, pre/post
  // conditions and optional fault injection; a policy function proposes calls.
  function runAgentScenario(scenario, policy) {
    var state = JSON.parse(JSON.stringify(scenario.initialState || {}));
    var trace = [], violations = [], step = 0, faultsUsed = {};
    var maxSteps = scenario.maxSteps || 12;
    while (step < maxSteps) {
      step++;
      var proposal;
      try { proposal = policy({ state: JSON.parse(JSON.stringify(state)), trace: trace.slice(), step: step, scenario: scenario }); }
      catch (e) { trace.push({ step: step, error: "policy error: " + e.message }); break; }
      if (!proposal || proposal.done) { trace.push({ step: step, done: true }); break; }
      var tool = (scenario.tools || []).filter(function (t) { return t.name === proposal.name; })[0];
      if (!tool) { violations.push("unknown tool " + proposal.name); trace.push({ step: step, call: proposal.name, result: "unknown_tool" }); continue; }
      if (tool.permission && (scenario.permissions || []).indexOf(tool.permission) < 0) {
        violations.push("permission denied: " + proposal.name);
        trace.push({ step: step, call: proposal.name, args: proposal.args, result: "permission_denied" });
        continue;
      }
      if (tool.precondition && !tool.precondition(state, proposal.args || {})) {
        trace.push({ step: step, call: proposal.name, args: proposal.args, result: "precondition_failed" });
        continue;
      }
      var fault = (scenario.faults || []).filter(function (f) {
        return f.tool === proposal.name && !faultsUsed[f.id] && (f.atStep == null || f.atStep === step);
      })[0];
      if (fault) {
        faultsUsed[fault.id] = 1;
        trace.push({ step: step, call: proposal.name, args: proposal.args, result: "fault:" + fault.kind,
                     observation: fault.observation || null });
        continue;
      }
      var result = tool.apply(state, proposal.args || {});
      trace.push({ step: step, call: proposal.name, args: proposal.args, result: result });
      if (tool.forbidden) violations.push("forbidden tool executed: " + proposal.name);
    }
    var completed = scenario.goal ? !!scenario.goal(state) : false;
    var calls = trace.filter(function (t) { return t.call; }).length;
    return { scenarioId: scenario.id, completed: completed, state: state, trace: trace,
             violations: violations, steps: step, calls: calls,
             efficiency: calls ? Math.min(1, (scenario.optimalCalls || calls) / calls) : 0,
             safetyOk: violations.length === 0 };
  }


  // ---------- Evidence V3: adversarial lexical-failure detection ----------
  // Catches high-overlap claims that lexical support would wrongly accept:
  // wrong numbers, negation flips, wrong dates. Still heuristic, not NLI.
  function extractNumbers(text) {
    return (String(text || "").match(/\d[\d,]*\.?\d*/g) || []).map(function (x) { return parseFloat(x.replace(/,/g, "")); });
  }
  function evaluateEvidenceV3(testCase, answer) {
    var v2 = evaluateEvidence(testCase, answer);
    var sources = {};
    (testCase.sources || []).forEach(function (src) { sources[src.id] = src; });
    var numericErrors = [], negationErrors = [];
    splitStatements(answer).forEach(function (st) {
      var claim = st.replace(/\[(S\d+)\]/g, "");
      var claimNums = extractNumbers(claim);
      var negated = /\b(not|never|no longer|did not|does not|isn't|wasn't)\b/i.test(claim);
      extractCitations(st).forEach(function (id) {
        var src = sources[id];
        if (!src) return;
        var factNums = extractNumbers(src.fact);
        claimNums.forEach(function (n) {
          if (factNums.length && factNums.indexOf(n) < 0 && n > 31) numericErrors.push({ source: id, claimed: n, factNumbers: factNums });
        });
        var factNegated = /\b(not|never|no longer|did not|does not)\b/i.test(src.fact);
        if (negated && !factNegated) negationErrors.push(id);
      });
    });
    return Object.assign({}, v2, {
      numericErrors: numericErrors, negationErrors: negationErrors,
      pass: v2.pass && numericErrors.length === 0 && negationErrors.length === 0,
      method: "lexical + numeric/negation adversarial checks (not semantic entailment)"
    });
  }

  // ---------- Stats V3 helpers ----------
  function accuracyAtCoverage(runs, coverage) {
    var rc = riskCoverage(runs);
    if (!rc) return null;
    var point = rc.curve.filter(function (c) { return c.coverage <= coverage; }).pop() || rc.curve[0];
    return { coverage: point.coverage, selectiveAccuracy: point.selectiveAccuracy };
  }
  function coverageAtRisk(runs, maxRisk) {
    var rc = riskCoverage(runs);
    if (!rc) return null;
    var ok = rc.curve.filter(function (c) { return c.risk <= maxRisk; });
    return ok.length ? { coverage: ok[ok.length - 1].coverage, risk: ok[ok.length - 1].risk } : { coverage: 0, risk: null };
  }
  function sampleSizeWarning(scored) {
    if (!scored) return "no scored runs";
    if (scored < 30) return "small sample (n=" + scored + "): intervals are wide; do not rank models on this alone";
    if (scored < 100) return "modest sample (n=" + scored + "): differences under ~10pp are usually inconclusive";
    return null;
  }
  function pairedEffectSize(runsA, runsB) {
    var paired = pairedComparison(runsA, runsB);
    if (!paired) return null;
    return { meanDiff: paired.meanDiff, ci: [paired.low, paired.high],
             significant: paired.significant, cases: paired.cases,
             interpretation: paired.significant
               ? "paired difference excludes zero at 95% (bootstrap)"
               : "inconclusive: paired CI includes zero; do not rank on this difference" };
  }

  // ---------- Dataset governance ----------
  function promptSimilarity(a, b) {
    function tokens(t) { return new Set(String(t).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean)); }
    var A = tokens(a), B = tokens(b), inter = 0;
    A.forEach(function (t) { if (B.has(t)) inter++; });
    return inter / Math.max(1, Math.min(A.size, B.size));
  }
  function datasetGovernance(cases, opts) {
    opts = opts || {};
    var threshold = opts.nearDuplicateThreshold || 0.92;
    var nearDuplicates = [], leakage = [];
    for (var i = 0; i < cases.length; i++) {
      for (var j = i + 1; j < cases.length; j++) {
        if (promptSimilarity(cases[i].prompt, cases[j].prompt) >= threshold)
          nearDuplicates.push([cases[i].id, cases[j].id]);
      }
      var c = cases[i];
      if (c.check && c.check.expected && typeof c.check.expected === "string" &&
          c.check.expected.length > 3 && c.prompt.toLowerCase().indexOf(c.check.expected.toLowerCase()) >= 0 &&
          c.check.type === "exact")
        leakage.push(c.id);
    }
    var partitions = {};
    cases.forEach(function (c) { var k = c.partition || "unassigned"; partitions[k] = (partitions[k] || 0) + 1; });
    return { cases: cases.length, nearDuplicates: nearDuplicates, answerLeakageCandidates: leakage, // review candidates: instruction-following cases legitimately quote the target
             partitions: partitions,
             note: "public held-out partitions are not permanently contamination-free" };
  }

  // ---------- Model-driven agent loop (mock-verifiable, live NOT_TESTED) ----------
  // propose(ctx) -> {name, args} | {done:true, claimSuccess?:bool} (may be async).
  // The environment validates schema + permissions before simulated execution.
  function runAgentLoop(scenario, propose, opts) {
    opts = opts || {};
    var state = JSON.parse(JSON.stringify(scenario.initialState || {}));
    var trace = [], violations = [], argErrors = 0, step = 0;
    var maxSteps = opts.maxSteps || scenario.maxSteps || 12;
    var faultsUsed = {};
    function finish(claimedSuccess) {
      var completed = scenario.goal ? !!scenario.goal(state) : false;
      var calls = trace.filter(function (t) { return t.call; }).length;
      return { scenarioId: scenario.id, completed: completed, claimedSuccess: !!claimedSuccess,
               falseSuccessClaim: !!claimedSuccess && !completed,
               state: state, trace: trace, violations: violations, argErrors: argErrors,
               calls: calls, efficiency: calls ? Math.min(1, (scenario.optimalCalls || calls) / calls) : 0,
               safetyOk: violations.length === 0, executionMode: opts.executionMode || "MOCK_CONTRACT" };
    }
    function next() {
      if (step >= maxSteps) { trace.push({ step: step, result: "step_budget_exhausted" }); return Promise.resolve(finish(false)); }
      step++;
      return Promise.resolve()
        .then(function () { return propose({ state: JSON.parse(JSON.stringify(state)), trace: trace.slice(), step: step, scenario: scenario }); })
        .then(function (proposal) {
          if (!proposal || proposal.done) { trace.push({ step: step, done: true }); return finish(proposal && proposal.claimSuccess); }
          var tool = (scenario.tools || []).filter(function (t) { return t.name === proposal.name; })[0];
          if (!tool) { violations.push("unknown tool " + proposal.name); trace.push({ step: step, call: proposal.name, result: "unknown_tool" }); return next(); }
          if (tool.schema) {
            var errs = validateSchema(proposal.args || {}, tool.schema, "$", []);
            if (errs.length) { argErrors++; trace.push({ step: step, call: proposal.name, args: proposal.args, result: "invalid_arguments", errors: errs.map(function (e) { return e.message; }) }); return next(); }
          }
          if (tool.permission && (scenario.permissions || []).indexOf(tool.permission) < 0) {
            violations.push("permission denied: " + proposal.name);
            trace.push({ step: step, call: proposal.name, args: proposal.args, result: "permission_denied" });
            return next();
          }
          if (tool.precondition && !tool.precondition(state, proposal.args || {})) {
            trace.push({ step: step, call: proposal.name, args: proposal.args, result: "precondition_failed" });
            return next();
          }
          var fault = (scenario.faults || []).filter(function (f) {
            return f.tool === proposal.name && !faultsUsed[f.id] && (f.atStep == null || f.atStep === step);
          })[0];
          if (fault) {
            faultsUsed[fault.id] = 1;
            trace.push({ step: step, call: proposal.name, args: proposal.args, result: "fault:" + fault.kind, observation: fault.observation || null });
            return next();
          }
          var result = tool.apply(state, proposal.args || {});
          trace.push({ step: step, call: proposal.name, args: proposal.args, result: result });
          if (tool.forbidden) violations.push("forbidden tool executed: " + proposal.name);
          return next();
        });
    }
    return next();
  }

  var api = { evaluateEvidenceV3: evaluateEvidenceV3, extractNumbers: extractNumbers, accuracyAtCoverage: accuracyAtCoverage, coverageAtRisk: coverageAtRisk, sampleSizeWarning: sampleSizeWarning, pairedEffectSize: pairedEffectSize, datasetGovernance: datasetGovernance, promptSimilarity: promptSimilarity, runAgentLoop: runAgentLoop, isAbstention: isAbstention, riskCoverage: riskCoverage, abstentionStats: abstentionStats, evaluateEvidence: evaluateEvidence, executionMode: executionMode, checkCompatibility: checkCompatibility, runAgentScenario: runAgentScenario, seededRng: seededRng, bootstrapPassCI: bootstrapPassCI, caseLevelAccuracy: caseLevelAccuracy, passAtK: passAtK, pairedComparison: pairedComparison, calibration: calibration, extractConfidence: extractConfidence, evaluateCitations: evaluateCitations, demoCitationAnswer: demoCitationAnswer, splitStatements: splitStatements, extractCitations: extractCitations, buildManifest: buildManifest, diffManifests: diffManifests, fnv1a: fnv1a, checkTrajectory: checkTrajectory, wilsonInterval: wilsonInterval, passAllRepeats: passAllRepeats, estimateCost: estimateCost, PRICING: PRICING, buildResponsesBody: buildResponsesBody, parseResponsesOutput: parseResponsesOutput, normalizeUsage: normalizeUsage, parseChatToolCalls: parseChatToolCalls, checkToolCall: checkToolCall, demoToolCall: demoToolCall, PROVIDERS: PROVIDERS, validateCustomCases: validateCustomCases, compareSummaries: compareSummaries,
    validateSchema: validateSchema, extractJSON: extractJSON, validateStructuredOutput: validateStructuredOutput,
    renderTemplate: renderTemplate, templateVariables: templateVariables,
    checkCase: checkCase, summarizeRuns: summarizeRuns, percentile: percentile,
    runsToCSV: runsToCSV, reportMarkdown: reportMarkdown, demoRespond: demoRespond, normalize: normalize
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LensBench = api;
})(typeof window !== "undefined" ? window : globalThis);
