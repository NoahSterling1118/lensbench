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

  var api = { wilsonInterval: wilsonInterval, passAllRepeats: passAllRepeats, estimateCost: estimateCost, PRICING: PRICING, buildResponsesBody: buildResponsesBody, parseResponsesOutput: parseResponsesOutput, normalizeUsage: normalizeUsage, parseChatToolCalls: parseChatToolCalls, checkToolCall: checkToolCall, demoToolCall: demoToolCall, PROVIDERS: PROVIDERS, validateCustomCases: validateCustomCases, compareSummaries: compareSummaries,
    validateSchema: validateSchema, extractJSON: extractJSON, validateStructuredOutput: validateStructuredOutput,
    renderTemplate: renderTemplate, templateVariables: templateVariables,
    checkCase: checkCase, summarizeRuns: summarizeRuns, percentile: percentile,
    runsToCSV: runsToCSV, reportMarkdown: reportMarkdown, demoRespond: demoRespond, normalize: normalize
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.LensBench = api;
})(typeof window !== "undefined" ? window : globalThis);
