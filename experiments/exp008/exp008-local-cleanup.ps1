# LensBench EXP008 local cleanup - OWNER-OPERATED, inventory-first.
# Targets ONLY: H:\LENSBENCH\experiments\exp008 and H:\lensbench-exp008
# Default mode is INVENTORY ONLY (deletes nothing). Deletion happens
# only with -Execute, only for exact known obsolete filenames listed
# below, only as individual files (never recursive directory delete,
# never the roots themselves). Phase A evidence is retained and
# hashed. Anything unrecognised is QUARANTINED (reported, untouched).
# Windows PowerShell 5.1 x64, non-administrator. Writes only the
# before/after inventory report under H:\lensbench-exp008\.
# No network, downloads, installs, retries, process termination.
param([switch]$Execute)
$ErrorActionPreference = "Stop"

if ($PSVersionTable.PSVersion.Major -ne 5 -or $PSVersionTable.PSVersion.Minor -ne 1) {
  Write-Host "BLOCKED: requires Windows PowerShell 5.1"; exit 3
}
if (-not [Environment]::Is64BitProcess) { Write-Host "BLOCKED: requires 64-bit PowerShell"; exit 3 }
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host "BLOCKED: run non-elevated (non-administrator)"; exit 3
}
$targets = @("H:\LENSBENCH\experiments\exp008", "H:\lensbench-exp008")
$outDir = "H:\lensbench-exp008"
if (-not (Test-Path -LiteralPath "H:\")) { Write-Host "BLOCKED: H: not available"; exit 2 }
if (-not (Test-Path -LiteralPath $outDir -PathType Container)) {
  New-Item -ItemType Directory -Path $outDir | Out-Null
}
$stamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$report = Join-Path $outDir ("exp008-cleanup-inventory-" + $stamp + ".txt")
$suffix = 1
while (Test-Path -LiteralPath $report) {
  $report = Join-Path $outDir ("exp008-cleanup-inventory-" + $stamp + "-" + $suffix.ToString("000") + ".txt")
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
# Exact known obsolete EXP008 implementation filenames (files only).
$obsoleteNames = @(
  "phase-a2-assets.ps1", "phase-a2-plan.md",
  "phase-a2-reconcile.ps1", "phase-a2-analysis.md",
  "experiment-config.md", "runtime-decision-matrix.md"
)
$obsoletePatterns = @("^phase-a2-assets-.*\.txt$", "^phase-a2-reconcile-.*\.txt$")
# Retained historical Phase A evidence (never deleted by this script).
$retainNames = @(
  "phase-a-inventory-20261224T175138Z.txt",
  "phase-a-inventory.ps1",
  "CANCELLATION.md"
)
function Classify($name) {
  if ($retainNames -contains $name) { return "RETAIN_PHASE_A_EVIDENCE" }
  if ($name -match "^exp008-cleanup-inventory-.*\.txt$") { return "RETAIN_CLEANUP_RECORD" }
  if ($obsoleteNames -contains $name) { return "OBSOLETE_KNOWN" }
  foreach ($pat in $obsoletePatterns) { if ($name -match $pat) { return "OBSOLETE_KNOWN" } }
  return "UNCERTAIN_QUARANTINE"
}
function Inventory($label) {
  Log ("--- inventory: " + $label + " ---")
  $items = @()
  foreach ($root in $targets) {
    Log ("target: " + $root)
    if (-not (Test-Path -LiteralPath $root -PathType Container)) {
      Log "  status: NOT_AVAILABLE absent"
      continue
    }
    $rootItem = Get-Item -LiteralPath $root -Force
    if ($rootItem.Attributes -band [IO.FileAttributes]::ReparsePoint) {
      Log "  status: SKIPPED reparse_point (quarantined, untouched)"
      continue
    }
    # Non-recursive: only direct children are classified. Subdirectories
    # are reported as uncertain and never entered or deleted.
    $children = @(Get-ChildItem -LiteralPath $root -Force -ErrorAction SilentlyContinue | Sort-Object Name)
    foreach ($c in $children) {
      if ($c.PSIsContainer) {
        Log ("  directory UNCERTAIN_QUARANTINE path=" + $c.FullName)
        $items += [PSCustomObject]@{ Path = $c.FullName; Class = "UNCERTAIN_QUARANTINE"; IsDir = $true }
      } else {
        $cls = Classify $c.Name
        Log ("  file class=" + $cls + " path=" + $c.FullName + " bytes=" + $c.Length +
          " modified_utc=" + $c.LastWriteTimeUtc.ToString("o") +
          " sha256=" + (BoundedSha256 $c.FullName $c.Length))
        $items += [PSCustomObject]@{ Path = $c.FullName; Class = $cls; IsDir = $false }
      }
    }
  }
  return $items
}
try {
  Log "=== EXP008 local cleanup (owner-operated) ==="
  Log ("timestamp_utc: " + (Get-Date).ToUniversalTime().ToString("o"))
  Log ("mode: " + $(if ($Execute) { "EXECUTE" } else { "INVENTORY_ONLY" }))
  $before = Inventory "before"
  if (-not $Execute) {
    Log "result: INVENTORY_ONLY nothing deleted. Re-run with -Execute to remove OBSOLETE_KNOWN files only."
  } else {
    $removed = 0
    foreach ($item in $before) {
      if ($item.Class -eq "OBSOLETE_KNOWN" -and -not $item.IsDir) {
        # Re-verify exact path is inside an authorised target before delete.
        $inside = $false
        foreach ($root in $targets) {
          if ($item.Path.StartsWith($root + "\", [StringComparison]::OrdinalIgnoreCase)) { $inside = $true }
        }
        if (-not $inside) {
          Log ("quarantined_outside_scope: " + $item.Path)
          continue
        }
        Remove-Item -LiteralPath $item.Path -Force
        $removed++
        Log ("removed: " + $item.Path)
      }
    }
    Log ("removed_count: " + $removed)
    $after = Inventory "after"
    Log "result: EXECUTE_COMPLETE retained and quarantined items untouched"
  }
} finally {
  $writer.Flush(); $writer.Dispose(); $stream.Dispose()
}
Write-Host "Report: $report"
