param([switch]$NoOpen)
$ErrorActionPreference = 'Stop'

$address = 'http://127.0.0.1:5178/'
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
    $entryHtml = [IO.File]::ReadAllText($index).Trim()
    if (-not (Test-CurrentBuild)) {
        $runtime = Join-Path ([Environment]::GetFolderPath('UserProfile')) '.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
        if (-not (Test-Path -LiteralPath $runtime -PathType Leaf)) {
            $runtime = (Get-Command node.exe -CommandType Application -ErrorAction Stop).Source
        }
        if (-not (Test-Path -LiteralPath $vite -PathType Leaf)) {
            throw "Could not find the platform's Vite runtime."
        }

        $ports = @(Get-NetTCPConnection -LocalPort 5178 -State Listen -ErrorAction SilentlyContinue)
        if ($ports.Count) {
            $runningIds = @($ports.OwningProcess | Sort-Object -Unique)
            $existing = @($runningIds | ForEach-Object {
                Get-CimInstance Win32_Process -Filter "ProcessId=$_"
            })
            foreach ($process in $existing) {
                $command = [string]$process.CommandLine
                if ($process.Name -ne 'node.exe' -or
                    $command.IndexOf($vite, [StringComparison]::OrdinalIgnoreCase) -lt 0 -or
                    $command -notmatch '--port 5178\b') {
                    throw 'Port 5178 is in use by a different application.'
                }
            }
            foreach ($process in $existing) {
                Stop-Process -Id $process.ProcessId -ErrorAction Stop
                Wait-Process -Id $process.ProcessId -Timeout 5 -ErrorAction SilentlyContinue
            }
        }

        New-Item -ItemType Directory -Path $logDir -Force | Out-Null
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
        $launchArgs = @{
            FilePath = $runtime
            ArgumentList = '"{0}" preview --host 127.0.0.1 --port 5178 --strictPort' -f $vite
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
    Start-Process ($address + '#/home')
} catch {
    if ($NoOpen) { throw }
    Add-Type -AssemblyName PresentationFramework
    [void][System.Windows.MessageBox]::Show(('星伴暂时打不开。' + [Environment]::NewLine + $_.Exception.Message), '星伴平台')
    exit 1
}
