#Requires -Version 7
[CmdletBinding(SupportsShouldProcess)] param()
$ErrorActionPreference = 'Stop'
. (Join-Path (Split-Path $PSScriptRoot -Parent) 'common.ps1')
$Repo = Get-RepoRoot
$skillRoots = @(Join-Path $Agents 'skills')
if (Test-Path (Join-Path $HOME '.gemini')) { $skillRoots += Join-Path $HOME '.gemini\config\skills' }
$repoSkills = Join-Path $Repo 'skills'
foreach ($root in $skillRoots) {
    foreach ($skill in Get-ChildItem -LiteralPath $repoSkills -Directory) { Set-Link (Join-Path $root $skill.Name) $skill.FullName }
    Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.LinkType -and "$($_.Target)".StartsWith($repoSkills) -and -not (Test-Path -LiteralPath $_.Target) } |
        ForEach-Object { if ($PSCmdlet.ShouldProcess($_.FullName, 'Remove stale link')) { $_.Delete(); Write-Host "removed  $($_.FullName)" } }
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
