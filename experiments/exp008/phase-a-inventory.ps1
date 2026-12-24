# LensBench EXPERIMENT_008 Phase A - READ-ONLY environment inventory
# Owner-operated. Windows PowerShell 5.1 x64, non-administrator.
# Writes ONLY to H:\lensbench-exp008\ . Never writes to C:.
# No installs, no service changes, no model downloads. Missing = NOT_AVAILABLE.
$ErrorActionPreference = "Continue"
$outDir = "H:\lensbench-exp008"
if (-not (Test-Path "H:\")) { Write-Host "BLOCKED: H: not available"; exit 2 }
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$report = Join-Path $outDir "phase-a-inventory.txt"
function Log($s) { $s | Tee-Object -FilePath $report -Append }
Log "=== LensBench EXP008 Phase A inventory (read-only) ==="
Log ("timestamp_utc: " + (Get-Date).ToUniversalTime().ToString("o"))
Log ("powershell: " + $PSVersionTable.PSVersion.ToString() + " " + $PSVersionTable.PSEdition)
try { Log ("windows: " + (Get-CimInstance Win32_OperatingSystem).Caption + " " + (Get-CimInstance Win32_OperatingSystem).Version) }
catch { Log "windows: NOT_AVAILABLE" }
try {
  $os = Get-CimInstance Win32_OperatingSystem
  Log ("ram_total_gb: " + [math]::Round($os.TotalVisibleMemorySize/1MB,1))
  Log ("ram_free_gb: " + [math]::Round($os.FreePhysicalMemory/1MB,1))
} catch { Log "ram: NOT_AVAILABLE" }
try {
  $h = Get-PSDrive H
  Log ("h_free_gb: " + [math]::Round($h.Free/1GB,1))
} catch { Log "h_free_gb: NOT_AVAILABLE" }
$smi = Get-Command nvidia-smi -ErrorAction SilentlyContinue
if ($smi) {
  Log ("nvidia_smi_path: " + $smi.Source)
  Log "--- nvidia-smi gpu query ---"
  & nvidia-smi --query-gpu=name,uuid,driver_version,memory.total,memory.used,temperature.gpu,power.draw,utilization.gpu --format=csv 2>&1 | ForEach-Object { Log $_ }
  Log "--- gpu processes ---"
  & nvidia-smi --query-compute-apps=pid,process_name,used_memory --format=csv 2>&1 | ForEach-Object { Log $_ }
} else { Log "nvidia_smi: NOT_AVAILABLE" }
$nvcc = Get-Command nvcc -ErrorAction SilentlyContinue
if ($nvcc) { Log ("nvcc: " + ((& nvcc --version) -join " | ")) } else { Log "cuda_toolkit_nvcc: NOT_AVAILABLE" }
foreach ($tool in @("ollama","llama-cli","llama-server","python","node","docker","wsl")) {
  $c = Get-Command $tool -ErrorAction SilentlyContinue
  if ($c) { Log ("tool_${tool}: " + $c.Source) } else { Log ("tool_${tool}: NOT_AVAILABLE") }
}
$ollama = Get-Command ollama -ErrorAction SilentlyContinue
if ($ollama) {
  Log "--- ollama version ---"
  & ollama --version 2>&1 | ForEach-Object { Log $_ }
  Log "--- ollama list (existing models only; no download) ---"
  & ollama list 2>&1 | ForEach-Object { Log $_ }
  Log "--- ollama ps (loaded models) ---"
  & ollama ps 2>&1 | ForEach-Object { Log $_ }
}
Log "=== end (no changes made) ==="
Write-Host "Report: $report"
