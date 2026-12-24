# LensBench EXPERIMENT_008 Phase A2 - READ-ONLY asset reconciliation
# Owner-operated. Windows PowerShell 5.1 x64, non-administrator (enforced).
# Reconciles PATH inventory with existing assets under H:\Llama,
# H:\AI_TOOLS, H:\Downloads and LocModel engine directories on H:.
# Writes ONLY one new report under H:\lensbench-exp008\ . Never C:.
# No downloads, installs, upgrades, service starts, inference, network,
# registry/PATH/environment changes, or retries. Nothing is executed:
# executables are identified by path, size, version resource and
# SHA256 only. Model files are hashed and their GGUF header metadata
# is parsed read-only; hashing a ~20 GB model may take minutes.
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
$report = Join-Path $outDir ("phase-a2-reconcile-" + $stamp + ".txt")
$suffix = 1
while (Test-Path -LiteralPath $report) {
  $report = Join-Path $outDir ("phase-a2-reconcile-" + $stamp + "-" + $suffix.ToString("000") + ".txt")
  $suffix++
}
$stream = [IO.File]::Open($report, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
$writer = New-Object IO.StreamWriter($stream, (New-Object Text.UTF8Encoding($false)))
function Log($s) { $writer.WriteLine([string]$s); Write-Host $s }
function FileSha256($p) {
  try { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() }
  catch { return "NOT_AVAILABLE" }
}

# --- Minimal read-only GGUF header/metadata parser (bounded) ---
# Parses magic, version, tensor/KV counts and scalar metadata values
# for an allowlist of keys. Arrays (e.g. tokenizer vocab) are skipped
# by length, never materialised. Hard caps stop parsing rather than
# trusting hostile lengths. Tensor data is never read.
function Read-GgufString($br) {
  $len = $br.ReadUInt64()
  if ($len -gt 1048576) { throw "gguf_string_too_long" }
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
      if ($count -gt 10000000) { throw "gguf_array_too_large" }
      for ($i = 0; $i -lt [int64]$count; $i++) { Skip-GgufValue $br $elemType }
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
function Inspect-Gguf($path, $label) {
  $allow = @("general.architecture", "general.name", "general.file_type",
    "general.quantization_version", "general.size_label",
    "clip.projector_type", "clip.has_vision_encoder")
  $fs = [IO.File]::Open($path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
  try {
    $br = New-Object IO.BinaryReader($fs)
    $magic = [Text.Encoding]::ASCII.GetString($br.ReadBytes(4))
    Log ("${label}_gguf_magic: " + $magic)
    if ($magic -ne "GGUF") { Log ("${label}_gguf_header: INVALID_MAGIC"); return }
    $version = $br.ReadUInt32()
    $tensorCount = $br.ReadUInt64()
    $kvCount = $br.ReadUInt64()
    Log ("${label}_gguf_version: " + $version)
    Log ("${label}_gguf_tensor_count: " + $tensorCount)
    Log ("${label}_gguf_metadata_kv_count: " + $kvCount)
    if ($kvCount -gt 10000) { Log ("${label}_gguf_metadata: NOT_PARSED kv_count_over_cap"); return }
    for ($i = 0; $i -lt [int64]$kvCount; $i++) {
      if ($fs.Position -gt 134217728) { Log ("${label}_gguf_metadata: TRUNCATED_AT_128MB_CAP"); return }
      $key = Read-GgufString $br
      $type = $br.ReadUInt32()
      $interesting = ($allow -contains $key) -or
        ($key -match "\.(context_length|block_count|embedding_length|attention\.head_count|attention\.head_count_kv|attention\.sliding_window)$")
      if ($interesting -and $type -ne 9) {
        $val = Read-GgufScalar $br $type
        if ($val.Length -gt 512) { $val = $val.Substring(0, 512) + "..." }
        Log ("${label}_meta_${key}: " + $val)
      } else {
        Skip-GgufValue $br $type
      }
    }
    Log ("${label}_gguf_metadata: PARSED_OK")
  } catch {
    Log ("${label}_gguf_metadata: PARSE_FAILED " + $_.Exception.Message)
  } finally { $fs.Dispose() }
}
function Inspect-ModelFile($path, $label) {
  Log ("--- model asset: " + $label + " ---")
  Log ("${label}_path: " + $path)
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    Log ("${label}_classification: NOT_TESTED file_absent")
    return
  }
  $item = Get-Item -LiteralPath $path
  Log ("${label}_classification: FILE_PRESENT")
  Log ("${label}_size_bytes: " + $item.Length)
  Log ("${label}_size_gib: " + [math]::Round($item.Length / 1GB, 3))
  Log ("${label}_modified_utc: " + $item.LastWriteTimeUtc.ToString("o"))
  Inspect-Gguf $path $label
  Log ("${label}_sha256_computing: true (read-only, may take minutes)")
  $hash = FileSha256 $path
  Log ("${label}_sha256: " + $hash)
  if ($hash -match "^[0-9a-f]{64}$") { Log ("${label}_classification_hash: HASH_VERIFIED") }
  Log ("${label}_completeness: NOT_VERIFIED (header+hash prove identity, not completeness vs source)")
  Log ("${label}_loadable: NOT_TESTED")
}

try {
  Log "=== LensBench EXP008 Phase A2 asset reconciliation (read-only) ==="
  Log ("timestamp_utc: " + (Get-Date).ToUniversalTime().ToString("o"))
  Log "elevated_administrator: false (enforced)"
  Log "executed_processes: none"

  Inspect-ModelFile "H:\Downloads\Muse-Glimmer-1.5-30B-UD-Q4_K_XL.gguf" "model_main"
  Inspect-ModelFile "H:\Downloads\mmproj-Muse-Glimmer-1.5-30B-BF16.gguf" "model_mmproj"

  # --- Runtime asset scan: bounded, name-filtered, H: only ---
  # Records paths/sizes/version resources/hashes of llama.cpp-family
  # executables, CUDA backend DLL names, LocModel directories and
  # config/registration file identities (name+size+hash, no contents).
  $roots = @("H:\Llama", "H:\AI_TOOLS", "H:\Downloads")
  $found = 0
  foreach ($root in $roots) {
    Log ("--- scan root: " + $root + " ---")
    if (-not (Test-Path -LiteralPath $root -PathType Container)) {
      Log ("scan_root_status: NOT_AVAILABLE absent")
      continue
    }
    $rootItem = Get-Item -LiteralPath $root -Force
    if ($rootItem.Attributes -band [IO.FileAttributes]::ReparsePoint) {
      Log "scan_root_status: SKIPPED reparse_point"
      continue
    }
    $entries = Get-ChildItem -LiteralPath $root -Recurse -Depth 4 -File -ErrorAction SilentlyContinue |
      Where-Object {
        $_.Name -match "^(llama|ggml|ollama|locmodel)" -or
        $_.Name -match "^(cudart|cublas|cufft|cusparse|cusolver).*\.dll$" -or
        $_.Extension -eq ".gguf"
      } | Select-Object -First 500
    foreach ($e in $entries) {
      $found++
      $kind = "asset"
      if ($e.Extension -eq ".exe") { $kind = "executable" }
      elseif ($e.Extension -eq ".dll") { $kind = "library" }
      elseif ($e.Extension -eq ".gguf") { $kind = "gguf" }
      $ver = "NOT_AVAILABLE"
      if ($kind -eq "executable" -or $kind -eq "library") {
        try { if ($e.VersionInfo.FileVersion) { $ver = $e.VersionInfo.FileVersion } } catch { }
      }
      # Large GGUFs are not re-hashed in the scan (the two priority
      # model files are hashed once above); identity only here.
      $scanHash = "NOT_COMPUTED_IN_SCAN"
      if ($e.Length -lt 104857600) { $scanHash = FileSha256 $e.FullName }
      Log ("asset_${kind}: " + $e.FullName + " bytes=" + $e.Length +
        " modified_utc=" + $e.LastWriteTimeUtc.ToString("o") +
        " file_version=" + $ver + " sha256=" + $scanHash)
    }
    $dirs = Get-ChildItem -LiteralPath $root -Recurse -Depth 3 -Directory -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -match "locmodel|llama|engine" } | Select-Object -First 100
    foreach ($d in $dirs) { Log ("asset_directory: " + $d.FullName) }
    $configs = Get-ChildItem -LiteralPath $root -Recurse -Depth 3 -File -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -match "(config|models?|registry|settings).*\.(json|ya?ml|toml|ini)$" -and $_.Length -lt 1048576 } |
      Select-Object -First 100
    foreach ($c in $configs) {
      Log ("asset_config_identity_only: " + $c.FullName + " bytes=" + $c.Length + " sha256=" + (FileSha256 $c.FullName))
    }
  }
  # LocModel at H: root level (name match only, depth 1)
  $locDirs = Get-ChildItem -LiteralPath "H:\" -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match "locmodel" }
  foreach ($d in $locDirs) { Log ("asset_directory_h_root: " + $d.FullName) }
  Log ("asset_scan_matched_files: " + $found)
  Log "runtime_execution_verified: NOT_TESTED (nothing executed)"
  Log "model_loadable: NOT_TESTED"
  Log "live_model_verified: NOT_TESTED"
  Log "live_gpu_verified: NOT_TESTED"
  Log "=== end (no changes made beyond this report file) ==="
} finally {
  $writer.Flush(); $writer.Dispose(); $stream.Dispose()
}
Write-Host "Report: $report"
