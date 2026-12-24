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

// --- Phase A2 reconciliation script (static checks) ---
const a2 = readFileSync(new URL("../experiments/exp008/phase-a2-reconcile.ps1", import.meta.url), "utf8");
test("phase-a2 script is read-only, H:-only, executes nothing", () => {
  assert.match(a2, /WindowsBuiltInRole\]::Administrator/);
  assert.ok(a2.includes('$outDir = "H:\\lensbench-exp008"'));
  assert.match(a2, /FileMode\]::CreateNew/);
  assert.match(a2, /ReparsePoint/);
  assert.doesNotMatch(a2, /Start-Process|Invoke-WebRequest|Invoke-RestMethod|Stop-Service|Start-Service|Set-ExecutionPolicy|Remove-Item|Move-Item/i);
  assert.doesNotMatch(a2, /&\s*\$|llama-server\.exe\s+-|llama-cli\.exe\s+-/);
  assert.match(a2, /executed_processes: none/);
});
test("phase-a2 targets the named model assets and bounded roots", () => {
  assert.ok(a2.includes("H:\\Downloads\\Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf"));
  assert.ok(a2.includes("H:\\Downloads\\mmproj-Muse-Glimmer-1.5-30B-BF16.gguf"));
  assert.ok(a2.includes('"H:\\Llama"') && a2.includes('"H:\\AI_TOOLS"') && a2.includes('"H:\\Downloads"'));
  assert.match(a2, /-Depth 4/);
  assert.match(a2, /Select-Object -First 500/);
});
test("phase-a2 classifications never promote presence to loadable", () => {
  assert.match(a2, /FILE_PRESENT/);
  assert.match(a2, /HASH_VERIFIED/);
  assert.match(a2, /loadable: NOT_TESTED/);
  assert.match(a2, /live_model_verified: NOT_TESTED/);
  assert.match(a2, /live_gpu_verified: NOT_TESTED/);
  assert.match(a2, /completeness: NOT_VERIFIED/);
});
test("phase-a2 GGUF parser is bounded and allowlisted", () => {
  assert.match(a2, /kv_count_over_cap/);
  assert.match(a2, /TRUNCATED_AT_128MB_CAP/);
  assert.match(a2, /general\.architecture/);
  assert.doesNotMatch(a2, /\?\?|\?\.|&&|\|\|/);
});
