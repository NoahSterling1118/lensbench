# LensBench EXPERIMENT_008 Phase A - READ-ONLY environment inventory
# Owner-operated. Windows PowerShell 5.1 x64, non-administrator (enforced).
# Writes ONLY one new report file under H:\lensbench-exp008\ .
# Never writes to C:. No installs, downloads, network access, service
# changes, registry/PATH/environment changes, or model inference.
# Missing values are reported as NOT_AVAILABLE. No automatic retries.
# The only external process executed is nvidia-smi (resolved full path,
# 30 s timeout). Runtimes are NOT invoked: an executable on disk does
# not prove a responding runtime, and a model listing does not prove
# a loadable model. Those states stay NOT_TESTED until the Phase D gate.
$ErrorActionPreference = "Stop"

# --- Gate 1: exact host contract (PowerShell 5.1, 64-bit, non-admin) ---
if ($PSVersionTable.PSVersion.Major -ne 5 -or $PSVersionTable.PSVersion.Minor -ne 1) {
  Write-Host "BLOCKED: requires Windows PowerShell 5.1"; exit 3
}
if (-not [Environment]::Is64BitProcess) {
  Write-Host "BLOCKED: requires 64-bit PowerShell"; exit 3
}
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host "BLOCKED: run non-elevated (non-administrator)"; exit 3
}

# --- Gate 2: output restricted to a real directory on H: ---
$outDir = "H:\lensbench-exp008"
if (-not (Test-Path -LiteralPath "H:\")) { Write-Host "BLOCKED: H: not available"; exit 2 }
if (Test-Path -LiteralPath $outDir) {
  $dirItem = Get-Item -LiteralPath $outDir -Force
  if (-not $dirItem.PSIsContainer) { Write-Host "BLOCKED: $outDir exists and is not a directory"; exit 2 }
  if ($dirItem.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    Write-Host "BLOCKED: $outDir is a reparse point (junction/symlink); refusing redirected writes"; exit 2
  }
} else {
  New-Item -ItemType Directory -Path $outDir | Out-Null
}
$resolvedDir = (Get-Item -LiteralPath $outDir).FullName
if (-not $resolvedDir.StartsWith("H:\", [StringComparison]::OrdinalIgnoreCase)) {
  Write-Host "BLOCKED: output directory resolved outside H:"; exit 2
}

# --- Unique deterministic report name; never overwrite or append ---
$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$report = Join-Path $outDir ("phase-a-inventory-" + $stamp + ".txt")
$suffix = 1
while (Test-Path -LiteralPath $report) {
  $report = Join-Path $outDir ("phase-a-inventory-" + $stamp + "-" + $suffix.ToString("000") + ".txt")
  $suffix++
}
# CreateNew fails rather than truncating if the name was taken meanwhile.
$stream = [IO.File]::Open($report, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
$writer = New-Object IO.StreamWriter($stream, (New-Object Text.UTF8Encoding($false)))
function Log($s) { $writer.WriteLine([string]$s); Write-Host $s }
function Redact($p) {
  # Never record the account name embedded in profile paths.
  if ($null -eq $p) { return "NOT_AVAILABLE" }
  $profile = [Environment]::GetFolderPath("UserProfile")
  if ($profile -and $p.StartsWith($profile, [StringComparison]::OrdinalIgnoreCase)) {
    return "%USERPROFILE%" + $p.Substring($profile.Length)
  }
  return $p
}
function FileSha256($p) {
  try { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  catch { return "NOT_AVAILABLE" }
}

try {
  Log "=== LensBench EXP008 Phase A inventory (read-only) ==="
  Log ("timestamp_utc: " + (Get-Date).ToUniversalTime().ToString("o"))
  Log ("powershell: " + $PSVersionTable.PSVersion.ToString() + " " + $PSVersionTable.PSEdition + " 64bit=" + [Environment]::Is64BitProcess)
  Log "elevated_administrator: false (enforced)"
  try {
    $os = Get-CimInstance Win32_OperatingSystem
    Log ("windows: " + $os.Caption + " " + $os.Version)
    Log ("ram_total_gb: " + [math]::Round($os.TotalVisibleMemorySize / 1MB, 1))
    Log ("ram_free_gb: " + [math]::Round($os.FreePhysicalMemory / 1MB, 1))
  } catch { Log "windows: NOT_AVAILABLE"; Log "ram: NOT_AVAILABLE" }
  try {
    $h = Get-PSDrive H
    Log ("h_free_gb: " + [math]::Round($h.Free / 1GB, 1))
  } catch { Log "h_free_gb: NOT_AVAILABLE" }

  # --- GPU: sole executed external process, full path, hard timeout ---
  # No GPU UUID and no per-process list: persistent hardware IDs and
  # running-process names are personal data Phase A does not need.
  $smi = Get-Command nvidia-smi -ErrorAction SilentlyContinue
  if ($smi) {
    Log ("nvidia_smi_path: " + (Redact $smi.Source))
    Log ("nvidia_smi_sha256: " + (FileSha256 $smi.Source))
    $psi = New-Object Diagnostics.ProcessStartInfo
    $psi.FileName = $smi.Source
    $psi.Arguments = "--query-gpu=name,driver_version,memory.total,memory.used,temperature.gpu,power.draw,utilization.gpu --format=csv"
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $proc = [Diagnostics.Process]::Start($psi)
    $stdout = $proc.StandardOutput.ReadToEndAsync()
    $stderr = $proc.StandardError.ReadToEndAsync()
    if (-not $proc.WaitForExit(30000)) {
      $proc.Kill()
      Log "nvidia_smi_query: TIMEOUT_30S (own child process terminated; no retry)"
    } else {
      Log "--- nvidia-smi gpu query ---"
      foreach ($line in ($stdout.Result -split "`r?`n")) { if ($line) { Log $line } }
      if ($stderr.Result) { Log ("nvidia_smi_stderr: " + $stderr.Result.Trim()) }
      Log ("nvidia_smi_exit_code: " + $proc.ExitCode)
    }
  } else { Log "nvidia_smi: NOT_AVAILABLE" }

  # --- Tools/runtimes: presence + identity of the file only ---
  # Installed != executable found != responding. Nothing here is run,
  # so no loopback network call can auto-start a runtime service or
  # write runtime logs under the user profile on C:.
  foreach ($tool in @("ollama", "llama-cli", "llama-server", "nvcc", "python", "node", "docker", "wsl")) {
    $c = Get-Command $tool -ErrorAction SilentlyContinue
    if ($c) {
      Log ("tool_${tool}_executable_found: true")
      Log ("tool_${tool}_path: " + (Redact $c.Source))
      Log ("tool_${tool}_sha256: " + (FileSha256 $c.Source))
      try { Log ("tool_${tool}_file_version: " + (Get-Item -LiteralPath $c.Source).VersionInfo.FileVersion) }
      catch { Log ("tool_${tool}_file_version: NOT_AVAILABLE") }
    } else {
      Log ("tool_${tool}_executable_found: false")
    }
  }
  Log "runtime_installed: NOT_CONFIRMED (executable presence is not installation proof)"
  Log "runtime_responding: NOT_TESTED_PHASE_A (no runtime invoked; Phase D gate)"
  Log "model_loadable: NOT_TESTED_PHASE_A (no inference in Phase A)"

  # --- Existing Ollama models: manifest filenames only, read-only ---
  # Reads (never writes) the default model store if present. Manifest
  # names show a model was pulled; they do not confirm model identity
  # or file integrity, so both stay explicitly unconfirmed.
  $manifestRoot = Join-Path ([Environment]::GetFolderPath("UserProfile")) ".ollama\models\manifests"
  if (Test-Path -LiteralPath $manifestRoot) {
    $manifests = Get-ChildItem -LiteralPath $manifestRoot -Recurse -File -ErrorAction SilentlyContinue
    if ($manifests) {
      foreach ($m in $manifests) {
        $rel = $m.FullName.Substring($manifestRoot.Length).TrimStart("\")
        Log ("ollama_model_manifest_found: " + $rel + " bytes=" + $m.Length + " manifest_sha256=" + (FileSha256 $m.FullName))
      }
    } else { Log "ollama_model_manifest_found: none" }
  } else { Log "ollama_model_manifest_found: NOT_AVAILABLE (default store absent)" }
  Log "model_identity_confirmed: false (manifest name only)"
  Log "model_file_fingerprint_confirmed: false (blob hashing deferred to Phase D gate)"
  Log "=== end (no changes made beyond this report file) ==="
} finally {
  $writer.Flush(); $writer.Dispose(); $stream.Dispose()
}
Write-Host "Report: $report"
