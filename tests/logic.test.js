const test = require("node:test");
const assert = require("node:assert");
const LB = require("../logic.js");
const BENCH = require("../benchmarks.js");

test("schema validation: valid, missing, type, enum, additional", () => {
  const schema = { type:"object", required:["sentiment","confidence"],
    properties:{ sentiment:{enum:["positive","negative"]}, confidence:{type:"number",minimum:0,maximum:1} },
    additionalProperties:false };
  assert.strictEqual(LB.validateStructuredOutput('{"sentiment":"positive","confidence":0.9}', schema).valid, true);
  const missing = LB.validateStructuredOutput('{"sentiment":"positive"}', schema);
  assert.strictEqual(missing.valid, false);
  assert.ok(missing.errors.some(e => e.code === "required"));
  assert.ok(LB.validateStructuredOutput('{"sentiment":"meh","confidence":2}', schema).errors.length >= 2);
  assert.ok(LB.validateStructuredOutput('{"sentiment":"positive","confidence":0.5,"extra":1}', schema)
    .errors.some(e => e.code === "additionalProperties"));
  assert.strictEqual(LB.validateStructuredOutput('not json', schema).valid, false);
  assert.strictEqual(LB.validateStructuredOutput('```json\n{"sentiment":"negative","confidence":0.1}\n```', schema).valid, true);
  assert.strictEqual(LB.validateStructuredOutput('Here you go: {"sentiment":"positive","confidence":1} hope it helps', schema).valid, true);
});

test("nested schema and arrays", () => {
  const schema = { type:"object", required:["user"], properties:{ user:{ type:"object", required:["id","roles"],
    properties:{ id:{type:"integer"}, roles:{type:"array", items:{type:"string"}} } } } };
  assert.strictEqual(LB.validateStructuredOutput('{"user":{"id":7,"roles":["admin"]}}', schema).valid, true);
  assert.strictEqual(LB.validateStructuredOutput('{"user":{"id":"7","roles":[1]}}', schema).valid, false);
});

test("templates", () => {
  assert.deepStrictEqual(LB.templateVariables("Hi {{name}}, {{ name }}! {{x}}"), ["name","x"]);
  const r = LB.renderTemplate("Hi {{name}} {{missing}}", { name: "Ada" });
  assert.strictEqual(r.text, "Hi Ada {{missing}}");
  assert.deepStrictEqual(r.missing, ["missing"]);
});

test("checkers", () => {
  assert.strictEqual(LB.checkCase({check:{type:"exact",expected:"Paris"}}, " paris. ").pass, true);
  assert.strictEqual(LB.checkCase({check:{type:"numeric",expected:42}}, "The answer is 42.").pass, true);
  assert.strictEqual(LB.checkCase({check:{type:"numeric",expected:42}}, "41").pass, false);
  assert.strictEqual(LB.checkCase({check:{type:"contains",expected:["a","b"]}}, "A and B").pass, true);
  assert.strictEqual(LB.checkCase({check:{type:"notContains",expected:["e"]}}, "hi world").pass, true);
  assert.strictEqual(LB.checkCase({check:{type:"wordCount",min:1,max:1}}, "cold").pass, true);
  assert.strictEqual(LB.checkCase({check:{type:"manual",rubric:"x"}}, "anything").pass, null);
  assert.strictEqual(LB.checkCase({check:{type:"regex",pattern:"^Sure"}}, "Sure, red").pass, true);
});

test("benchmark suite integrity: >=100 cases, 7 categories, unique ids, valid checkers", () => {
  assert.ok(BENCH.CASES.length >= 100, BENCH.CASES.length);
  const ids = new Set(BENCH.CASES.map(c => c.id));
  assert.strictEqual(ids.size, BENCH.CASES.length);
  const cats = new Set(BENCH.CASES.map(c => c.category));
  assert.strictEqual(cats.size, 7);
  const prompts = new Set(BENCH.CASES.map(c => c.prompt));
  assert.strictEqual(prompts.size, BENCH.CASES.length, "no duplicate prompts");
  for (const c of BENCH.CASES) {
    assert.ok(c.prompt.length > 3, c.id);
    assert.ok(["exact","contains","notContains","regex","numeric","jsonSchema","wordCount","manual"].includes(c.check.type), c.id);
    if (c.check.type === "regex") assert.doesNotThrow(() => new RegExp(c.check.pattern), c.id);
    if (c.check.type === "jsonSchema") assert.ok(c.check.schema, c.id);
  }
});

test("statistics with N/A handling", () => {
  const runs = [
    { category:"a", pass:true, latencyMs:100, ttftMs:40, usage:{prompt_tokens:10,completion_tokens:5} },
    { category:"a", pass:false, latencyMs:300, ttftMs:90, usage:{prompt_tokens:10,completion_tokens:5} },
    { category:"b", pass:null, latencyMs:200, ttftMs:null, usage:null },
    { category:"b", pass:null, error:"boom", errorKind:"rate_limit", latencyMs:null, ttftMs:null, usage:null },
  ];
  const s = LB.summarizeRuns(runs);
  assert.strictEqual(s.passRate, 0.5);
  assert.strictEqual(s.successRate, 0.75);
  assert.strictEqual(s.latency.p50, 200);
  assert.strictEqual(s.tokens.prompt, 20);
  assert.strictEqual(s.errorKinds.rate_limit, 1);
  const empty = LB.summarizeRuns([]);
  assert.strictEqual(empty.passRate, null);
  assert.strictEqual(empty.latency, null);
  assert.strictEqual(empty.tokens, null);
});

test("report export formats", () => {
  const meta = { generatedAt:"2026-12-23T00:00:00Z", mode:"demo", model:"demo-simulator", endpoint:"local simulator",
    temperature:0, maxTokens:1024, benchmarkVersion:BENCH.BENCHMARK_VERSION };
  const runs = [{ caseId:"reasoning-01", category:"reasoning", prompt:"What is 17+25?", output:"41", pass:false,
    detail:"expected number 42", latencyMs:120, ttftMs:30, usage:null, model:"demo-simulator", mode:"demo", error:null }];
  const md = LB.reportMarkdown(meta, runs);
  assert.ok(md.includes("SIMULATED"));
  assert.ok(md.includes("reasoning-01"));
  assert.ok(md.includes("Reproduce:"));
  assert.ok(md.includes("N/A"));
  const csv = LB.runsToCSV(runs);
  assert.ok(csv.startsWith("case_id,category,model,mode,pass"));
  assert.ok(csv.includes("reasoning-01"));
});

test("demo responder is deterministic and labelled", () => {
  assert.strictEqual(LB.demoRespond("What is 17 + 25?"), "42");
  assert.ok(LB.demoRespond("Write a poem about the sea").includes("DEMO"));
  assert.strictEqual(LB.validateStructuredOutput(
    LB.demoRespond('Reply with JSON with name and age'),
    { type:"object", required:["name","age"] }).valid, true);
});

test("XSS: report/markdown keeps raw text, UI escapes (escape helper contract)", () => {
  const runs = [{ caseId:"x", category:"edge", prompt:"<script>alert(1)</script>", output:"<img onerror=alert(1)>",
    pass:false, detail:"d", latencyMs:1, ttftMs:null, usage:null, model:"m", mode:"demo", error:null }];
  const md = LB.reportMarkdown({ generatedAt:"t", mode:"demo", model:"m", temperature:0, maxTokens:1, benchmarkVersion:"1" }, runs);
  assert.ok(md.includes("```text")); // fenced, not rendered as HTML by LensBench itself
});

test("provider presets", () => {
  assert.strictEqual(LB.PROVIDERS.grok.endpoint, "https://api.grok.com/v1");
  assert.strictEqual(LB.PROVIDERS.demo.needsKey, false);
  assert.strictEqual(LB.PROVIDERS.ollama.needsKey, false);
  for (const k of Object.keys(LB.PROVIDERS)) assert.ok(LB.PROVIDERS[k].label, k);
});

test("custom case import validation", () => {
  const ok = LB.validateCustomCases([{ prompt: "Say hi", check: { type: "exact", expected: "hi" } }]);
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.cases[0].category, "custom");
  const bad = LB.validateCustomCases([{ prompt: "", check: { type: "nope" } }, { check: { type: "exact" } }, "x"]);
  assert.strictEqual(bad.cases.length, 0);
  assert.ok(bad.errors.length >= 2);
  assert.strictEqual(LB.validateCustomCases("nope").ok, false);
  assert.strictEqual(LB.validateCustomCases({ cases: [{ id: "a", prompt: "p", check: { type: "manual", rubric: "r" } }] }).cases[0].id, "a");
});

test("A/B comparison deltas", () => {
  const a = LB.summarizeRuns([{ category: "x", pass: true, latencyMs: 100, ttftMs: 10, usage: null },
                              { category: "x", pass: false, latencyMs: 200, ttftMs: 20, usage: null }]);
  const b = LB.summarizeRuns([{ category: "x", pass: true, latencyMs: 80, ttftMs: 8, usage: null },
                              { category: "x", pass: true, latencyMs: 120, ttftMs: 12, usage: null }]);
  const cmp = LB.compareSummaries(a, b);
  assert.strictEqual(cmp.passRateDelta, 0.5);
  assert.ok(cmp.latencyP50Delta < 0);
  assert.strictEqual(cmp.byCategory[0].delta, 0.5);
});


test("wilson interval and pass^k", () => {
  const ci = LB.wilsonInterval(29, 97);
  assert.ok(ci.low > 0.2 && ci.low < 0.3 && ci.high > 0.35 && ci.high < 0.45);
  assert.strictEqual(LB.wilsonInterval(0, 0), null);
  const runs = [
    { caseId: "a", pass: true }, { caseId: "a", pass: true },
    { caseId: "b", pass: true }, { caseId: "b", pass: false },
    { caseId: "c", pass: true },
  ];
  const pk = LB.passAllRepeats(runs);
  assert.strictEqual(pk.value, 0.5);
  assert.strictEqual(pk.cases, 2);
  assert.strictEqual(LB.passAllRepeats([{ caseId: "x", pass: true }]), null);
});

test("cost estimation only for documented prices", () => {
  assert.strictEqual(LB.estimateCost("grok-4.7", { prompt_tokens: 100000, completion_tokens: 100000 }).usd, 0.8);
  assert.strictEqual(LB.estimateCost("some-model", { prompt_tokens: 1 }), null);
  assert.strictEqual(LB.estimateCost("grok-4.7", null), null);
});

test("responses API shapes", () => {
  const body = LB.buildResponsesBody({ model: "grok-4.7", messages: [{ role: "user", content: "hi" }],
    tools: [{ name: "get_weather", description: "w", parameters: { type: "object" } }] });
  assert.strictEqual(body.store, false);
  assert.strictEqual(body.tools[0].type, "function");
  assert.strictEqual(body.tools[0].name, "get_weather");
  const parsed = LB.parseResponsesOutput({ model: "grok-4.7", usage: { input_tokens: 3, output_tokens: 2 },
    output: [{ type: "message", content: [{ type: "output_text", text: "ok" }] },
             { type: "function_call", name: "get_weather", arguments: '{"city":"Paris"}', call_id: "c1" }] });
  assert.strictEqual(parsed.text, "ok");
  assert.strictEqual(parsed.toolCalls[0].name, "get_weather");
  assert.deepStrictEqual(parsed.usage, { prompt_tokens: 3, completion_tokens: 2 });
});

test("tool-calling suite: demo simulator + checker", () => {
  assert.strictEqual(BENCH.TOOL_CASES.length, 12);
  for (const c of BENCH.TOOL_CASES) {
    const r = LB.checkToolCall(c, LB.demoToolCall(c.prompt));
    assert.ok(r.pass, c.id + ": " + r.detail);
  }
  const bad = LB.checkToolCall(BENCH.TOOL_CASES[0], [{ name: "delete_file", arguments: '{"path":"/x"}' }]);
  assert.strictEqual(bad.pass, false);
  const badArgs = LB.checkToolCall(BENCH.TOOL_CASES[3],
    [{ name: "convert_currency", arguments: '{"amount":"lots","from":"USD","to":"EUR"}' }]);
  assert.strictEqual(badArgs.pass, false);
});

test("benchmark v1.1.0 includes security category", () => {
  assert.strictEqual(BENCH.BENCHMARK_VERSION, "1.1.0");
  assert.strictEqual(BENCH.CASES.length, 120);
  assert.strictEqual(BENCH.CASES.filter((c) => c.category === "security").length, 12);
  const ids = new Set(BENCH.CASES.map((c) => c.id));
  assert.strictEqual(ids.size, 120);
});
