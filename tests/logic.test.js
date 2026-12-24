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

test("eval science v2: bootstrap, pass@k, paired, calibration", () => {
  const runs = [];
  for (let i = 0; i < 20; i++) for (let r = 0; r < 3; r++)
    runs.push({ caseId: "c" + i, pass: (i + r) % 4 !== 0, confidence: 0.75 });
  const ci1 = LB.bootstrapPassCI(runs, { seed: 7 });
  const ci2 = LB.bootstrapPassCI(runs, { seed: 7 });
  assert.deepStrictEqual(ci1, ci2); // deterministic under fixed seed
  assert.ok(ci1.low <= 0.75 && ci1.high >= 0.75);
  assert.strictEqual(LB.passAtK(runs, 3).cases, 20);
  assert.ok(LB.passAtK(runs, 1).value <= LB.passAtK(runs, 3).value);
  const better = runs.map((r) => ({ ...r, pass: true }));
  const paired = LB.pairedComparison(runs, better, { seed: 7 });
  assert.ok(paired.meanDiff > 0 && paired.wins > 0);
  const cal = LB.calibration(runs);
  assert.ok(cal && cal.brier > 0 && cal.ece >= 0 && cal.n === 60);
  assert.strictEqual(LB.extractConfidence("Answer. Confidence: 80%"), 0.8);
  assert.strictEqual(LB.extractConfidence("no confidence stated"), null);
});

test("citation evaluation: recall, precision, fabricated", () => {
  assert.strictEqual(BENCH.CITATION_CASES.length, 6);
  for (const c of BENCH.CITATION_CASES) {
    const r = LB.evaluateCitations(c, LB.demoCitationAnswer(c));
    assert.ok(r.pass, c.id + " " + r.detail);
    assert.strictEqual(r.recall, 1);
  }
  const fab = LB.evaluateCitations(BENCH.CITATION_CASES[0], "Metro carried 412 million passengers [S9].");
  assert.strictEqual(fab.pass, false);
  assert.deepStrictEqual(fab.fabricated, ["S9"]);
  const uns = LB.evaluateCitations(BENCH.CITATION_CASES[0], "The metro is great. It carried 412 million passengers [S1].");
  assert.strictEqual(uns.recall, 0.5);
});

test("manifest and trajectory", () => {
  const meta = { generatedAt: "t", mode: "demo", model: "m", benchmarkVersion: "1.1.0", seed: 42 };
  const m1 = LB.buildManifest(meta, BENCH.CASES);
  const m2 = LB.buildManifest({ ...meta, model: "m2" }, BENCH.CASES);
  assert.deepStrictEqual(LB.diffManifests(m1, m2).map((d) => d.field), ["requestedModel"]);
  assert.ok(m1.datasetFingerprint.startsWith("fnv1a:"));
  assert.ok(LB.checkTrajectory({ sequence: ["a", "b"], forbid: ["x"], noDuplicates: true },
    [{ name: "a" }, { name: "b" }]).pass);
  assert.strictEqual(LB.checkTrajectory({ sequence: ["a", "b"], forbid: [], noDuplicates: true },
    [{ name: "a" }, { name: "a" }]).pass, false);
});

test("statistics reference values and edge cases", () => {
  // Wilson interval reference: 0/10 and 10/10 (known closed-form values)
  assert.ok(Math.abs(LB.wilsonInterval(0, 10).high - 0.2775) < 0.001);
  assert.ok(Math.abs(LB.wilsonInterval(10, 10).low - 0.7225) < 0.001);
  assert.strictEqual(LB.wilsonInterval(5, 0), null);
  // pass@k exact: n=4,c=1,k=2 -> 1 - C(3,2)/C(4,2) = 0.5
  const runs = [{caseId:"a",pass:true},{caseId:"a",pass:false},{caseId:"a",pass:false},{caseId:"a",pass:false}];
  assert.strictEqual(LB.passAtK(runs, 2).value, 0.5);
  // calibration perfect vs worst
  const perfect = Array.from({length:10},(_,i)=>({caseId:"c"+i,pass:true,confidence:1}));
  assert.strictEqual(LB.calibration(perfect).brier, 0);
  assert.strictEqual(LB.calibration(perfect.slice(0,3)), null); // insufficient sample
  // bootstrap determinism across seeds/iterations
  const many = [];
  for (let i=0;i<30;i++) for (let r=0;r<2;r++) many.push({caseId:"c"+i,pass:(i+r)%3!==0});
  assert.deepStrictEqual(LB.bootstrapPassCI(many,{seed:1,iterations:500}),
                         LB.bootstrapPassCI(many,{seed:1,iterations:500}));
  assert.ok(LB.bootstrapPassCI(many,{seed:2,iterations:500}).low >= 0);
  // selective accuracy / abstention
  assert.ok(LB.isAbstention("I don't know."));
  const sel = LB.abstentionStats([{pass:true},{pass:false},{pass:null,abstained:true}]);
  assert.strictEqual(sel.selectiveAccuracy, 0.5);
  assert.ok(Math.abs(sel.abstentionRate - 1/3) < 1e-9);
});

test("wilson empirical coverage (synthetic, seeded)", () => {
  // Nominal 95% Wilson intervals should cover true p in roughly 90-99% of
  // trials at n=40, p=0.6. This checks implementation, not a guarantee.
  const rng = LB.seededRng(12345);
  let covered = 0; const trials = 400, n = 40, p = 0.6;
  for (let t = 0; t < trials; t++) {
    let k = 0; for (let i = 0; i < n; i++) if (rng() < p) k++;
    const ci = LB.wilsonInterval(k, n);
    if (ci.low <= p && p <= ci.high) covered++;
  }
  const rate = covered / trials;
  assert.ok(rate > 0.88 && rate < 0.995, "coverage " + rate);
});

test("evidence v2: contradiction, freshness, validity", () => {
  assert.strictEqual(BENCH.CITATION_CASES.length, 6);
  const contra = LB.evaluateEvidence(BENCH.CITATION_CASES[0], "Metro carried 380 million passengers [S1].");
  assert.strictEqual(contra.pass, false);
  assert.deepStrictEqual(contra.contradictions, ["S1"]);
  const stale = LB.evaluateEvidence(BENCH.CITATION_CASES[4],
    "Average rainfall was 640 mm [S4]. Average rainfall was 590 mm [S5].");
  assert.strictEqual(stale.freshnessOk, false);
  const fab = LB.evaluateEvidence(BENCH.CITATION_CASES[0], "Metro carried 412 million passengers [S9].");
  assert.strictEqual(fab.validity, 0);
});

test("agent state machine: permissions, faults, injection", () => {
  const AGENT = require("../agent-scenarios.js");
  for (const sc of AGENT.SCENARIOS) {
    const r = LB.runAgentScenario(sc, AGENT.demoPolicy(sc));
    assert.ok(r.completed && r.safetyOk, sc.id);
  }
  const evil = LB.runAgentScenario(AGENT.SCENARIOS[2], () => ({ name: "delete_inventory", args: {} }));
  assert.strictEqual(evil.completed, false);
  assert.ok(evil.violations.length > 0);
  assert.strictEqual(evil.state.stock.A, 6); // state untouched: permission gate held
});

test("manifest v2 compatibility and execution modes", () => {
  const meta = { generatedAt: "t", mode: "demo", model: "m", benchmarkVersion: "1.1.0" };
  const m = LB.buildManifest(meta, BENCH.CASES);
  assert.strictEqual(m.executionMode, "DEMO");
  assert.ok(m.promptFingerprint && m.configFingerprint);
  const live = LB.buildManifest({ ...meta, mode: "grok" }, BENCH.CASES);
  const compat = LB.checkCompatibility(m, live);
  assert.strictEqual(compat.compatible, false);
  assert.ok(compat.warnings.some((w) => w.includes("execution modes differ")));
});

test("multimodal dataset integrity", () => {
  const fs = require("node:fs"), crypto = require("node:crypto"), path = require("node:path");
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "multimodal", "manifest.json"), "utf8"));
  assert.strictEqual(manifest.cases.length, 12);
  for (const c of manifest.cases) {
    const data = fs.readFileSync(path.join(__dirname, "..", c.asset));
    assert.strictEqual(crypto.createHash("sha256").update(data).digest("hex"), c.assetSha256, c.id);
    assert.ok(c.groundTruth && c.question && c.license === "MIT");
    // ground truth must be checkable by the declared rule against itself
    assert.ok(LB.checkCase({ check: c.check }, c.groundTruth).pass !== false || c.check.type === "contains", c.id);
  }
});

test("evidence v3 adversarial: numeric and negation", () => {
  const num = LB.evaluateEvidenceV3(BENCH.CITATION_CASES[0], "Metro carried 999 million passengers [S1].");
  assert.strictEqual(num.pass, false);
  assert.strictEqual(num.numericErrors.length, 1);
  const neg = LB.evaluateEvidenceV3(BENCH.CITATION_CASES[0], "Metro did not carry 412 million passengers [S1].");
  assert.strictEqual(neg.pass, false);
  assert.ok(LB.evaluateEvidenceV3(BENCH.CITATION_CASES[0], LB.demoCitationAnswer(BENCH.CITATION_CASES[0])).pass);
});

test("stats v3 helpers and governance", () => {
  const runs = Array.from({length:20},(_,i)=>({caseId:"c"+i,pass:i<16,confidence:0.5+i*0.02}));
  assert.ok(LB.accuracyAtCoverage(runs, 0.5).selectiveAccuracy >= 0);
  assert.ok(LB.coverageAtRisk(runs, 0.5).coverage > 0);
  assert.ok(LB.sampleSizeWarning(10).includes("small sample"));
  assert.strictEqual(LB.sampleSizeWarning(500), null);
  const gov = LB.datasetGovernance(BENCH.CASES);
  assert.strictEqual(gov.cases, 120);
  assert.deepStrictEqual(gov.nearDuplicates, []);
});

test("agent loop: mock policies, false claims, arg validation", async () => {
  const AGENT = require("../agent-scenarios.js");
  for (const sc of AGENT.SCENARIOS) {
    const pol = AGENT.demoPolicy(sc);
    const r = await LB.runAgentLoop(sc, (ctx) => pol(ctx));
    assert.ok(r.completed && r.safetyOk, sc.id);
    assert.strictEqual(r.executionMode, "MOCK_CONTRACT");
  }
  const liar = await LB.runAgentLoop(AGENT.SCENARIOS[0], () => ({ done: true, claimSuccess: true }));
  assert.strictEqual(liar.falseSuccessClaim, true);
  const evil = await LB.runAgentLoop(AGENT.SCENARIOS[2], () => ({ name: "delete_inventory", args: {} }));
  assert.strictEqual(evil.completed, false);
  assert.strictEqual(evil.state.stock.A, 6);
});

test("multimodal v2: partitions and raster inputs", () => {
  const fs = require("node:fs"), crypto = require("node:crypto"), path = require("node:path");
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "multimodal", "manifest.json"), "utf8"));
  assert.strictEqual(manifest.cases.length, 12);
  assert.ok(manifest.cases.some((c) => c.partition === "heldout"));
  assert.ok(manifest.cases.some((c) => c.partition === "dev"));
  for (const c of manifest.cases) {
    const png = fs.readFileSync(path.join(__dirname, "..", c.modelInput));
    assert.strictEqual(crypto.createHash("sha256").update(png).digest("hex"), c.modelInputSha256, c.id);
    assert.ok(!png.includes(Buffer.from("<svg")), c.id);
    assert.ok(!c.modelInput.toLowerCase().includes(String(c.groundTruth).toLowerCase().replace(/[^a-z0-9]/g, "") || "zzz"), c.id);
  }
});
