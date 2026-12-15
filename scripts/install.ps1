#Requires -Version 7
[CmdletBinding(SupportsShouldProcess)]
param([ValidateSet('agent-files', 'skills', 'hooks', 'all')][string]$Component)
$ErrorActionPreference = 'Stop'
if (-not $Component) {
    Write-Host "1. Agent files`n2. Skills`n3. Hooks`n4. All"
    $choice = Read-Host 'Choose what to install (1-4)'
    $Component = switch ($choice) { '1' { 'agent-files' } '2' { 'skills' } '3' { 'hooks' } '4' { 'all' } default { throw 'Invalid choice.' } }
}
$components = if ($Component -eq 'all') { @('agent-files', 'skills', 'hooks') } else { @($Component) }
if ('hooks' -in $components -and -not (Get-Command bun -ErrorAction SilentlyContinue) -and -not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Bun or Node.js must be on PATH to install hooks.'
}
foreach ($item in $components) {
    Write-Host "`nInstalling $item"
    & (Join-Path $PSScriptRoot "$item/install.ps1") -WhatIf:$WhatIfPreference
}
