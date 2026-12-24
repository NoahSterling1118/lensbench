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
  assert.match(ps1, /\$psi\.FileName = \$smi\.Source/);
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
