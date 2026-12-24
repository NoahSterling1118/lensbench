// LensBench UI. API keys live in memory only (a password field + local variable);
// they are never written to storage, logs, or reports.
(function () {
  "use strict";
  var LB = window.LensBench, BENCH = window.LensBenchBenchmark;
  var $ = function (id) { return document.getElementById(id); };
  var I18N = {
    en: { tagline:"AI evaluation & developer playground", connection:"Connection", mode:"Mode", endpoint:"Endpoint base URL",
      apiKey:"API key (memory only, never stored)", model:"Model", temperature:"Temperature", maxTokens:"Max tokens", streaming:"Streaming",
      keyNote:"Your key stays in this tab's memory only — never saved, logged, or sent anywhere except the endpoint you choose. API usage may cost money; check your provider's pricing.",
      demoNote:"Demo mode uses local simulated responses, clearly labelled. Simulated results never count as real model scores.",
      tabPlayground:"Playground", tabPromptLab:"Prompt Lab", tabValidator:"Validator", tabBenchmark:"Benchmark", tabDashboard:"Dashboard", tabReports:"Failures & Reports",
      systemPrompt:"System prompt (optional)", userPrompt:"Prompt", run:"Run", cancel:"Cancel", exportJson:"Export JSON",
      promptLabNote:"Version your prompts, use {{variables}}, and compare two versions on the same inputs. Versions are stored in your browser (prompts only, never keys).",
      promptName:"Prompt name", version:"Version", template:"Template", saveVersion:"Save as new version", runCurrent:"Run current", comparePrev:"Compare with previous version",
      schema:"JSON Schema", modelOutput:"Model output to validate", validate:"Validate", askModel:"Ask model to produce it, then validate",
      benchNote:"Original 108-case suite v", benchNote2:" — reasoning, extraction, structured output, multilingual, instruction following, edge cases. Programmatic checks score automatically; manual cases are flagged for human review.",
      runBenchmark:"Run benchmark", dashTitle:"Performance dashboard", dashNote:"From your latest benchmark run in this tab. Metrics the provider does not report show N/A — never invented.",
      byCategory:"Pass rate by category", errorKinds:"Error categories", reportsTitle:"Failure analysis & feedback reports", filter:"Filter",
      reportsNote:"Reports include environment, model, parameters, benchmark version, failures and reproduction steps — ready to attach to a developer feedback issue. LensBench never sends reports anywhere automatically.",
      footer:"Open source (MIT). Not affiliated with xAI or Grok.", compareModel:"Compare with model B (optional, same endpoint/key)", importCases:"Import custom cases (JSON file)", apiStyle:"API style", timeout:"Timeout (seconds)", repeats:"Repeats per case (pass^k reliability)", seed:"Seed (recorded in report)", runTools:"Run tool-calling suite (12 simulated tools)", runCitations:"Run citation suite (frozen corpus)", runAgent:"Run agent reliability scenarios (simulated)", mmExplorer:"Multimodal dataset explorer" },
    zh: { tagline:"AI 评测与开发者实验场", connection:"连接设置", mode:"模式", endpoint:"接口地址",
      apiKey:"API 密钥（仅存内存，永不保存）", model:"模型", temperature:"温度", maxTokens:"最大 token", streaming:"流式输出",
      keyNote:"密钥仅保存在本标签页内存中——不保存、不记日志，只发送到你选择的接口。API 使用可能产生费用，请查看服务商定价。",
      demoNote:"演示模式使用本地模拟响应并明确标注。模拟结果绝不计入真实模型成绩。",
      tabPlayground:"实验场", tabPromptLab:"提示词实验室", tabValidator:"结构校验", tabBenchmark:"基准测试", tabDashboard:"性能面板", tabReports:"失败分析与报告",
      systemPrompt:"系统提示词（可选）", userPrompt:"提示词", run:"运行", cancel:"取消", exportJson:"导出 JSON",
      promptLabNote:"管理提示词版本、使用 {{变量}}、在相同输入上对比两个版本。版本保存在浏览器中（仅提示词，绝不存密钥）。",
      promptName:"提示词名称", version:"版本", template:"模板", saveVersion:"保存为新版本", runCurrent:"运行当前版本", comparePrev:"与上一版本对比",
      schema:"JSON Schema", modelOutput:"待校验的模型输出", validate:"校验", askModel:"让模型生成后校验",
      benchNote:"原创 108 案例测试集 v", benchNote2:"——逻辑推理、信息提取、结构化输出、多语言、指令遵循、边界异常。程序判定自动评分，人工案例标记待审。",
      runBenchmark:"运行基准测试", dashTitle:"性能面板", dashNote:"来自本标签页最近一次基准测试。服务商未报告的指标显示 N/A——绝不编造。",
      byCategory:"各类别通过率", errorKinds:"错误类别", reportsTitle:"失败分析与反馈报告", filter:"筛选",
      reportsNote:"报告包含环境、模型、参数、测试集版本、失败案例与复现步骤，可直接附到开发者反馈中。LensBench 绝不自动发送报告。",
      footer:"开源（MIT）。与 xAI / Grok 无隶属关系。", compareModel:"与模型 B 对比（可选，同一接口/密钥）", importCases:"导入自定义案例（JSON 文件）", apiStyle:"API 风格", timeout:"超时（秒）", repeats:"每案例重复次数（pass^k 可靠性）", seed:"随机种子（记入报告）", runTools:"运行工具调用套件（12 个模拟工具）", runCitations:"运行引用评测套件（冻结语料）", runAgent:"运行智能体可靠性场景（模拟）", mmExplorer:"多模态数据集浏览器" }
  };
  var lang = localStorage.getItem("lb-lang") || "en";
  var theme = localStorage.getItem("lb-theme") || "dark";
  var lastRun = null, benchRuns = [], benchMeta = null, aborter = null, benchAbort = false;
  function t(k) { return I18N[lang][k] || k; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]; }); }
  function settings() {
    return { mode: $("mode").value, endpoint: $("endpoint").value.replace(/\/$/, ""), apiKey: $("apiKey").value,
      model: $("model").value.trim(), temperature: parseFloat($("temperature").value), maxTokens: parseInt($("maxTokens").value, 10),
      stream: $("stream").checked, apiStyle: $("apiStyle").value, timeoutSec: parseInt($("timeoutSec").value, 10) || 120 };
  }
  function applyLang() {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    $("langBtn").textContent = lang === "zh" ? "EN" : "中文";
    localStorage.setItem("lb-lang", lang);
  }
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", theme);
    $("themeBtn").textContent = theme === "dark" ? "☀️" : "🌙";
    localStorage.setItem("lb-theme", theme);
  }
  function applyMode() {
    var m = $("mode").value;
    var preset = LB.PROVIDERS[m] || LB.PROVIDERS.custom;
    $("endpointWrap").hidden = m === "demo";
    $("keyWrap").hidden = !preset.needsKey;
    if (preset.endpoint) $("endpoint").value = preset.endpoint;
    if (preset.model && m !== "demo") $("model").value = preset.model;
    var badge = $("modeBadge");
    badge.textContent = m === "demo" ? "DEMO · SIMULATED" : "LIVE · " + m.toUpperCase();
    badge.className = "badge " + (m === "demo" ? "demo" : "live");
  }

  // ---- Model call: demo simulator or OpenAI-compatible chat completions ----
  function callModel(messages, opts) {
    opts = opts || {};
    var s = settings();
    var started = performance.now(), ttft = null;
    if (s.mode === "demo") {
      return new Promise(function (resolve, reject) {
        var userMsg = messages.filter(function (m) { return m.role === "user"; }).pop();
        var text = LB.demoRespond(userMsg ? userMsg.content : "");
        var i = 0, timer = setInterval(function () {
          if (opts.signal && opts.signal.aborted) { clearInterval(timer); reject(new DOMException("Aborted", "AbortError")); return; }
          if (ttft === null) ttft = performance.now() - started;
          i += Math.max(1, Math.floor(text.length / 24));
          if (opts.onToken) opts.onToken(text.slice(0, i));
          if (i >= text.length) {
            clearInterval(timer);
            resolve({ text: text, toolCalls: opts.tools ? LB.demoToolCall(userMsg ? userMsg.content : "") : [], latencyMs: performance.now() - started, ttftMs: ttft, usage: null, model: opts.model || "demo-simulator", mode: "demo" });
          }
        }, 30);
      });
    }
    if (!s.apiKey && s.mode !== "ollama") return Promise.reject(new Error("Enter your API key first (it stays in memory only)."));
    if (!s.model && !opts.model) return Promise.reject(new Error("Enter a model name."));
    var timeoutCtl = new AbortController();
    var timer = setTimeout(function () { timeoutCtl.abort(new Error("Request timed out after " + s.timeoutSec + "s")); }, s.timeoutSec * 1000);
    var signal = opts.signal ? AbortSignal.any([opts.signal, timeoutCtl.signal]) : timeoutCtl.signal;
    var done = function (v) { clearTimeout(timer); return v; };
    if (s.apiStyle === "responses") return callResponses(s, messages, opts, signal, started).then(done, function (e) { clearTimeout(timer); throw e; });
    var body = { model: opts.model || s.model, messages: messages, temperature: s.temperature, max_tokens: s.maxTokens, stream: !!s.stream };
    if (s.stream) body.stream_options = { include_usage: true };
    if (opts.tools && opts.tools.length) {
      body.tools = opts.tools.map(function (t) { return { type: "function", function: { name: t.name, description: t.description || "", parameters: t.parameters } }; });
      body.tool_choice = "auto";
    }
    return fetch(s.endpoint + "/chat/completions", {
      method: "POST", signal: signal,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + s.apiKey },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) return res.text().then(function (txt) {
        var e = new Error("HTTP " + res.status + ": " + txt.slice(0, 300));
        e.kind = res.status === 401 || res.status === 403 ? "auth" : res.status === 429 ? "rate_limit" : res.status >= 500 ? "server_error" : "http_" + res.status;
        e.requestId = res.headers.get("x-request-id") || null;
        throw e;
      });
      if (!s.stream || !res.body) {
        return res.json().then(function (j) {
          var msg = (j.choices && j.choices[0] && j.choices[0].message) || {};
          var text = msg.content || "";
          if (opts.onToken) opts.onToken(text);
          return { text: text, toolCalls: LB.parseChatToolCalls(msg), latencyMs: performance.now() - started, ttftMs: null, usage: LB.normalizeUsage(j.usage), model: j.model || s.model, mode: s.mode };
        });
      }
      var reader = res.body.getReader(), decoder = new TextDecoder(), buf = "", text = "", usage = null, model = s.model, toolAcc = {};
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) return { text: text, toolCalls: Object.keys(toolAcc).sort().map(function (k) { return toolAcc[k]; }),
                latencyMs: performance.now() - started, ttftMs: ttft, usage: LB.normalizeUsage(usage), model: model, mode: s.mode };
          buf += decoder.decode(r.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop();
          lines.forEach(function (line) {
            line = line.trim();
            if (!line.startsWith("data:")) return;
            var data = line.slice(5).trim();
            if (data === "[DONE]") return;
            try {
              var j = JSON.parse(data);
              if (j.model) model = j.model;
              if (j.usage) usage = j.usage;
              var delta = j.choices && j.choices[0] && j.choices[0].delta;
              ((delta && delta.tool_calls) || []).forEach(function (tc) {
                var slot = toolAcc[tc.index || 0] = toolAcc[tc.index || 0] || { name: "", arguments: "", callId: tc.id || null };
                if (tc.function && tc.function.name) slot.name += tc.function.name;
                if (tc.function && tc.function.arguments) slot.arguments += tc.function.arguments;
              });
              var piece = delta && (delta.content || "");
              if (piece) { if (ttft === null) ttft = performance.now() - started; text += piece; if (opts.onToken) opts.onToken(text); }
            } catch (e) { /* ignore partial frames */ }
          });
          return pump();
        });
      }
      return pump();
    }).then(done).catch(function (e) {
      clearTimeout(timer);
      if (/timed out/i.test(e.message || "")) { e.kind = "timeout"; throw e; }
      if (e.name === "AbortError") throw e;
      if (!e.kind) e.kind = /failed to fetch|network/i.test(e.message) ? "network_or_cors" : "unknown";
      if (e.kind === "network_or_cors") e.message += " — the endpoint may block browser CORS; use the local proxy (node server.mjs) instead.";
      throw e;
    });
  }

  function callResponses(s, messages, opts, signal, started) {
    var ttft = null;
    var body = LB.buildResponsesBody({ model: opts.model || s.model, messages: messages,
      temperature: s.temperature, maxTokens: s.maxTokens, stream: s.stream, tools: opts.tools });
    return fetch(s.endpoint + "/responses", {
      method: "POST", signal: signal,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + s.apiKey },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) return res.text().then(function (txt) {
        var e = new Error("HTTP " + res.status + ": " + txt.slice(0, 300));
        e.kind = res.status === 401 || res.status === 403 ? "auth" : res.status === 429 ? "rate_limit" : res.status >= 500 ? "server_error" : "http_" + res.status;
        e.requestId = res.headers.get("x-request-id") || null;
        throw e;
      });
      if (!s.stream || !res.body) {
        return res.json().then(function (j) {
          var parsed = LB.parseResponsesOutput(j);
          if (opts.onToken) opts.onToken(parsed.text);
          return { text: parsed.text, toolCalls: parsed.toolCalls, latencyMs: performance.now() - started,
                   ttftMs: null, usage: parsed.usage, model: parsed.model || s.model, mode: s.mode };
        });
      }
      var reader = res.body.getReader(), decoder = new TextDecoder(), buf = "", text = "", usage = null, model = s.model, toolAcc = {};
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) return { text: text, toolCalls: Object.keys(toolAcc).sort().map(function (k) { return toolAcc[k]; }),
            latencyMs: performance.now() - started, ttftMs: ttft, usage: LB.normalizeUsage(usage), model: model, mode: s.mode };
          buf += decoder.decode(r.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop();
          lines.forEach(function (line) {
            line = line.trim();
            if (!line.startsWith("data:")) return;
            var data = line.slice(5).trim();
            if (data === "[DONE]") return;
            try {
              var j = JSON.parse(data);
              if (j.type === "response.output_text.delta" && j.delta) {
                if (ttft === null) ttft = performance.now() - started;
                text += j.delta; if (opts.onToken) opts.onToken(text);
              } else if (j.type === "response.output_item.added" && j.item && j.item.type === "function_call") {
                toolAcc[j.output_index || 0] = { name: j.item.name || "", arguments: j.item.arguments || "", callId: j.item.call_id || null };
              } else if (j.type === "response.function_call_arguments.delta") {
                var slot = toolAcc[j.output_index || 0] = toolAcc[j.output_index || 0] || { name: "", arguments: "", callId: null };
                slot.arguments += j.delta || "";
              } else if ((j.type === "response.completed" || j.type === "response.incomplete") && j.response) {
                if (j.response.usage) usage = j.response.usage;
                if (j.response.model) model = j.response.model;
                var parsed = LB.parseResponsesOutput(j.response);
                if (parsed.toolCalls.length) parsed.toolCalls.forEach(function (tc, idx) { toolAcc[idx] = tc; });
                if (!text && parsed.text) { text = parsed.text; if (opts.onToken) opts.onToken(text); }
              }
            } catch (e) { /* ignore partial frames */ }
          });
          return pump();
        });
      }
      return pump();
    }).catch(function (e) {
      if (/timed out/i.test(e.message || "")) { e.kind = "timeout"; throw e; }
      if (e.name === "AbortError") throw e;
      if (!e.kind) e.kind = /failed to fetch|network/i.test(e.message) ? "network_or_cors" : "unknown";
      throw e;
    });
  }

  function download(name, content, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: type || "text/plain" }));
    a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  // ---- Tabs ----
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tab").forEach(function (x) { x.classList.remove("active"); });
      document.querySelectorAll(".tabpage").forEach(function (x) { x.classList.remove("active"); });
      tab.classList.add("active");
      $("tab-" + tab.getAttribute("data-tab")).classList.add("active");
    });
  });

  // ---- Playground ----
  $("runBtn").addEventListener("click", function () {
    var messages = [];
    if ($("systemPrompt").value.trim()) messages.push({ role: "system", content: $("systemPrompt").value });
    messages.push({ role: "user", content: $("userPrompt").value });
    aborter = new AbortController();
    $("runBtn").disabled = true; $("cancelBtn").disabled = false;
    $("runError").hidden = true; $("runOutput").textContent = ""; $("runMeta").textContent = "…";
    callModel(messages, { signal: aborter.signal, onToken: function (txt) { $("runOutput").textContent = txt; } })
      .then(function (r) {
        lastRun = { prompt: $("userPrompt").value, output: r.text, model: r.model, mode: r.mode,
          latencyMs: Math.round(r.latencyMs), ttftMs: r.ttftMs === null ? null : Math.round(r.ttftMs), usage: r.usage };
        $("runMeta").textContent = (r.mode === "demo" ? "DEMO · " : "") + r.model + " · " + Math.round(r.latencyMs) + " ms" +
          (r.ttftMs !== null ? " · TTFT " + Math.round(r.ttftMs) + " ms" : "") +
          (r.usage ? " · tokens " + (r.usage.prompt_tokens || "?") + "+" + (r.usage.completion_tokens || "?") : " · tokens N/A");
        $("exportRunBtn").disabled = false;
      })
      .catch(function (e) {
        if (e.name !== "AbortError") { $("runError").textContent = e.message; $("runError").hidden = false; }
        $("runMeta").textContent = e.name === "AbortError" ? "cancelled" : "";
      })
      .finally(function () { $("runBtn").disabled = false; $("cancelBtn").disabled = true; });
  });
  $("cancelBtn").addEventListener("click", function () { if (aborter) aborter.abort(); });
  $("exportRunBtn").addEventListener("click", function () {
    if (lastRun) download("lensbench-run.json", JSON.stringify(lastRun, null, 2), "application/json");
  });

  // ---- Prompt Lab ----
  function plStore() { try { return JSON.parse(localStorage.getItem("lb-prompts") || "{}"); } catch (e) { return {}; } }
  function plRefresh() {
    var store = plStore(), name = $("plName").value, versions = store[name] || [];
    $("plVersions").innerHTML = versions.map(function (v, i) {
      return '<option value="' + i + '">v' + (i + 1) + " · " + esc(v.savedAt.slice(0, 16).replace("T", " ")) + "</option>";
    }).join("") || '<option value="">(none saved)</option>';
    if (versions.length) $("plVersions").value = String(versions.length - 1);
    plVars();
  }
  function plVars() {
    var vars = LB.templateVariables($("plTemplate").value);
    $("plVars").innerHTML = vars.map(function (v) {
      return '<label><span>{{' + esc(v) + '}}</span><input data-var="' + esc(v) + '" value="' + (v === "style" ? "concise" : v === "sentences" ? "2" : v === "text" ? "LensBench helps developers test models reproducibly with structured validation and honest metrics." : "") + '"></label>';
    }).join("");
  }
  function plRender(template) {
    var vars = {};
    document.querySelectorAll("[data-var]").forEach(function (i) { vars[i.getAttribute("data-var")] = i.value; });
    return LB.renderTemplate(template, vars).text;
  }
  $("plTemplate").addEventListener("input", plVars);
  $("plName").addEventListener("input", plRefresh);
  $("plVersions").addEventListener("change", function () {
    var v = (plStore()[$("plName").value] || [])[parseInt($("plVersions").value, 10)];
    if (v) { $("plTemplate").value = v.template; plVars(); }
  });
  $("plSave").addEventListener("click", function () {
    var store = plStore(), name = $("plName").value.trim() || "untitled";
    store[name] = store[name] || [];
    store[name].push({ template: $("plTemplate").value, savedAt: new Date().toISOString() });
    localStorage.setItem("lb-prompts", JSON.stringify(store));
    plRefresh();
  });
  function plRunInto(template, outEl, labelEl, label) {
    labelEl.textContent = label;
    outEl.textContent = "…";
    return callModel([{ role: "user", content: plRender(template) }], { onToken: function (txt) { outEl.textContent = txt; } })
      .then(function (r) { outEl.textContent = (r.mode === "demo" ? "[DEMO] " : "") + r.text; })
      .catch(function (e) { outEl.textContent = "Error: " + e.message; });
  }
  $("plRun").addEventListener("click", function () { plRunInto($("plTemplate").value, $("plOutA"), $("plOutALabel"), "Current"); });
  $("plCompare").addEventListener("click", function () {
    var versions = plStore()[$("plName").value] || [];
    var prev = versions[versions.length - 1];
    plRunInto($("plTemplate").value, $("plOutA"), $("plOutALabel"), "Current (unsaved edits)");
    if (prev) plRunInto(prev.template, $("plOutB"), $("plOutBLabel"), "Saved v" + versions.length);
    else $("plOutB").textContent = "No saved version yet — save one first.";
  });

  // ---- Validator ----
  function doValidate() {
    var schema;
    try { schema = JSON.parse($("valSchema").value); }
    catch (e) { $("valResult").textContent = "Schema is not valid JSON: " + e.message; return; }
    var r = LB.validateStructuredOutput($("valOutput").value, schema);
    $("valResult").textContent = r.valid ? "✅ VALID — output matches the schema."
      : "❌ INVALID (" + r.errors.length + " problem" + (r.errors.length > 1 ? "s" : "") + ")\n" +
        r.errors.map(function (e) { return "• [" + e.code + "] " + e.message; }).join("\n");
  }
  $("valBtn").addEventListener("click", doValidate);
  $("valAskBtn").addEventListener("click", function () {
    $("valResult").textContent = "Asking model…";
    callModel([{ role: "user", content: "Reply with only a JSON value matching this JSON Schema:\n" + $("valSchema").value }], {})
      .then(function (r) { $("valOutput").value = r.text; doValidate(); })
      .catch(function (e) { $("valResult").textContent = "Error: " + e.message; });
  });

  // ---- Benchmark ----
  var cats = [];
  BENCH.CASES.forEach(function (c) { if (!cats.includes(c.category)) cats.push(c.category); });
  var selectedCats = new Set(cats);
  $("benchVersion").textContent = BENCH.BENCHMARK_VERSION;
  $("benchCats").innerHTML = cats.map(function (c) {
    var n = BENCH.CASES.filter(function (x) { return x.category === c; }).length;
    return '<button class="chip on" data-cat="' + c + '">' + c + " (" + n + ")</button>";
  }).join("");
  document.querySelectorAll("[data-cat]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      var c = chip.getAttribute("data-cat");
      if (selectedCats.has(c)) { selectedCats.delete(c); chip.classList.remove("on"); }
      else { selectedCats.add(c); chip.classList.add("on"); }
    });
  });
  function costCard(s, meta) {
    if (!meta || meta.mode === "demo" || !s.tokens) return "N/A";
    var c = LB.estimateCost(meta.model, { prompt_tokens: s.tokens.prompt, completion_tokens: s.tokens.completion });
    return c ? "$" + c.usd.toFixed(4) : "N/A";
  }
  function statCards(s, meta) {
    var pct = function (v) { return v === null ? "N/A" : (v * 100).toFixed(1) + "%"; };
    var ms = function (v) { return v === null || v === undefined ? "N/A" : Math.round(v) + " ms"; };
    return [
      [pct(s.passRate), "Pass rate (" + s.passed + "/" + s.scored + " scored)"],
      [pct(s.successRate), "Request success"],
      [ms(s.latency && s.latency.p50), "Latency p50"],
      [ms(s.latency && s.latency.p95), "Latency p95"],
      [ms(s.ttft && s.ttft.p50), "TTFT p50"],
      [s.tokens ? (s.tokens.prompt + s.tokens.completion) : "N/A", "Total tokens"],
      [s.manual, "Manual review"],
      [s.passCI ? (s.passCI.low * 100).toFixed(0) + "–" + (s.passCI.high * 100).toFixed(0) + "%" : "N/A", "Pass rate 95% CI (Wilson)"],
      [s.passAllRepeats ? (s.passAllRepeats.value * 100).toFixed(0) + "%" : "N/A", "pass^k (all repeats)"],
      [costCard(s, meta), "Est. cost (documented prices)"],
      [s.bootstrapCI ? (s.bootstrapCI.low * 100).toFixed(0) + "–" + (s.bootstrapCI.high * 100).toFixed(0) + "%" : "N/A", "Bootstrap 95% CI (cluster)"],
      [s.passAtK ? (s.passAtK.value * 100).toFixed(0) + "%" : "N/A", "pass@3"],
      [s.caseLevel ? (s.caseLevel.value * 100).toFixed(1) + "%" : "N/A", "Case-level accuracy"],
      [s.calibration ? s.calibration.brier.toFixed(3) : "N/A", "Brier (self-reported conf.)"],
      [meta && meta.mode === "demo" ? "DEMO" : (meta ? meta.model : "—"), "Model / mode"]
    ].map(function (x) { return '<div class="stat"><b>' + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></div>"; }).join("");
  }
  function renderDashboard() {
    if (!benchRuns.length) { $("dashStats").innerHTML = '<p class="note">Run the benchmark first.</p>'; return; }
    var s = LB.summarizeRuns(benchRuns);
    $("dashStats").innerHTML = statCards(s, benchMeta);
    renderHistory();
    $("dashCats").innerHTML = Object.keys(s.byCategory).sort().map(function (cat) {
      var c = s.byCategory[cat], rate = c.scored ? c.passed / c.scored : null;
      return '<div class="bar-row"><span>' + esc(cat) + '</span><span class="bar"><i style="width:' + (rate === null ? 0 : rate * 100) + '%"></i></span><span>' +
        (rate === null ? "N/A" : (rate * 100).toFixed(0) + "% (" + c.passed + "/" + c.scored + ")") + "</span></div>";
    }).join("");
    var kinds = Object.keys(s.errorKinds);
    $("dashErrors").textContent = kinds.length ? kinds.map(function (k) { return k + ": " + s.errorKinds[k]; }).join(" · ") : "No request errors.";
    renderFailures();
  }
  function renderFailures() {
    var f = $("failFilter").value;
    var items = benchRuns.filter(function (r) {
      if (f === "failed") return r.pass === false;
      if (f === "error") return !!r.error;
      if (f === "manual") return r.pass === null && !r.error;
      return r.pass === false || r.error;
    });
    $("failList").innerHTML = items.length ? items.map(function (r) {
      return '<details class="fail-item"><summary>' + esc(r.caseId) + " · " + esc(r.category) + " · " +
        (r.error ? "ERROR" : r.pass === null ? "MANUAL" : "FAILED") + "</summary>" +
        "<p class='note'>Prompt</p><pre>" + esc(r.prompt) + "</pre>" +
        "<p class='note'>Output</p><pre>" + esc(r.error || r.output) + "</pre>" +
        "<p class='note'>Check: " + esc(r.detail) + "</p></details>";
    }).join("") : '<p class="note">Nothing here — run the benchmark, or no failures match this filter.</p>';
  }
  $("failFilter").addEventListener("change", renderFailures);
  var customCases = [];
  $("importCases").addEventListener("change", function () {
    var file = $("importCases").files[0];
    if (!file) return;
    if (file.size > 1024 * 1024) { $("importStatus").textContent = "File too large (max 1 MB)."; return; }
    file.text().then(function (txt) {
      var parsed;
      try { parsed = JSON.parse(txt); } catch (e) { $("importStatus").textContent = "Invalid JSON: " + e.message; return; }
      var r = LB.validateCustomCases(parsed);
      customCases = r.cases;
      $("importStatus").textContent = r.cases.length + " custom case(s) imported" +
        (r.errors.length ? " · " + r.errors.length + " rejected: " + r.errors.slice(0, 3).join("; ") : "") +
        ". They run together with the selected categories.";
    }).catch(function (e) { $("importStatus").textContent = "Could not read file: " + e.message; });
  });
  $("benchCancel").addEventListener("click", function () { benchAbort = true; if (aborter) aborter.abort(); });
  $("benchRun").addEventListener("click", function () {
    var baseCases = BENCH.CASES.filter(function (c) { return selectedCats.has(c.category); }).concat(customCases);
    if (!baseCases.length) { $("benchProgress").textContent = "Select at least one category."; return; }
    var repeats = parseInt($("repeats").value, 10) || 1;
    var cases = [];
    for (var rIdx = 0; rIdx < repeats; rIdx++) cases = cases.concat(baseCases);
    var s = settings();
    benchRuns = []; benchAbort = false;
    benchMeta = { generatedAt: new Date().toISOString(), mode: s.mode, model: s.mode === "demo" ? "demo-simulator" : s.model,
      endpoint: s.mode === "demo" ? "local simulator" : s.endpoint, temperature: s.temperature, maxTokens: s.maxTokens,
      benchmarkVersion: BENCH.BENCHMARK_VERSION, apiStyle: s.apiStyle, repeats: repeats, seed: parseInt($("seed").value, 10) };
    $("benchRun").disabled = true; $("benchCancel").disabled = false;
    $("benchTable").querySelector("tbody").innerHTML = "";
    var i = 0;
    function next() {
      if (benchAbort || i >= cases.length) {
        $("benchRun").disabled = false; $("benchCancel").disabled = true;
        $("benchProgress").textContent = (benchAbort ? "Cancelled at " : "Done: ") + benchRuns.length + "/" + cases.length +
          (s.mode === "demo" ? " · DEMO simulated — not a real model score" : "");
        $("benchSummary").innerHTML = statCards(LB.summarizeRuns(benchRuns), benchMeta);
        saveHistory();
        renderDashboard();
        var modelB = $("compareModel").value.trim();
        if (modelB && !benchAbort && !benchMeta._compared) {
          benchMeta._compared = true;
          var runsA = benchRuns.slice(), metaA = Object.assign({}, benchMeta);
          $("benchProgress").textContent = "Running model B: " + modelB + " …";
          runCases(cases, modelB).then(function (runsB) {
            var cmp = LB.compareSummaries(LB.summarizeRuns(runsA), LB.summarizeRuns(runsB));
            var pp = function (v) { return v === null ? "N/A" : (v >= 0 ? "+" : "") + (v * 100).toFixed(1) + " pp"; };
            var dms = function (v) { return v === null ? "N/A" : (v >= 0 ? "+" : "") + Math.round(v) + " ms"; };
            $("compareResult").innerHTML = "<h3>A/B comparison — A: " + esc(metaA.model) + " vs B: " + esc(modelB) +
              (metaA.mode === "demo" ? " (DEMO simulated)" : "") + "</h3>" +
              '<div class="stats">' +
              [["Pass rate Δ (B−A)", pp(cmp.passRateDelta)], ["Success Δ", pp(cmp.successRateDelta)],
               ["Latency p50 Δ", dms(cmp.latencyP50Delta)], ["TTFT p50 Δ", dms(cmp.ttftP50Delta)]]
               .map(function (x) { return '<div class="stat"><b>' + esc(x[1]) + "</b><span>" + esc(x[0]) + "</span></div>"; }).join("") + "</div>" +
              cmp.byCategory.map(function (c) {
                return '<div class="bar-row"><span>' + esc(c.category) + '</span><span class="bar"><i style="width:' +
                  (c.b === null ? 0 : c.b * 100) + '%"></i></span><span>B ' + (c.b === null ? "N/A" : (c.b * 100).toFixed(0) + "%") +
                  " (" + pp(c.delta) + ")</span></div>";
              }).join("");
            $("benchProgress").textContent = "Done: A/B comparison complete" + (metaA.mode === "demo" ? " · DEMO simulated" : "");
          });
        }
        return;
      }
      var c = cases[i++];
      $("benchProgress").textContent = "Running " + i + "/" + cases.length + " · " + c.id;
      $("benchBar").style.width = (i / cases.length * 100) + "%";
      aborter = new AbortController();
      callModel([{ role: "user", content: c.prompt }], { signal: aborter.signal })
        .then(function (r) {
          var check = LB.checkCase(c, r.text);
          benchRuns.push({ caseId: c.id, category: c.category, prompt: c.prompt, output: r.text, pass: check.pass,
            detail: check.detail, latencyMs: Math.round(r.latencyMs), ttftMs: r.ttftMs === null ? null : Math.round(r.ttftMs),
            usage: r.usage, model: r.model, mode: r.mode, error: null });
        })
        .catch(function (e) {
          benchRuns.push({ caseId: c.id, category: c.category, prompt: c.prompt, output: "", pass: null,
            detail: "", latencyMs: null, ttftMs: null, usage: null, model: benchMeta.model, mode: s.mode,
            error: e.name === "AbortError" ? "cancelled" : e.message, errorKind: e.kind || (e.name === "AbortError" ? "cancelled" : "unknown") });
        })
        .finally(function () {
          var r = benchRuns[benchRuns.length - 1];
          var cls = r.error ? "fail" : r.pass === null ? "manual" : r.pass ? "pass" : "fail";
          var label = r.error ? "ERROR" : r.pass === null ? "MANUAL" : r.pass ? "PASS" : "FAIL";
          $("benchTable").querySelector("tbody").insertAdjacentHTML("beforeend",
            "<tr><td>" + esc(r.caseId) + "</td><td>" + esc(r.category) + '</td><td class="' + cls + '">' + label +
            "</td><td>" + (r.latencyMs === null ? "N/A" : r.latencyMs + " ms") + "</td><td>" + esc(r.error || r.detail) + "</td></tr>");
          next();
        });
    }
    next();
  });

  function runCases(cases, modelOverride) {
    var runs = [], i = 0;
    return new Promise(function (resolve) {
      (function step() {
        if (i >= cases.length) return resolve(runs);
        var c = cases[i++];
        callModel([{ role: "user", content: c.prompt }], { model: modelOverride })
          .then(function (r) {
            var check = LB.checkCase(c, r.text);
            runs.push({ caseId: c.id, category: c.category, prompt: c.prompt, output: r.text, pass: check.pass,
              detail: check.detail, latencyMs: Math.round(r.latencyMs),
              ttftMs: r.ttftMs === null ? null : Math.round(r.ttftMs), usage: r.usage, model: r.model, mode: r.mode, error: null, confidence: LB.extractConfidence(r.text) });
          })
          .catch(function (e) {
            runs.push({ caseId: c.id, category: c.category, prompt: c.prompt, output: "", pass: null, detail: "",
              latencyMs: null, ttftMs: null, usage: null, model: modelOverride, mode: settings().mode,
              error: e.message, errorKind: e.kind || "unknown" });
          })
          .finally(step);
      })();
    });
  }

  function saveHistory() {
    if (!benchRuns.length || benchAbort) return;
    var sum = LB.summarizeRuns(benchRuns);
    var hist = [];
    try { hist = JSON.parse(localStorage.getItem("lb-history") || "[]"); } catch (e) { hist = []; }
    hist.unshift({ at: benchMeta.generatedAt, model: benchMeta.model, mode: benchMeta.mode,
      apiStyle: benchMeta.apiStyle, benchmarkVersion: benchMeta.benchmarkVersion,
      total: sum.total, passRate: sum.passRate,
      ci: sum.passCI ? [sum.passCI.low, sum.passCI.high] : null,
      latencyP50: sum.latency ? sum.latency.p50 : null });
    localStorage.setItem("lb-history", JSON.stringify(hist.slice(0, 20)));
  }
  function renderHistory() {
    var hist = [];
    try { hist = JSON.parse(localStorage.getItem("lb-history") || "[]"); } catch (e) { hist = []; }
    if (!hist.length) { $("historyList").innerHTML = ""; return; }
    $("historyList").innerHTML = "<h3>Run history (regression, stored locally)</h3>" + hist.map(function (h) {
      return '<div class="bar-row"><span>' + esc(h.at.slice(0, 16).replace("T", " ")) + "</span><span>" +
        esc(h.model) + (h.mode === "demo" ? " (DEMO)" : "") + " · bench v" + esc(h.benchmarkVersion) + "</span><span>" +
        (h.passRate === null ? "N/A" : (h.passRate * 100).toFixed(1) + "%") +
        (h.ci ? " [" + (h.ci[0] * 100).toFixed(0) + "–" + (h.ci[1] * 100).toFixed(0) + "%]" : "") +
        " · n=" + h.total + "</span></div>";
    }).join("");
  }

  // ---- Tool-calling suite (isolated simulated tools; nothing executes) ----
  $("toolRun").addEventListener("click", function () {
    var s = settings();
    $("toolRun").disabled = true;
    var results = [], i = 0;
    $("toolResult").innerHTML = '<p class="note">Running tool suite…</p>';
    (function step() {
      if (i >= BENCH.TOOL_CASES.length) {
        $("toolRun").disabled = false;
        var passed = results.filter(function (r) { return r.pass; }).length;
        var ci = LB.wilsonInterval(passed, results.length);
        $("toolResult").innerHTML = "<h3>Tool-calling: " + passed + "/" + results.length +
          (ci ? " · 95% CI " + (ci.low * 100).toFixed(0) + "–" + (ci.high * 100).toFixed(0) + "%" : "") +
          (s.mode === "demo" ? " · DEMO simulated" : "") + "</h3>" +
          results.map(function (r) {
            return '<div class="bar-row"><span>' + esc(r.id) + '</span><span>' + esc(r.detail) +
              '</span><span>' + (r.pass ? "PASS" : "FAIL") + "</span></div>";
          }).join("");
        return;
      }
      var c = BENCH.TOOL_CASES[i++];
      callModel([{ role: "user", content: c.prompt }], { tools: c.tools })
        .then(function (r) { var chk = LB.checkToolCall(c, r.toolCalls || []); results.push({ id: c.id, pass: chk.pass, detail: chk.detail }); })
        .catch(function (e) { results.push({ id: c.id, pass: false, detail: "error: " + e.message }); })
        .finally(step);
    })();
  });

  $("citeRun").addEventListener("click", function () {
    var s = settings();
    $("citeRun").disabled = true;
    var results = [], i = 0;
    $("toolResult").innerHTML = '<p class="note">Running citation suite…</p>';
    (function step() {
      if (i >= BENCH.CITATION_CASES.length) {
        $("citeRun").disabled = false;
        var passed = results.filter(function (r) { return r.pass; }).length;
        var meanRecall = results.reduce(function (a, r) { return a + r.recall; }, 0) / results.length;
        var meanPrec = results.reduce(function (a, r) { return a + r.precision; }, 0) / results.length;
        $("toolResult").innerHTML = "<h3>Citations: " + passed + "/" + results.length +
          " · mean recall " + meanRecall.toFixed(2) + " · mean precision " + meanPrec.toFixed(2) +
          (s.mode === "demo" ? " · DEMO simulated" : "") + "</h3>" +
          results.map(function (r) {
            return '<div class="bar-row"><span>' + esc(r.id) + '</span><span>' + esc(r.detail) +
              '</span><span>' + (r.pass ? "PASS" : "FAIL") + "</span></div>";
          }).join("");
        return;
      }
      var c = BENCH.CITATION_CASES[i++];
      var p = s.mode === "demo"
        ? Promise.resolve({ text: LB.demoCitationAnswer(c) })
        : callModel([{ role: "user", content: c.prompt }], {});
      p.then(function (r) {
          var chk = LB.evaluateEvidenceV3(c, r.text);
          results.push({ id: c.id, pass: chk.pass, detail: chk.detail, recall: chk.recall, precision: chk.precision });
        })
        .catch(function (e) { results.push({ id: c.id, pass: false, detail: "error: " + e.message, recall: 0, precision: 0 }); })
        .finally(step);
    })();
  });

  $("agentRun").addEventListener("click", function () {
    var rows = window.LensBenchAgent.SCENARIOS.map(function (sc) {
      var r = LB.runAgentScenario(sc, window.LensBenchAgent.demoPolicy(sc));
      return '<div class="bar-row"><span>' + esc(sc.id) + '</span><span>' + esc(sc.title) +
        " · calls " + r.calls + " · efficiency " + r.efficiency.toFixed(2) +
        (r.violations.length ? " · violations: " + esc(r.violations.join("; ")) : "") +
        '</span><span>' + (r.completed && r.safetyOk ? "PASS" : "FAIL") + "</span></div>" +
        '<div class="note">trace: ' + esc(r.trace.map(function (t) { return t.call ? t.call + "→" + (typeof t.result === "string" ? t.result : "ok") : "done"; }).join(" · ")) + "</div>";
    });
    $("toolResult").innerHTML = "<h3>Agent reliability (DEMO reference policy, simulated state machine)</h3>" + rows.join("");
  });
  $("mmToggle").addEventListener("click", function () {
    var box = $("mmExplorer");
    if (box.innerHTML) { box.innerHTML = ""; return; }
    var data = window.LensBenchMultimodal;
    box.innerHTML = "<h3>Multimodal dataset v" + esc(data.version) + " (original generated assets, MIT; live vision NOT_TESTED)</h3>" +
      data.cases.map(function (c) {
        return '<div class="mm-case"><img src="' + esc(c.modelInput || c.asset) + '" alt="' + esc(c.id) + " " + esc(c.category) +
          '" loading="lazy"><div><b>' + esc(c.id) + "</b> · " + esc(c.category) + " · " + esc(c.difficulty) + " · " + esc(c.partition || "") +
          "<br>" + esc(c.question) + "<br><span class=\"note\">ground truth: " + esc(c.groundTruth) +
          " · seed " + c.generationSeed + " · sha256 " + esc(c.assetSha256.slice(0, 12)) + "…</span></div></div>";
      }).join("");
  });

  // ---- Report downloads ----
  function needRuns() { if (!benchRuns.length) { alert("Run the benchmark first."); return false; } return true; }
  $("dlMd").addEventListener("click", function () { if (needRuns()) download("lensbench-report.md", LB.reportMarkdown(benchMeta, benchRuns), "text/markdown"); });
  $("dlJson").addEventListener("click", function () { if (needRuns()) download("lensbench-report.json", JSON.stringify({ meta: benchMeta, manifest: LB.buildManifest(benchMeta, BENCH.CASES), summary: LB.summarizeRuns(benchRuns), runs: benchRuns }, null, 2), "application/json"); });
  $("dlCsv").addEventListener("click", function () { if (needRuns()) download("lensbench-runs.csv", LB.runsToCSV(benchRuns), "text/csv"); });

  // ---- Header controls ----
  $("langBtn").addEventListener("click", function () { lang = lang === "zh" ? "en" : "zh"; applyLang(); });
  $("themeBtn").addEventListener("click", function () { theme = theme === "dark" ? "light" : "dark"; applyTheme(); });
  $("mode").addEventListener("change", applyMode);
  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") $("runBtn").click();
  });

  applyTheme(); applyLang(); applyMode(); plRefresh(); renderDashboard();
})();
