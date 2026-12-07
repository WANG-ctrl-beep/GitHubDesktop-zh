# 重新套用汉化（GitHub Desktop 升级 / 覆盖之后运行）
# 用法：powershell -ExecutionPolicy Bypass -File .\apply-all.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$root = Join-Path $env:LOCALAPPDATA 'GitHubDesktop'
if (-not (Test-Path $root)) {
    throw "找不到 $root —— 请确认已安装 GitHub Desktop for Windows"
}

$appDir = Get-ChildItem $root -Directory -Filter 'app-*' |
    Sort-Object Name -Descending | Select-Object -First 1
if (-not $appDir) { throw "在 $root 下找不到 app-* 目录" }

$app = Join-Path $appDir.FullName 'resources\app'
if (-not (Test-Path (Join-Path $app 'renderer.js'))) {
    throw "$app 下没有 renderer.js —— 该版本可能使用了 app.asar，本脚本不适用"
}

$backup = Join-Path $PSScriptRoot 'backup'
New-Item -ItemType Directory $backup -Force | Out-Null

foreach ($f in 'renderer.js', 'main.js') {
    $target = Join-Path $app $f
    $orig = Join-Path $backup "$f.orig"
    if (-not (Test-Path $orig)) {
        Copy-Item $target $orig -Force
        Write-Host "已备份原版 $f"
    } else {
        $cur = (Get-FileHash $target -Algorithm SHA256).Hash
        $bak = (Get-FileHash $orig -Algorithm SHA256).Hash
        if ($cur -ne $bak) {
            Copy-Item $orig "$orig.prev" -Force -ErrorAction SilentlyContinue
            Copy-Item $target $orig -Force
            Write-Host "检测到新版 $f（哈希变化），已更新备份"
        }
    }
}

Write-Host "目标版本：$($appDir.Name)"
node apply.js (Join-Path $app 'renderer.js') dict.json --apply | Select-String 'edits='
node apply.js (Join-Path $app 'main.js')     dict.json --apply | Select-String 'edits='

# 词典覆盖不到的结构性位置：模板字符串、赋值默认值、相对时间
foreach ($p in 'patch-tpl.js', 'patch-tpl2.js', 'patch-tpl3.js') {
    if (Test-Path $p) { node $p (Join-Path $app 'renderer.js') }
}

node -e "const fs=require('fs');new Function(fs.readFileSync(process.argv[1],'utf8'));new Function(fs.readFileSync(process.argv[2],'utf8'));console.log('语法校验通过')" `
    (Join-Path $app 'renderer.js') (Join-Path $app 'main.js')

Write-Host ''
Write-Host '完成。启动 GitHub Desktop 查看效果。'
Write-Host '提示：如果是从注入了 ELECTRON_RUN_AS_NODE=1 的终端（如某些 IDE / CI 终端）启动，'
Write-Host '      需先 Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue，'
Write-Host '      否则主进程会以 Node 模式启动、窗口不出现。双击图标启动不受影响。'
