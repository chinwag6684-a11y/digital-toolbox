# Start DigitalBox dev server (Vite, port 5174) in a hidden window.
# Idempotent: does nothing when port 5174 is already listening.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$port = 5174

$listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if ($listener) {
  Write-Output "Port $port sudah dipakai (PID $($listener.OwningProcess)) - server tidak dimulai ulang."
  exit 0
}

$logDir = Join-Path $repo '.devserver'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$xdgConfig = Join-Path $logDir 'xdg.config'
New-Item -ItemType Directory -Path $xdgConfig -Force | Out-Null
$env:XDG_CONFIG_HOME = $xdgConfig
$stdout = Join-Path $logDir 'vite-out.log'
$stderr = Join-Path $logDir 'vite-err.log'

$proc = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run', 'dev' `
  -WorkingDirectory $repo -WindowStyle Hidden `
  -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru

# Simpan PID proses npm untuk stop-dev.ps1 (anak Vite dicari dari sini).
Set-Content -LiteralPath (Join-Path $logDir 'vite.pid') -Value $proc.Id

$deadline = (Get-Date).AddSeconds(30)
while ((Get-Date) -lt $deadline) {
  $ready = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if ($ready) {
    Write-Output "DigitalBox dev server berjalan: http://localhost:$port/#katalog (launcher PID $($proc.Id))"
    exit 0
  }
  Start-Sleep -Milliseconds 500
}
Write-Output "Server belum merespons dalam 30 detik. Periksa log: $stdout / $stderr"
exit 1
