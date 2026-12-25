// Static security audit for EXPERIMENT_008 Phase A inventory script.
// The script targets the Owner's Windows workstation and is never
// executed here; these checks pin its safety contract in source form.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ps1 = readFileSync(new URL("../experiments/exp008/phase-a-inventory.ps1", import.meta.url), "utf8");
const config = readFileSync(new URL("../experiments/exp008/experiment-config.md", import.meta.url), "utf8");

test("phase-a script enforces PS 5.1 x64 non-administrator", () => {
  assert.match(ps1, /PSVersion\.Major -ne 5/);
  assert.match(ps1, /Is64BitProcess/);
  assert.match(ps1, /WindowsBuiltInRole\]::Administrator/);
});

test("phase-a script writes only a new unique file on H:", () => {
  assert.ok(ps1.includes('$outDir = "H:\\lensbench-exp008"'));
  assert.match(ps1, /ReparsePoint/);
  assert.match(ps1, /FileMode\]::CreateNew/);
  assert.doesNotMatch(ps1, /Tee-Object|-Append|Out-File|Set-Content|Add-Content/);
  assert.ok(!ps1.includes('"C:\\'));
});

test("phase-a script has no network, download, service, registry or policy changes", () => {
  assert.doesNotMatch(ps1, /Invoke-WebRequest|Invoke-RestMethod|Start-BitsTransfer|curl|wget/i);
  assert.doesNotMatch(ps1, /Stop-Service|Start-Service|Restart-Service|Set-Service/i);
  assert.doesNotMatch(ps1, /Set-ItemProperty|New-ItemProperty|reg\.exe|Set-ExecutionPolicy/i);
  assert.doesNotMatch(ps1, /\[Environment\]::SetEnvironmentVariable|setx/i);
  assert.doesNotMatch(ps1, /Remove-Item|Move-Item|Rename-Item/i);
});

test("phase-a script never invokes a runtime or model inference", () => {
  assert.doesNotMatch(ps1, /&\s*ollama|&\s*llama|ollama list|ollama ps|ollama run/i);
  assert.match(ps1, /runtime_responding: NOT_TESTED_PHASE_A/);
  assert.match(ps1, /model_loadable: NOT_TESTED_PHASE_A/);
  assert.match(ps1, /model_identity_confirmed: false/);
  assert.match(ps1, /model_file_fingerprint_confirmed: false/);
});

test("phase-a script collects no GPU UUID, process list, or account name", () => {
  assert.doesNotMatch(ps1, /--query-gpu=[^"]*uuid|query-compute-apps|process_name/i);
  assert.match(ps1, /%USERPROFILE%/);
});

test("only executed process is nvidia-smi by resolved path with timeout", () => {
  assert.match(ps1, /\$psi\.FileName = \$smi\.ResolvedPath/);
  assert.match(ps1, /WaitForExit\(30000\)/);
  assert.doesNotMatch(ps1, /Start-Process/);
});

test("experiment config states provider seed/token semantics honestly", () => {
  assert.match(config, /NOT equivalent across runtimes/);
  assert.match(config, /options\.seed/);
  assert.match(config, /TensorRT-LLM \/ NIM seed support is NOT_VERIFIED/);
  assert.match(config, /num_ctx=4096/);
  assert.match(config, /missing = null/);
});

// --- REVISION 3: executable resolution gate (adversarial) ---
// These are static source checks plus a specification model of the
// fail-closed decision table. They do not execute PowerShell and do
// not represent the Owner's workstation.

test("resolution gate accepts only CommandType=Application", () => {
  assert.match(ps1, /CommandType -ne \[System\.Management\.Automation\.CommandTypes\]::Application/);
  assert.match(ps1, /command_type_not_application/);
});

test("resolution gate validates path, existence, readability, SHA256", () => {
  assert.match(ps1, /IsPathRooted/);
  assert.match(ps1, /invalid_path/);
  assert.match(ps1, /Test-Path -LiteralPath \$path -PathType Leaf/);
  assert.match(ps1, /missing_executable/);
  assert.match(ps1, /unreadable_executable/);
  assert.match(ps1, /sha256_unavailable/);
  assert.ok(ps1.includes('^[0-9a-f]{64}$'));
});

test("nvidia-smi executes only the accepted resolved path", () => {
  assert.match(ps1, /Resolve-Application "nvidia-smi" \$true/);
  assert.match(ps1, /\$psi\.FileName = \$smi\.ResolvedPath/);
  assert.doesNotMatch(ps1, /\$psi\.FileName = \$smi\.Source/);
  assert.match(ps1, /nvidia_smi: NOT_AVAILABLE reason=/);
  assert.match(ps1, /nvidia_smi_resolved_path_redacted:/);
  assert.match(ps1, /nvidia_smi_path_redaction_applied:/);
});

test("specification model: adversarial command types never execute", () => {
  // Mirror of the script's decision table, in evaluation order.
  const decide = ({ found = true, type = "Application", rooted = true, exe = true, leaf = true, readable = true, sha = true }) => {
    if (!found) return "not_found";
    if (type !== "Application") return "command_type_not_application";
    if (!rooted) return "invalid_path";
    if (!exe) return "invalid_path_not_exe";
    if (!leaf) return "missing_executable";
    if (!readable) return "unreadable_executable";
    if (!sha) return "sha256_unavailable";
    return "accepted";
  };
  assert.equal(decide({ type: "Alias" }), "command_type_not_application");
  assert.equal(decide({ type: "Function" }), "command_type_not_application");
  assert.equal(decide({ type: "ExternalScript" }), "command_type_not_application");
  assert.equal(decide({ type: "Cmdlet" }), "command_type_not_application");
  assert.equal(decide({ found: false }), "not_found");
  assert.equal(decide({ rooted: false }), "invalid_path");
  assert.equal(decide({ exe: false }), "invalid_path_not_exe");
  assert.equal(decide({ leaf: false }), "missing_executable");
  assert.equal(decide({ readable: false }), "unreadable_executable");
  assert.equal(decide({ sha: false }), "sha256_unavailable");
  assert.equal(decide({}), "accepted");
  // Every rejection reason in the model exists verbatim in the script.
  for (const reason of ["not_found", "command_type_not_application", "invalid_path",
    "invalid_path_not_exe", "missing_executable", "unreadable_executable", "sha256_unavailable"]) {
    assert.ok(ps1.includes(`"${reason}"`), `script missing reason ${reason}`);
  }
});

test("script contains no PowerShell 7-only syntax (static inspection)", () => {
  assert.doesNotMatch(ps1, /\?\?|\?\.|&&|\|\|/);
  assert.doesNotMatch(ps1, /ForEach-Object\s+-Parallel/);
  assert.doesNotMatch(ps1, /\bternary\b/);
});

// --- REVISION 4: honest report field semantics ---
test("redacted paths are never labelled as exact raw paths", () => {
  // Previous misleading semantics must not return.
  assert.doesNotMatch(ps1, /nvidia_smi_resolved_path:/);
  assert.doesNotMatch(ps1, /nvidia_smi_display_path:/);
  assert.doesNotMatch(ps1, /_display_path:/);
  assert.doesNotMatch(ps1, /tool_\$\{tool\}_resolved_path:/);
  // Honest fields present for nvidia-smi and inventoried tools.
  assert.match(ps1, /nvidia_smi_resolved_path_redacted:/);
  assert.match(ps1, /nvidia_smi_path_redaction_applied:/);
  assert.match(ps1, /nvidia_smi_sha256:/);
  assert.match(ps1, /nvidia_smi_command_type:/);
  assert.match(ps1, /tool_\$\{tool\}_resolved_path_redacted:/);
  assert.match(ps1, /tool_\$\{tool\}_path_redaction_applied:/);
  // Redaction flag derives from an actual path comparison.
  assert.match(ps1, /RedactionApplied = \(\$result\.DisplayPath -ne \$path\)/);
  // Execution still uses the exact validated in-memory path, not the
  // redacted display value.
  assert.match(ps1, /\$psi\.FileName = \$smi\.ResolvedPath/);
  assert.doesNotMatch(ps1, /\$psi\.FileName = \$smi\.DisplayPath/);
});

// --- Phase A2 independent asset inventory (static checks) ---
const a2 = readFileSync(new URL("../experiments/exp008/phase-a2-assets.ps1", import.meta.url), "utf8");
test("phase-a2 scope is only the two independent LensBench roots", () => {
  assert.ok(a2.includes('"H:\\LENSBENCH"'));
  assert.ok(a2.includes('"H:\\lensbench-exp008"'));
  assert.doesNotMatch(a2, /H:\\\\(Llama|AI_TOOLS|Downloads)/);
  assert.doesNotMatch(a2, /LocModel|Muse-Glimmer/i);
});
test("phase-a2 is read-only, executes nothing, bounded hashing", () => {
  assert.match(a2, /WindowsBuiltInRole\]::Administrator/);
  assert.match(a2, /FileMode\]::CreateNew/);
  assert.match(a2, /ReparsePoint/);
  assert.match(a2, /NOT_COMPUTED_OVER_100MB_BOUND/);
  assert.match(a2, /executed_processes: none/);
  assert.doesNotMatch(a2, /Start-Process|Invoke-WebRequest|Invoke-RestMethod|Stop-Service|Start-Service|Set-ExecutionPolicy|Remove-Item|Move-Item/i);
});
test("phase-a2 verifies Phase A report identity without re-inventory", () => {
  assert.ok(a2.includes("phase-a-inventory-20261224T175138Z.txt"));
  assert.match(a2, /phase_a_report_sha256:/);
  assert.match(a2, /HASH_VERIFIED/);
});
test("phase-a2 classifications never promote presence to loadable", () => {
  assert.match(a2, /classification=FILE_PRESENT provenance=UNKNOWN license=UNKNOWN/);
  assert.match(a2, /model_identity: NOT_VERIFIED/);
  assert.match(a2, /model_loadable: NOT_TESTED/);
  assert.match(a2, /runtime_execution_verified: NOT_TESTED/);
  assert.match(a2, /live_gpu_verified: NOT_TESTED/);
  assert.doesNotMatch(a2, /\?\?|\?\.|&&|\|\|/);
});

// --- Phase A2 audit correction: actual work bounds ---
// Constants are extracted from the script itself; the traversal and
// parser algorithms are then executed against adversarial inputs in
// a specification model using those exact constants. This proves
// the bound logic; it does not execute PowerShell.
const capMatch = a2.match(/MaxExaminedFiles = (\d+)/);
const depthMatch = a2.match(/MaxDepth = (\d+)/);
const budgetMatch = a2.match(/GgufWorkBudget = (\d+)/);

test("traversal constants are the required bounds, no unbounded enumeration", () => {
  assert.equal(Number(capMatch[1]), 1000);
  assert.equal(Number(depthMatch[1]), 5);
  assert.doesNotMatch(a2, /-Recurse/);
  assert.doesNotMatch(a2, /Select-Object -First/);
  assert.match(a2, /scan_status: TRUNCATED/);
  assert.match(a2, /scan_status: COMPLETED/);
  assert.match(a2, /scan_skipped_reparse_directory:/);
});

test("bounded traversal model: cap, depth, reparse, determinism", () => {
  const CAP = Number(capMatch[1]), MAXD = Number(depthMatch[1]);
  // Adversarial tree: 3 roots worth of files, deep nesting, reparse dir.
  const makeTree = () => {
    const dir = (name, files, dirs = [], reparse = false) => ({ name, files, dirs, reparse });
    let deep = dir("d9", ["deep.gguf"]);
    for (let d = 8; d >= 1; d--) deep = dir("d" + d, [], [deep]);
    return dir("root",
      Array.from({ length: 600 }, (_, i) => "f" + String(i).padStart(4, "0") + ".txt"),
      [dir("a", Array.from({ length: 600 }, (_, i) => "a" + i + ".exe")),
       dir("link", ["evil.exe"], [], true),
       deep]);
  };
  const scan = (roots) => {
    let examined = 0, truncated = false, reparseSkipped = 0;
    const visited = [];
    for (const root of roots) {
      if (truncated) break;
      const stack = [{ node: root, depth: 0 }];
      while (stack.length && !truncated) {
        const { node, depth } = stack.pop();
        const sub = [];
        const children = [
          ...node.files.map((f) => ({ name: f, file: true })),
          ...node.dirs.map((d) => ({ name: d.name, dir: d })),
        ].sort((x, y) => x.name.localeCompare(y.name));
        for (const c of children) {
          if (c.dir) {
            if (c.dir.reparse) reparseSkipped++;
            else if (depth + 1 <= MAXD) sub.push(c.dir);
          } else {
            if (examined >= CAP) { truncated = true; break; }
            examined++; visited.push(c.name);
          }
        }
        for (let i = sub.length - 1; i >= 0; i--) stack.push({ node: sub[i], depth: depth + 1 });
      }
    }
    return { examined, truncated, reparseSkipped, visited };
  };
  const r = scan([makeTree(), makeTree()]);
  assert.equal(r.examined, 1000);           // hard cap across roots
  assert.equal(r.truncated, true);          // truncation recorded
  assert.ok(!r.visited.includes("evil.exe")); // reparse never entered
  assert.ok(!r.visited.includes("deep.gguf")); // depth bound holds
  const small = scan([{ name: "r", files: ["x.exe"], dirs: [] }]);
  assert.deepEqual([small.examined, small.truncated], [1, false]); // completes honestly
  const again = scan([makeTree(), makeTree()]);
  assert.deepEqual(again.visited, r.visited); // deterministic order
});

test("GGUF parser work budget rejects adversarial arrays up front", () => {
  const BUDGET = Number(budgetMatch[1]);
  assert.ok(BUDGET <= 50000, "budget must be substantially below 10M");
  assert.doesNotMatch(a2, /10000000/);
  assert.match(a2, /NOT_PARSED_LIMIT/);
  // Model of Add-GgufWork + up-front array rejection.
  const parse = (kv) => {
    let used = 0;
    const add = (u) => { used += u; if (used > BUDGET) throw new Error("NOT_PARSED_LIMIT"); };
    try {
      for (const item of kv) {
        add(1);
        if (item.array !== undefined) {
          if (item.array > BUDGET - used) throw new Error("NOT_PARSED_LIMIT");
          for (let i = 0; i < item.array; i++) add(1);
        } else if (item.string !== undefined) add(1 + Math.floor(item.string / 4096));
      }
      return { status: "PARSED_OK", used };
    } catch (e) { return { status: e.message, used }; }
  };
  assert.equal(parse([{ array: 10000000 }]).status, "NOT_PARSED_LIMIT");
  assert.equal(parse([{ array: 200000 }]).status, "NOT_PARSED_LIMIT"); // tokenizer-scale
  assert.ok(parse([{ array: 10000000 }]).used <= BUDGET); // rejected before looping
  assert.equal(parse([{ string: 32 }, { array: 100 }, { string: 64 }]).status, "PARSED_OK");
  // One malformed file cannot abort the inventory: parser is wrapped.
  assert.match(a2, /try \{ Inspect-GgufHeader \$e\.FullName \}/);
});

// --- EXP008 cancellation + local cleanup script ---
const cleanup = readFileSync(new URL("../experiments/exp008/exp008-local-cleanup.ps1", import.meta.url), "utf8");
const cancel = readFileSync(new URL("../experiments/exp008/CANCELLATION.md", import.meta.url), "utf8");
test("cleanup script is inventory-first and scope-locked", () => {
  assert.ok(cleanup.includes('"H:\\LENSBENCH\\experiments\\exp008"'));
  assert.ok(cleanup.includes('"H:\\lensbench-exp008"'));
  assert.match(cleanup, /param\(\[switch\]\$Execute\)/);
  assert.match(cleanup, /INVENTORY_ONLY nothing deleted/);
  assert.doesNotMatch(cleanup, /Remove-Item[^\n]*-Recurse/);
  assert.match(cleanup, /UNCERTAIN_QUARANTINE/);
  assert.match(cleanup, /RETAIN_PHASE_A_EVIDENCE/);
  assert.match(cleanup, /phase-a-inventory-20261224T175138Z\.txt/);
  assert.doesNotMatch(cleanup, /Start-Process|Invoke-WebRequest|Stop-Service/i);
});
test("cancellation record is explicit and preserves history", () => {
  assert.match(cancel, /PERMANENTLY_CANCELLED/);
  assert.match(cancel, /EXP008_PHASE_A2=ABANDONED/);
  assert.match(cancel, /EXP008_PHASE_D=CANCELLED/);
  assert.match(cancel, /PASS_OWNER_EXECUTED/);
});
