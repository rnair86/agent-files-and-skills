#Requires -Version 7
[CmdletBinding(SupportsShouldProcess)] param()
$ErrorActionPreference = 'Stop'
. (Join-Path (Split-Path $PSScriptRoot -Parent) 'common.ps1')
$Repo = Get-RepoRoot
function Test-FileSymlink {
    $probe = Join-Path ([IO.Path]::GetTempPath()) "agent-skills-probe-$PID"
    try { New-Item -ItemType SymbolicLink -Path $probe -Target $PSCommandPath -WhatIf:$false | Out-Null; $true }
    catch { $false }
    finally { if (Test-Path -LiteralPath $probe) { (Get-Item -LiteralPath $probe -Force).Delete() } }
}
if ($WhatIfPreference -or (Test-FileSymlink)) { Set-Link (Join-Path $Agents 'AGENTS.md') (Join-Path $Repo 'AgentFiles\AGENTS.md') -File }
else { Write-Warning 'Skipped AGENTS.md link: enable Developer Mode and re-run.' }
$local = Join-Path $Agents 'AGENTS.local.md'
if (-not (Test-Path -LiteralPath $local) -and $PSCmdlet.ShouldProcess($local, 'Create from template')) {
    New-Item -ItemType Directory -Force -Path $Agents | Out-Null
    Copy-Item (Join-Path $Repo 'AGENTS.local.template.md') $local
    Write-Host "created  $local"
}
