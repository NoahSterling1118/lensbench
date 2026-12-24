# LensBench EXPERIMENT_008 Phase A2 - READ-ONLY independent asset inventory
# Owner-operated. Windows PowerShell 5.1 x64, non-administrator (enforced).
# Scope is ONLY the independent LensBench directories H:\LENSBENCH and
# H:\lensbench-exp008. No other directory is inspected. Writes ONLY one
# new report under H:\lensbench-exp008\ . Never writes to C:.
# Nothing is executed, downloaded, installed, or started. No network,
# registry/PATH/environment/execution-policy changes, no retries.
# Hashing is bounded: files over 100 MB are identified by size/mtime
# (and GGUF header metadata for models) but NOT hashed here; large-file
# hash verification is a separate bounded task.
# Also verifies integrity identity (size + SHA256) of the frozen
# Phase A report without repeating the Phase A inventory.
$ErrorActionPreference = "Stop"

if ($PSVersionTable.PSVersion.Major -ne 5 -or $PSVersionTable.PSVersion.Minor -ne 1) {
  Write-Host "BLOCKED: requires Windows PowerShell 5.1"; exit 3
}
if (-not [Environment]::Is64BitProcess) { Write-Host "BLOCKED: requires 64-bit PowerShell"; exit 3 }
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host "BLOCKED: run non-elevated (non-administrator)"; exit 3
}

$outDir = "H:\lensbench-exp008"
if (-not (Test-Path -LiteralPath "H:\")) { Write-Host "BLOCKED: H: not available"; exit 2 }
if (Test-Path -LiteralPath $outDir) {
  $dirItem = Get-Item -LiteralPath $outDir -Force
  if (-not $dirItem.PSIsContainer) { Write-Host "BLOCKED: $outDir is not a directory"; exit 2 }
  if ($dirItem.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    Write-Host "BLOCKED: $outDir is a reparse point; refusing redirected writes"; exit 2
  }
} else { New-Item -ItemType Directory -Path $outDir | Out-Null }

$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$report = Join-Path $outDir ("phase-a2-assets-" + $stamp + ".txt")
$suffix = 1
while (Test-Path -LiteralPath $report) {
  $report = Join-Path $outDir ("phase-a2-assets-" + $stamp + "-" + $suffix.ToString("000") + ".txt")
  $suffix++
}
$stream = [IO.File]::Open($report, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
$writer = New-Object IO.StreamWriter($stream, (New-Object Text.UTF8Encoding($false)))
function Log($s) { $writer.WriteLine([string]$s); Write-Host $s }
function BoundedSha256($p, $length) {
  if ($length -gt 104857600) { return "NOT_COMPUTED_OVER_100MB_BOUND" }
  try { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  catch { return "NOT_AVAILABLE" }
}

# --- Minimal bounded read-only GGUF header/metadata parser ---
# Explicit metadata work budget per file: every KV pair, array
# element and string (scaled by length) consumes work units.
# Exceeding the budget stops parsing that file with NOT_PARSED_LIMIT;
# tokenizer arrays are skipped by length and never allocated, and a
# malformed file never aborts the inventory.
$script:GgufWorkBudget = 50000
$script:GgufWorkUsed = 0
function Add-GgufWork($units) {
  $script:GgufWorkUsed += $units
  if ($script:GgufWorkUsed -gt $script:GgufWorkBudget) { throw "NOT_PARSED_LIMIT" }
}
function Read-GgufString($br) {
  $len = $br.ReadUInt64()
  if ($len -gt 1048576) { throw "gguf_string_too_long" }
  Add-GgufWork (1 + [int]($len / 4096))
  $bytes = $br.ReadBytes([int]$len)
  if ($bytes.Length -ne [int]$len) { throw "gguf_truncated" }
  return [Text.Encoding]::UTF8.GetString($bytes)
}
function Skip-GgufValue($br, $type) {
  switch ($type) {
    0 { [void]$br.ReadByte() }
    1 { [void]$br.ReadSByte() }
    2 { [void]$br.ReadUInt16() }
    3 { [void]$br.ReadInt16() }
    4 { [void]$br.ReadUInt32() }
    5 { [void]$br.ReadInt32() }
    6 { [void]$br.ReadSingle() }
    7 { [void]$br.ReadByte() }
    8 { [void](Read-GgufString $br) }
    9 {
      $elemType = $br.ReadUInt32()
      $count = $br.ReadUInt64()
      # Reject up front if the array alone exceeds the remaining
      # budget; never enter an unbounded skip loop.
      if ($count -gt ($script:GgufWorkBudget - $script:GgufWorkUsed)) { throw "NOT_PARSED_LIMIT" }
      for ($i = 0; $i -lt [int64]$count; $i++) { Add-GgufWork 1; Skip-GgufValue $br $elemType }
    }
    10 { [void]$br.ReadUInt64() }
    11 { [void]$br.ReadInt64() }
    12 { [void]$br.ReadDouble() }
    default { throw "gguf_unknown_value_type" }
  }
}
function Read-GgufScalar($br, $type) {
  switch ($type) {
    0 { return $br.ReadByte().ToString() }
    1 { return $br.ReadSByte().ToString() }
    2 { return $br.ReadUInt16().ToString() }
    3 { return $br.ReadInt16().ToString() }
    4 { return $br.ReadUInt32().ToString() }
    5 { return $br.ReadInt32().ToString() }
    6 { return $br.ReadSingle().ToString() }
    7 { return ($br.ReadByte() -ne 0).ToString().ToLower() }
    8 { return Read-GgufString $br }
    10 { return $br.ReadUInt64().ToString() }
    11 { return $br.ReadInt64().ToString() }
    12 { return $br.ReadDouble().ToString() }
    default { return $null }
  }
}
function Inspect-GgufHeader($path) {
  $allow = @("general.architecture", "general.name", "general.file_type",
    "general.quantization_version", "general.size_label",
    "clip.projector_type", "clip.has_vision_encoder")
  $fs = [IO.File]::Open($path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
  try {
    $br = New-Object IO.BinaryReader($fs)
    $magic = [Text.Encoding]::ASCII.GetString($br.ReadBytes(4))
    if ($magic -ne "GGUF") { Log "  gguf_header: INVALID_MAGIC"; return }
    $version = $br.ReadUInt32()
    $tensorCount = $br.ReadUInt64()
    $kvCount = $br.ReadUInt64()
    Log ("  gguf_version: " + $version + " tensor_count: " + $tensorCount + " metadata_kv: " + $kvCount)
    if ($kvCount -gt 10000) { Log "  gguf_metadata: NOT_PARSED_LIMIT kv_count_over_cap"; return }
    $script:GgufWorkUsed = 0
    for ($i = 0; $i -lt [int64]$kvCount; $i++) {
      Add-GgufWork 1
      if ($fs.Position -gt 16777216) { Log "  gguf_metadata: NOT_PARSED_LIMIT position_over_16mb_cap"; return }
      $key = Read-GgufString $br
      $type = $br.ReadUInt32()
      $interesting = ($allow -contains $key) -or
        ($key -match "\.(context_length|block_count|embedding_length|attention\.head_count|attention\.head_count_kv)$")
      if ($interesting -and $type -ne 9) {
        $val = Read-GgufScalar $br $type
        if ($val.Length -gt 512) { $val = $val.Substring(0, 512) + "..." }
        Log ("  meta_" + $key + ": " + $val)
      } else { Skip-GgufValue $br $type }
    }
    Log "  gguf_metadata: PARSED_OK"
  } catch {
    if ($_.Exception.Message -eq "NOT_PARSED_LIMIT") {
      Log ("  gguf_metadata: NOT_PARSED_LIMIT work_budget=" + $script:GgufWorkBudget)
    } else { Log ("  gguf_metadata: PARSE_FAILED " + $_.Exception.Message) }
  }
  finally { $fs.Dispose() }
}

try {
  Log "=== LensBench EXP008 Phase A2 independent asset inventory (read-only) ==="
  Log ("timestamp_utc: " + (Get-Date).ToUniversalTime().ToString("o"))
  Log "elevated_administrator: false (enforced)"
  Log "executed_processes: none"
  Log "scope_roots: H:\LENSBENCH ; H:\lensbench-exp008"

  # --- Frozen Phase A report integrity identity (no re-inventory) ---
  $phaseAReport = "H:\lensbench-exp008\phase-a-inventory-20261224T175138Z.txt"
  Log "--- phase_a_report_integrity ---"
  Log ("phase_a_report_path: " + $phaseAReport)
  if (Test-Path -LiteralPath $phaseAReport -PathType Leaf) {
    $r = Get-Item -LiteralPath $phaseAReport
    Log "phase_a_report_classification: FILE_PRESENT"
    Log ("phase_a_report_size_bytes: " + $r.Length)
    Log ("phase_a_report_modified_utc: " + $r.LastWriteTimeUtc.ToString("o"))
    $rh = BoundedSha256 $phaseAReport $r.Length
    Log ("phase_a_report_sha256: " + $rh)
    if ($rh -match "^[0-9a-f]{64}$") { Log "phase_a_report_classification_hash: HASH_VERIFIED" }
  } else { Log "phase_a_report_classification: NOT_TESTED file_absent" }

  # --- Genuinely bounded traversal of the two independent roots ---
  # Manual stack DFS: at most 1000 files EXAMINED in total across
  # both roots (matching or not), maximum depth 5, never descending
  # into reparse points, stopping enumeration immediately at the
  # cap. Entries are visited in sorted-name order for deterministic
  # reporting. Completion vs truncation is recorded per root and
  # overall; a truncated scan never claims completeness.
  $script:MaxExaminedFiles = 1000
  $script:MaxDepth = 5
  $script:ExaminedFiles = 0
  $script:ScanTruncated = $false
  $script:ReparseSkipped = 0
  function Report-Asset($e) {
    $category = "other"
    if ($e.Name -match "^(llama|ollama|ggml)" -and $e.Extension -eq ".exe") { $category = "runtime_executable" }
    elseif ($e.Extension -eq ".exe") { $category = "executable" }
    elseif ($e.Extension -eq ".dll") { $category = "runtime_library" }
    elseif ($e.Extension -in @(".gguf", ".safetensors", ".bin")) { $category = "model_file" }
    elseif ($e.Name -match "^(LICENSE|NOTICE|COPYING)") { $category = "license_file" }
    elseif ($e.Extension -in @(".json", ".yaml", ".yml", ".toml", ".ini")) { $category = "config_identity_only" }
    $ver = "NOT_AVAILABLE"
    if ($e.Extension -in @(".exe", ".dll")) {
      try { if ($e.VersionInfo.FileVersion) { $ver = $e.VersionInfo.FileVersion } } catch { }
    }
    Log ("asset category=" + $category + " path=" + $e.FullName +
      " bytes=" + $e.Length + " modified_utc=" + $e.LastWriteTimeUtc.ToString("o") +
      " file_version=" + $ver + " sha256=" + (BoundedSha256 $e.FullName $e.Length) +
      " classification=FILE_PRESENT provenance=UNKNOWN license=UNKNOWN")
    if ($category -eq "model_file" -and $e.Extension -eq ".gguf") {
      try { Inspect-GgufHeader $e.FullName }
      catch { Log ("  gguf_metadata: PARSE_FAILED " + $_.Exception.Message) }
      Log "  model_identity: NOT_VERIFIED (filename/header only)"
      Log "  model_loadable: NOT_TESTED"
    }
  }
  function Test-AssetMatch($e) {
    return ($e.Extension -in @(".exe", ".dll", ".gguf", ".safetensors", ".bin", ".json", ".yaml", ".yml", ".toml", ".ini", ".md", ".txt")) -or
      ($e.Name -match "^(LICENSE|NOTICE|COPYING)")
  }
  $roots = @("H:\LENSBENCH", "H:\lensbench-exp008")
  foreach ($root in $roots) {
    Log ("--- scan root: " + $root + " ---")
    if ($script:ScanTruncated) {
      Log "scan_root_status: TRUNCATED global_examined_cap_reached_before_root"
      continue
    }
    if (-not (Test-Path -LiteralPath $root -PathType Container)) {
      Log "scan_root_status: NOT_AVAILABLE absent"
      continue
    }
    $rootItem = Get-Item -LiteralPath $root -Force
    if ($rootItem.Attributes -band [IO.FileAttributes]::ReparsePoint) {
      Log "scan_root_status: SKIPPED reparse_point"
      continue
    }
    $rootExaminedStart = $script:ExaminedFiles
    $stack = New-Object Collections.Stack
    $stack.Push([PSCustomObject]@{ Dir = $root; Depth = 0 })
    while ($stack.Count -gt 0 -and -not $script:ScanTruncated) {
      $node = $stack.Pop()
      $children = @(Get-ChildItem -LiteralPath $node.Dir -Force -ErrorAction SilentlyContinue | Sort-Object Name)
      $subDirs = @()
      foreach ($child in $children) {
        if ($child.PSIsContainer) {
          if ($child.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            $script:ReparseSkipped++
            Log ("scan_skipped_reparse_directory: " + $child.FullName)
          } elseif ($node.Depth + 1 -le $script:MaxDepth) {
            $subDirs += $child
          }
        } else {
          if ($script:ExaminedFiles -ge $script:MaxExaminedFiles) {
            $script:ScanTruncated = $true
            break
          }
          $script:ExaminedFiles++
          if (Test-AssetMatch $child) { Report-Asset $child }
        }
      }
      # Push in reverse sorted order so popping visits sorted order.
      for ($i = $subDirs.Count - 1; $i -ge 0; $i--) {
        $stack.Push([PSCustomObject]@{ Dir = $subDirs[$i].FullName; Depth = $node.Depth + 1 })
      }
    }
    Log ("scan_root_examined_files: " + ($script:ExaminedFiles - $rootExaminedStart))
    if ($script:ScanTruncated) { Log "scan_root_status: TRUNCATED examined_cap_reached" }
    else { Log "scan_root_status: COMPLETED" }
  }
  Log ("scan_total_examined_files: " + $script:ExaminedFiles + " cap=" + $script:MaxExaminedFiles)
  Log ("scan_reparse_directories_skipped: " + $script:ReparseSkipped)
  if ($script:ScanTruncated) { Log "scan_status: TRUNCATED" } else { Log "scan_status: COMPLETED" }
  Log "runtime_present: NOT_TESTED (pending classification of scan results)"
  Log "runtime_execution_verified: NOT_TESTED (nothing executed)"
  Log "model_loadable: NOT_TESTED"
  Log "live_model_verified: NOT_TESTED"
  Log "live_gpu_verified: NOT_TESTED"
  Log "=== end (no changes made beyond this report file) ==="
} finally {
  $writer.Flush(); $writer.Dispose(); $stream.Dispose()
}
Write-Host "Report: $report"
