param([string]$EvidenceDirectory = (Join-Path $PSScriptRoot 'evidence'))
$ErrorActionPreference = 'Stop'
$matrix = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $PSScriptRoot 'evidence-map.json') | ConvertFrom-Json
$release = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $PSScriptRoot '../../dist/version.json') | ConvertFrom-Json
$manual = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $EvidenceDirectory 'manual-review.json') | ConvertFrom-Json
if ($manual.build -ne $release.version) { throw '目检记录的构建号与当前正式包不一致。' }
$browser = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $EvidenceDirectory 'e2e/results.json') | ConvertFrom-Json
$unit = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $EvidenceDirectory 'unit-results.json') | ConvertFrom-Json
$template = Join-Path $PSScriptRoot '../童屿同行-首版验收记录模板.csv'
$rows = Import-Csv -LiteralPath $template -Encoding UTF8
function Get-Specs($Suites) {
    foreach ($suite in $Suites) {
        $suite.specs
        if ($suite.suites) { Get-Specs $suite.suites }
    }
}
$specs = @(Get-Specs $browser.suites)
$unitCases = foreach ($file in $unit.testResults) {
    foreach ($case in $file.assertionResults) {
        [pscustomobject]@{ file = 'tests/' + (Split-Path $file.name -Leaf); title = $case.fullName; status = $case.status }
    }
}
foreach ($row in $rows) {
    $id = $row.编号
    $row.构建标识及运行环境 = "$($release.version) · $($manual.environment)"
    $row.执行时间 = $manual.timestamp
    if ($id -like 'H*') {
        $row.状态 = '未测'
        $row.实际结果 = $manual.human.$id
        $row.证据相对路径 = '答辩演示与人工验收.md'
        continue
    }
    $proof = $matrix.$id
    $matchingSpecs = @($specs | Where-Object { $_.title -match "\b$id\b" })
    $missing = @($proof.evidence | Where-Object { -not (Test-Path -LiteralPath (Join-Path $EvidenceDirectory $_) -PathType Leaf) })
    $row.实际结果 = $proof.note
    $row.证据相对路径 = ($proof.evidence | ForEach-Object { 'evidence/' + $_ }) -join ' ｜ '
    $matchedUnits = @($unitCases | Where-Object { $_.title -match "\b$id\b" })
    $failed = @($matchingSpecs | ForEach-Object { $_.tests } | Where-Object { $_.status -ne 'expected' })
    $failedUnits = @($matchedUnits | Where-Object { $_.status -ne 'passed' })
    $caseDescriptions = @($matchingSpecs + $matchedUnits | ForEach-Object { $_.file + ' · ' + $_.title })
    $row.测试文件与用例或操作步骤 = ($caseDescriptions + @($manual.steps.$id | Where-Object { $_ })) -join ' ｜ '
    if ($failed.Count -or $failedUnits.Count -or $manual.failed.$id) {
        $row.状态 = '失败'
        $row.失败或阻塞原因 = "该项关联检查存在失败。$($manual.failed.$id)"
        $row.实际结果 = '查看对应测试及验收证据。'
    } elseif ($manual.blocked.$id) {
        $row.状态 = '阻塞'
        $row.失败或阻塞原因 = $manual.blocked.$id
        $row.实际结果 = '查看对应测试及验收证据。'
    } elseif ($missing.Count -or (!$matchingSpecs.Count -and !$matchedUnits.Count -and !$manual.steps.$id)) {
        $row.状态 = '未测'
        $row.失败或阻塞原因 = "缺少该编号的复验操作或证据：$($missing -join '、')"
        $row.实际结果 = '未取得完整证据。'
    } else {
        $row.状态 = '通过'
        $row.修复与复测结果 = '最终构建的关联验证通过。'
    }
}
$out = Join-Path $PSScriptRoot '童屿同行-首版验收记录.csv'
$rows | Export-Csv -NoTypeInformation -Encoding UTF8 -LiteralPath $out
$summary = [ordered]@{ build = $release.version; engineering = [ordered]@{}; unit = $unit.numPassedTests; e2e = $browser.stats.expected }
foreach ($status in @('通过','失败','阻塞','未测')) {
    $summary.engineering[$status] = @($rows | Where-Object { $_.编号 -like 'T*' -and $_.状态 -eq $status }).Count
}
[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot 'acceptance-summary.json'), ($summary | ConvertTo-Json -Depth 4) + "`n", (New-Object System.Text.UTF8Encoding($false)))
$summary | ConvertTo-Json -Depth 4
