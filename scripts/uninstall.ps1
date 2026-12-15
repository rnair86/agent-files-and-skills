#Requires -Version 7
[CmdletBinding(SupportsShouldProcess)]
param([ValidateSet('agent-files', 'skills', 'hooks', 'all')][string]$Component)
$ErrorActionPreference = 'Stop'
if (-not $Component) {
    Write-Host "1. Agent files`n2. Skills`n3. Hooks`n4. All"
    $choice = Read-Host 'Choose what to uninstall (1-4)'
    $Component = switch ($choice) { '1' { 'agent-files' } '2' { 'skills' } '3' { 'hooks' } '4' { 'all' } default { throw 'Invalid choice.' } }
}
$runtime = if (Get-Command bun -ErrorAction SilentlyContinue) { 'bun' } elseif (Get-Command node -ErrorAction SilentlyContinue) { 'node' } else { throw 'Bun or Node.js must be on PATH.' }
$dry = if ($WhatIfPreference) { '--dry-run' } else { $null }
& $runtime (Join-Path $PSScriptRoot 'uninstall.mjs') $Component $dry
if ($LASTEXITCODE) { throw 'Uninstaller failed.' }
