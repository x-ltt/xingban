param([switch]$NoOpen, [ValidateRange(1024,65535)][int]$Port = 5178)
$ErrorActionPreference = 'Stop'

$address = "http://127.0.0.1:$Port/"
$frontend = $PSScriptRoot
$vite = Join-Path $frontend 'node_modules\vite\bin\vite.js'
$index = Join-Path $frontend 'dist\index.html'
$logDir = Join-Path $frontend 'logs'

function Test-CurrentBuild {
    try {
        $response = Invoke-WebRequest -Uri $address -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -ne 200) { return $false }
        $response.RawContentStream.Position = 0
        $reader = New-Object IO.StreamReader($response.RawContentStream, [Text.Encoding]::UTF8)
        try { return $reader.ReadToEnd().Trim() -ceq $script:entryHtml }
        finally { $reader.Dispose() }
    } catch {
        return $false
    }
}

try {
    if (-not (Test-Path -LiteralPath (Join-Path $frontend 'dist\version.json') -PathType Leaf)) {
        throw '请先运行 npm run build，生成童屿同行正式包。'
    }
    $entryHtml = [IO.File]::ReadAllText($index).Trim()
    if (-not (Test-CurrentBuild)) {
        $runtime = (Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
        if (-not (Test-Path -LiteralPath $vite -PathType Leaf)) {
            throw '依赖尚未安装，请先运行 npm ci。'
        }
        $ports = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
        if ($ports.Count) {
            throw "端口 $Port 正在使用。请用 -Port 5181 等空闲端口启动。"
        }

        New-Item -ItemType Directory -Path $logDir -Force | Out-Null
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
        $launchArgs = @{
            FilePath = $runtime
            ArgumentList = '"{0}" preview --host 127.0.0.1 --port {1} --strictPort' -f $vite, $Port
            WorkingDirectory = $frontend
            RedirectStandardOutput = Join-Path $logDir "desktop-$stamp.out.log"
            RedirectStandardError = Join-Path $logDir "desktop-$stamp.err.log"
            WindowStyle = 'Hidden'
            PassThru = $true
        }
        $server = Start-Process @launchArgs

        $ready = $false
        for ($attempt = 0; $attempt -lt 28; $attempt++) {
            if (Test-CurrentBuild) { $ready = $true; break }
            if ($server.HasExited) { break }
            Start-Sleep -Milliseconds 250
        }
        if (-not $ready) { throw "The platform failed to start. See logs\desktop-$stamp.err.log." }
    }
    if ($NoOpen) { Write-Output "Ready: $address"; exit 0 }
    Start-Process ($address + '#/family')
} catch {
    if ($NoOpen) { throw }
    Add-Type -AssemblyName PresentationFramework
    [void][System.Windows.MessageBox]::Show(('童屿同行暂时打不开。' + [Environment]::NewLine + $_.Exception.Message), '童屿同行')
    exit 1
}
