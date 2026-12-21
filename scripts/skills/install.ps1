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
    $market = 'rohit-agent-skills'
    $plugin = "rnair-skills@$market"
    $oldPlugin = "agent-skills@$market"
    $installed = (claude plugin list 2>$null) -join "`n"
    if ($installed.Contains($oldPlugin) -and $PSCmdlet.ShouldProcess('Claude Code', "Uninstall renamed plugin $oldPlugin")) {
        claude plugin uninstall $oldPlugin
        if ($LASTEXITCODE) { throw 'Removing the renamed Claude plugin failed.' }
    }
    if ($installed.Contains($plugin)) {
        Write-Host "ok       Claude Code plugin $plugin"
    } elseif ($PSCmdlet.ShouldProcess('Claude Code', "Install plugin $plugin")) {
        if (((claude plugin marketplace list 2>$null) -join "`n").Contains($market)) { claude plugin marketplace update $market }
        else { claude plugin marketplace add $Repo }
        if ($LASTEXITCODE) { throw 'Claude marketplace registration failed.' }
        claude plugin install $plugin
        if ($LASTEXITCODE) { throw 'Claude plugin installation failed.' }
    }
}
