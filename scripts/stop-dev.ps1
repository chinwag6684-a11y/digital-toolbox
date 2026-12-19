# Stop DigitalBox dev server started by start-dev.ps1.
# Aman: hanya menghentikan pohon proses launcher yang PID-nya tercatat,
# dan/atau proses pendengar port 5174 yang baris perintahnya mengandung
# path repo ini / vite. Proses lain tidak disentuh.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$port = 5174
$logDir = Join-Path $repo '.devserver'
$pidFile = Join-Path $logDir 'vite.pid'

function Stop-Tree([int]$RootPid) {
  $children = Get-CimInstance Win32_Process -Filter "ParentProcessId = $RootPid" -ErrorAction SilentlyContinue
  foreach ($child in $children) { Stop-Tree -RootPid $child.ProcessId }
  $proc = Get-Process -Id $RootPid -ErrorAction SilentlyContinue
  if ($proc) {
    Write-Output "Menghentikan PID $RootPid ($($proc.ProcessName))"
    Stop-Process -Id $RootPid -Force -ErrorAction SilentlyContinue
  }
}

$stopped = $false
if (Test-Path -LiteralPath $pidFile) {
  $launcherPid = [int](Get-Content -LiteralPath $pidFile -Raw)
  if (Get-Process -Id $launcherPid -ErrorAction SilentlyContinue) {
    Stop-Tree -RootPid $launcherPid
    $stopped = $true
  }
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
}

$listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if ($listener) {
  $owner = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
  $cmd = if ($owner) { $owner.CommandLine } else { '' }
  $isOurs = $cmd -like "*$repo*" -or $cmd -like '*vite*'
  if ($isOurs) {
    Stop-Tree -RootPid $listener.OwningProcess
    $stopped = $true
  } else {
    Write-Output "Port $port dipakai proses lain (PID $($listener.OwningProcess)) - TIDAK dihentikan."
  }
}

if ($stopped) { Write-Output "DigitalBox dev server dihentikan." }
elseif (-not $listener) { Write-Output "Tidak ada dev server yang berjalan di port $port." }
