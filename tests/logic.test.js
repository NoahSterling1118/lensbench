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

test("benchmark suite integrity: >=100 cases, 6 categories, unique ids, valid checkers", () => {
  assert.ok(BENCH.CASES.length >= 100, BENCH.CASES.length);
  const ids = new Set(BENCH.CASES.map(c => c.id));
  assert.strictEqual(ids.size, BENCH.CASES.length);
  const cats = new Set(BENCH.CASES.map(c => c.category));
  assert.strictEqual(cats.size, 6);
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
  assert.strictEqual(LB.PROVIDERS.grok.endpoint, "https://api.x.ai/v1");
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
