#Requires -Version 7
[CmdletBinding(SupportsShouldProcess)] param()
$ErrorActionPreference = 'Stop'
. (Join-Path (Split-Path $PSScriptRoot -Parent) 'common.ps1')
$Repo = Get-RepoRoot
$skillRoot = Join-Path $Agents 'skills'
$repoSkills = Join-Path $Repo 'skills'
foreach ($skill in Get-ChildItem -LiteralPath $repoSkills -Directory) { Set-Link (Join-Path $skillRoot $skill.Name) $skill.FullName }
Get-ChildItem -LiteralPath $skillRoot -Directory -Force -ErrorAction SilentlyContinue |
    Where-Object { $_.LinkType -and "$($_.Target)".StartsWith($repoSkills) -and -not (Test-Path -LiteralPath $_.Target) } |
    ForEach-Object { if ($PSCmdlet.ShouldProcess($_.FullName, 'Remove stale link')) { $_.Delete(); Write-Host "removed  $($_.FullName)" } }

# Antigravity ignores cross-drive junctions, so it reads the repo folder through skills.json.
$gemini = Join-Path $HOME '.gemini'
if (Test-Path -LiteralPath $gemini) {
    $skillsJson = Join-Path $gemini 'config\skills.json'
    $exists = Test-Path -LiteralPath $skillsJson
    $config = if ($exists) { Get-Content -LiteralPath $skillsJson -Raw | ConvertFrom-Json -AsHashtable } else { [ordered]@{} }
    $entry = $repoSkills.Replace('\', '/')
    if (@($config['entries'] | ForEach-Object { "$($_.path)".Replace('\', '/') }) -contains $entry) {
        Write-Host "ok       $skillsJson"
    } elseif ($PSCmdlet.ShouldProcess($skillsJson, "Register $entry")) {
        $config['entries'] = @(@($config['entries']) -ne $null) + @{ path = $entry }
        if ($exists) {
            New-Item -ItemType Directory -Force -Path $Backup | Out-Null
            Copy-Item -LiteralPath $skillsJson -Destination (Join-Path $Backup '.gemini_config_skills.json')
        }
        New-Item -ItemType Directory -Force -Path (Split-Path $skillsJson) | Out-Null
        Set-Content -LiteralPath $skillsJson -Value ($config | ConvertTo-Json -Depth 10)
        Write-Host "updated  $skillsJson -> $entry"
    }
    Get-ChildItem -LiteralPath (Join-Path $gemini 'config\skills') -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.LinkType -and "$($_.Target)".StartsWith($repoSkills) } |
        ForEach-Object { if ($PSCmdlet.ShouldProcess($_.FullName, 'Remove junction replaced by skills.json')) { $_.Delete(); Write-Host "removed  $($_.FullName)" } }
}
if (Get-Command claude -ErrorAction SilentlyContinue) {
    $known = (claude plugin marketplace list 2>$null) -join "`n"
    if ($known -notmatch 'rohit-agent-skills' -and $PSCmdlet.ShouldProcess('Claude Code', 'Add marketplace and install agent-skills')) {
        claude plugin marketplace add $Repo
        if ($LASTEXITCODE) { throw 'Claude marketplace registration failed.' }
        claude plugin install agent-skills@rohit-agent-skills
        if ($LASTEXITCODE) { throw 'Claude plugin installation failed.' }
    } elseif ($known -match 'rohit-agent-skills') { Write-Host 'ok       Claude Code marketplace' }
}
