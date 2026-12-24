#!/usr/bin/env node
// LensBench CLI — headless evaluation for local use and CI.
// Zero dependencies. Demo mode is a deterministic simulator (labelled DEMO).
// Live mode calls an OpenAI-compatible endpoint YOU configure; the API key
// comes from the environment only (LENSBENCH_API_KEY) and is never printed.
//
// Usage:
//   node cli.mjs run [--mode demo|live] [--categories a,b] [--repeats 3]
//                    [--seed 42] [--format md|json|csv] [--out report.md]
//                    [--threshold 0.5] [--endpoint URL] [--model NAME]
//                    [--api-style chat|responses] [--config config.json]
//   node cli.mjs tools [--mode demo|live] ...
//   node cli.mjs citations [--mode demo|live] ...
//   node cli.mjs compare reportA.json reportB.json
// Exit code 1 when pass rate is below --threshold (CI regression gate).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const LB = require("./logic.js");
const BENCH = require("./benchmarks.js");

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      args[key] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
    } else args._.push(a);
  }
  return args;
}

async function callModel(cfg, prompt, tools) {
  const started = Date.now();
  if (cfg.mode === "demo") {
    return { text: LB.demoRespond(prompt), toolCalls: tools ? LB.demoToolCall(prompt) : [],
             latencyMs: 1, ttftMs: 1, usage: null, model: "demo-simulator" };
  }
  const key = process.env.LENSBENCH_API_KEY || "";
  if (!key && !cfg.endpoint.includes("127.0.0.1")) throw new Error("Set LENSBENCH_API_KEY in the environment.");
  const headers = { "Content-Type": "application/json", Authorization: "Bearer " + key };
  if (cfg.apiStyle === "responses") {
    const body = LB.buildResponsesBody({ model: cfg.model, messages: [{ role: "user", content: prompt }],
      temperature: cfg.temperature, maxTokens: cfg.maxTokens, stream: false, tools });
    const res = await fetch(cfg.endpoint + "/responses", { method: "POST", headers, body: JSON.stringify(body),
      signal: AbortSignal.timeout(cfg.timeoutSec * 1000) });
    if (!res.ok) throw new Error("HTTP " + res.status + ": " + (await res.text()).slice(0, 200));
    const parsed = LB.parseResponsesOutput(await res.json());
    return { text: parsed.text, toolCalls: parsed.toolCalls, latencyMs: Date.now() - started,
             ttftMs: null, usage: parsed.usage, model: parsed.model || cfg.model };
  }
  const body = { model: cfg.model, messages: [{ role: "user", content: prompt }],
    temperature: cfg.temperature, max_tokens: cfg.maxTokens, stream: false };
  if (tools && tools.length) {
    body.tools = tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description || "", parameters: t.parameters } }));
    body.tool_choice = "auto";
  }
  const res = await fetch(cfg.endpoint + "/chat/completions", { method: "POST", headers, body: JSON.stringify(body),
    signal: AbortSignal.timeout(cfg.timeoutSec * 1000) });
  if (!res.ok) throw new Error("HTTP " + res.status + ": " + (await res.text()).slice(0, 200));
  const j = await res.json();
  const msg = (j.choices && j.choices[0] && j.choices[0].message) || {};
  return { text: msg.content || "", toolCalls: LB.parseChatToolCalls(msg),
           latencyMs: Date.now() - started, ttftMs: null, usage: LB.normalizeUsage(j.usage), model: j.model || cfg.model };
}

function loadConfig(args) {
  let cfg = { mode: "demo", categories: null, repeats: 1, seed: 42, format: "md", out: null,
              threshold: null, endpoint: "https://api.grok.com/v1", model: "grok-4.7",
              apiStyle: "chat", temperature: 0, maxTokens: 512, timeoutSec: 120 };
  if (args.config) Object.assign(cfg, JSON.parse(readFileSync(args.config, "utf8")));
  for (const k of ["mode", "format", "out", "endpoint", "model"]) if (args[k]) cfg[k] = args[k];
  if (args["api-style"]) cfg.apiStyle = args["api-style"];
  if (args.categories) cfg.categories = String(args.categories).split(",").map((x) => x.trim());
  if (args.repeats) cfg.repeats = parseInt(args.repeats, 10);
  if (args.seed) cfg.seed = parseInt(args.seed, 10);
  if (args.threshold) cfg.threshold = parseFloat(args.threshold);
  return cfg;
}

async function runSuite(cfg, kind) {
  let cases, check;
  if (kind === "tools") {
    cases = BENCH.TOOL_CASES;
    check = async (c) => {
      const r = await callModel(cfg, c.prompt, c.tools);
      const chk = LB.checkToolCall(c, r.toolCalls);
      return { ...r, pass: chk.pass, detail: chk.detail };
    };
  } else if (kind === "citations") {
    cases = BENCH.CITATION_CASES;
    check = async (c) => {
      const r = cfg.mode === "demo"
        ? { text: LB.demoCitationAnswer(c), toolCalls: [], latencyMs: 1, ttftMs: 1, usage: null, model: "demo-simulator" }
        : await callModel(cfg, c.prompt);
      const chk = LB.evaluateCitations(c, r.text);
      return { ...r, pass: chk.pass, detail: chk.detail };
    };
  } else {
    cases = BENCH.CASES.filter((c) => !cfg.categories || cfg.categories.includes(c.category));
    check = async (c) => {
      const r = await callModel(cfg, c.prompt);
      const chk = LB.checkCase(c, r.text);
      return { ...r, pass: chk.pass, detail: chk.detail };
    };
  }
  const runs = [];
  for (let rep = 0; rep < cfg.repeats; rep++) {
    for (const c of cases) {
      try {
        const r = await check(c);
        runs.push({ caseId: c.id, category: c.category, prompt: c.prompt, output: r.text,
          pass: r.pass, detail: r.detail, latencyMs: r.latencyMs, ttftMs: r.ttftMs,
          usage: r.usage, model: r.model, mode: cfg.mode, error: null,
          confidence: LB.extractConfidence(r.text) });
      } catch (e) {
        runs.push({ caseId: c.id, category: c.category, prompt: c.prompt, output: "", pass: null,
          detail: "", latencyMs: null, ttftMs: null, usage: null, model: cfg.model,
          mode: cfg.mode, error: e.message, errorKind: "cli" });
      }
    }
  }
  const meta = { generatedAt: new Date().toISOString(), mode: cfg.mode,
    model: cfg.mode === "demo" ? "demo-simulator" : cfg.model,
    returnedModel: runs.find((r) => r.model) ? runs.find((r) => r.model).model : null,
    endpoint: cfg.mode === "demo" ? "local simulator" : cfg.endpoint,
    temperature: cfg.temperature, maxTokens: cfg.maxTokens, apiStyle: cfg.apiStyle,
    repeats: cfg.repeats, seed: cfg.seed, benchmarkVersion: BENCH.BENCHMARK_VERSION };
  const manifest = LB.buildManifest(meta, cases);
  const summary = LB.summarizeRuns(runs);
  return { meta, manifest, summary, runs };
}

function emit(cfg, result) {
  let out;
  if (cfg.format === "json") out = JSON.stringify(result, null, 2);
  else if (cfg.format === "csv") out = LB.runsToCSV(result.runs);
  else out = LB.reportMarkdown(result.meta, result.runs) +
    "\n## Experiment manifest\n\n```json\n" + JSON.stringify(result.manifest, null, 2) + "\n```\n";
  if (cfg.out) { writeFileSync(cfg.out, out); console.error("Wrote " + cfg.out); }
  else process.stdout.write(out.endsWith("\n") ? out : out + "\n");
  const s = result.summary;
  console.error(`LensBench ${cfg.mode}${cfg.mode === "demo" ? " (SIMULATED)" : ""}: ` +
    `pass ${s.passed}/${s.scored} (${s.passRate === null ? "N/A" : (s.passRate * 100).toFixed(1) + "%"})` +
    (s.bootstrapCI ? ` bootstrap95% [${(s.bootstrapCI.low * 100).toFixed(0)}–${(s.bootstrapCI.high * 100).toFixed(0)}%]` : ""));
  if (cfg.threshold !== null && (s.passRate === null || s.passRate < cfg.threshold)) {
    console.error(`FAIL: pass rate below threshold ${cfg.threshold}`);
    process.exit(1);
  }
}

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0] || "run";
if (cmd === "compare") {
  const a = JSON.parse(readFileSync(args._[1], "utf8"));
  const b = JSON.parse(readFileSync(args._[2], "utf8"));
  const paired = LB.pairedComparison(a.runs, b.runs);
  const manifestDiff = a.manifest && b.manifest ? LB.diffManifests(a.manifest, b.manifest) : [];
  console.log(JSON.stringify({ pairedComparison: paired, manifestDiff }, null, 2));
} else if (["run", "tools", "citations"].includes(cmd)) {
  const cfg = loadConfig(args);
  emit(cfg, await runSuite(cfg, cmd === "run" ? "benchmark" : cmd));
} else {
  console.error("Commands: run | tools | citations | compare <a.json> <b.json>");
  process.exit(2);
}
