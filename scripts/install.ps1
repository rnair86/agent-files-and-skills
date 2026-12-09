#Requires -Version 7
<#
  Links this repo into every agent's folders and wires the destructive-command guard. Safe to re-run.
  Usage:  pwsh -File "D:\Agent Skills\scripts\install.ps1"          (add -WhatIf to preview)
  Needs:  Node.js on PATH. Developer Mode (or admin) only for the AGENTS.md file symlink.
#>
[CmdletBinding(SupportsShouldProcess)]
param()
$ErrorActionPreference = 'Stop'

$Repo   = Split-Path $PSScriptRoot -Parent
$Agents = Join-Path $HOME '.agents'
$Backup = Join-Path $Agents ("backups\" + (Get-Date -Format 'yyyyMMdd-HHmmss'))

# Moves a real file or folder out of the way, keeping its name under ~/.agents/backups/<timestamp>/.
function Backup-Item {
    [CmdletBinding(SupportsShouldProcess)] param($Path)
    $dest = Join-Path $Backup ($Path.Substring($HOME.Length).TrimStart('\', '/') -replace '[\\/:]', '_')
    if ($PSCmdlet.ShouldProcess($Path, "Back up to $dest")) {
        New-Item -ItemType Directory -Force -Path $Backup | Out-Null
        Move-Item -LiteralPath $Path -Destination $dest
    }
    Write-Host "backup   $Path -> $dest"
}

# Creates a junction (folders, no admin needed) or symlink (files). Skips if already correct.
function Set-Link {
    [CmdletBinding(SupportsShouldProcess)] param($Link, $Target, [switch]$File)
    $item = Get-Item -LiteralPath $Link -Force -ErrorAction SilentlyContinue
    if ($item -and $item.LinkType) {
        if ($item.Target -eq $Target) { Write-Host "ok       $Link"; return }
        if ($PSCmdlet.ShouldProcess($Link, 'Remove old link (target is untouched)')) { $item.Delete() }
    } elseif ($item) {
        Backup-Item $Link
    }
    if ($PSCmdlet.ShouldProcess($Link, "Link to $Target")) {
        New-Item -ItemType Directory -Force -Path (Split-Path $Link) | Out-Null
        $type = if ($File) { 'SymbolicLink' } else { 'Junction' }
        New-Item -ItemType $type -Path $Link -Target $Target | Out-Null
    }
    Write-Host "linked   $Link -> $Target"
}

# File symlinks need Developer Mode or admin. Probe once so we never back up a file we can't replace.
function Test-FileSymlink {
    $probe = Join-Path ([IO.Path]::GetTempPath()) "agent-skills-probe-$PID"
    try { New-Item -ItemType SymbolicLink -Path $probe -Target $PSCommandPath | Out-Null; $true }
    catch { $false }
    finally { if (Test-Path -LiteralPath $probe) { (Get-Item -LiteralPath $probe -Force).Delete() } }
}

# 1. Global rules, local overrides, and the guard folder
if (Test-FileSymlink) {
    Set-Link (Join-Path $Agents 'AGENTS.md') (Join-Path $Repo 'AgentFiles\AGENTS.md') -File
} else {
    Write-Warning "Skipped AGENTS.md link: turn on Developer Mode (Settings > System > For developers) and re-run."
}
$local = Join-Path $Agents 'AGENTS.local.md'
if (-not (Test-Path -LiteralPath $local) -and $PSCmdlet.ShouldProcess($local, 'Create from template')) {
    Copy-Item (Join-Path $Repo 'AGENTS.local.template.md') $local
    Write-Host "created  $local"
}
Set-Link (Join-Path $Agents 'hooks') (Join-Path $Repo 'hooks')

# 2. Skills: one junction per skill, so skills installed by other tools (npx skills) stay where they are.
#    ~/.agents/skills covers Codex, Cursor, OpenCode, and Muse. Antigravity needs its own folder.
#    Claude Code gets them from the plugin (step 4), so no ~/.claude/skills links: Cursor, OpenCode,
#    and Muse also scan ~/.claude/skills and would load every skill twice.
$skillRoots = @(Join-Path $Agents 'skills')
if (Test-Path (Join-Path $HOME '.gemini')) { $skillRoots += Join-Path $HOME '.gemini\config\skills' }
$repoSkills = Join-Path $Repo 'skills'
foreach ($root in $skillRoots) {
    foreach ($skill in Get-ChildItem -LiteralPath $repoSkills -Directory) {
        Set-Link (Join-Path $root $skill.Name) $skill.FullName
    }
    # Remove links to skills that were deleted or renamed in the repo
    Get-ChildItem -LiteralPath $root -Directory -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.LinkType -and "$($_.Target)".StartsWith($repoSkills) -and -not (Test-Path -LiteralPath $_.Target) } |
        ForEach-Object { if ($PSCmdlet.ShouldProcess($_.FullName, 'Remove stale link')) { $_.Delete(); Write-Host "removed  $($_.FullName)" } }
}

# 3. Guard hooks for each installed agent
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js is not on PATH. Install it, then re-run.' }
$dry = if ($WhatIfPreference) { '--dry-run' } else { $null }
node (Join-Path $Repo 'setup\wire-hooks.mjs') $dry
if ($LASTEXITCODE) { throw 'wire-hooks.mjs failed.' }

# 4. Claude Code plugin (skills). Reads straight from this folder, so edits apply on the next session.
if (Get-Command claude -ErrorAction SilentlyContinue) {
    $known = (claude plugin marketplace list 2>$null) -join "`n"
    if ($known -notmatch 'rohit-agent-skills' -and $PSCmdlet.ShouldProcess('Claude Code', 'Add marketplace and install agent-skills')) {
        claude plugin marketplace add $Repo
        claude plugin install agent-skills@rohit-agent-skills
    } else { Write-Host 'ok       Claude Code plugin' }
}

Write-Host "`nDone. Test with: node `"$Repo\hooks\guard.test.mjs`""
