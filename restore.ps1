# 还原英文原版
# 用法：powershell -ExecutionPolicy Bypass -File .\restore.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$root = Join-Path $env:LOCALAPPDATA 'GitHubDesktop'
$appDir = Get-ChildItem $root -Directory -Filter 'app-*' |
    Sort-Object Name -Descending | Select-Object -First 1
if (-not $appDir) { throw "在 $root 下找不到 app-* 目录" }
$app = Join-Path $appDir.FullName 'resources\app'

Get-Process GitHubDesktop -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

$n = 0
foreach ($f in 'renderer.js', 'main.js') {
    $orig = Join-Path $PSScriptRoot "backup\$f.orig"
    if (Test-Path $orig) {
        Copy-Item $orig (Join-Path $app $f) -Force
        Write-Host "已还原 $f"
        $n++
    } else {
        Write-Host "跳过 $f（没有备份）"
    }
}
Write-Host "完成，共还原 $n 个文件。"
