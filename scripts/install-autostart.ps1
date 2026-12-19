# Install autostart: shortcut in the current user's Startup folder
# that runs scripts\start-dev.ps1 at Windows logon (hidden).
# Run manually only after owner approval. Remove with -Uninstall.
param([switch]$Uninstall)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$startup = [Environment]::GetFolderPath('Startup')
$linkPath = Join-Path $startup 'DigitalBox Dev Server.lnk'

if ($Uninstall) {
  if (Test-Path -LiteralPath $linkPath) {
    Remove-Item -LiteralPath $linkPath -Force
    Write-Output "Autostart DigitalBox dihapus."
  } else {
    Write-Output "Tidak ada shortcut autostart DigitalBox."
  }
  exit 0
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($linkPath)
$shortcut.TargetPath = Join-Path $PSHOME 'powershell.exe'
$shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$repo\scripts\start-dev.ps1`""
$shortcut.WorkingDirectory = $repo
$shortcut.Description = 'DigitalBox Vite dev server (http://localhost:5174)'
$shortcut.Save()

Write-Output "Autostart terpasang: $linkPath"
Write-Output "Server akan mulai saat login Windows berikutnya. Hapus dengan: scripts\install-autostart.ps1 -Uninstall"
