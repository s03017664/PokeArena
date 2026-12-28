$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root 'web'
$dst = Join-Path $root 'android\app\src\main\assets\web'

if (Test-Path $dst) {
  Remove-Item -Path $dst -Recurse -Force
}
New-Item -ItemType Directory -Path $dst -Force | Out-Null
Copy-Item -Path (Join-Path $src '*') -Destination $dst -Recurse -Force
Write-Host "Synced web/ -> android/app/src/main/assets/web/ successfully."
