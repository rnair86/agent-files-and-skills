#Requires -Version 7
[CmdletBinding(SupportsShouldProcess)] param()
$ErrorActionPreference = 'Stop'
. (Join-Path (Split-Path $PSScriptRoot -Parent) 'common.ps1')
$Repo = Get-RepoRoot
$runtime = if (Get-Command bun -ErrorAction SilentlyContinue) { 'bun' } elseif (Get-Command node -ErrorAction SilentlyContinue) { 'node' } else { throw 'Bun or Node.js must be on PATH.' }
Set-Link (Join-Path $Agents 'hooks') (Join-Path $Repo 'hooks')
$dry = if ($WhatIfPreference) { '--dry-run' } else { $null }
& $runtime (Join-Path $Repo 'setup\wire-hooks.mjs') --runtime $runtime $dry
if ($LASTEXITCODE) { throw 'wire-hooks.mjs failed.' }
Write-Host "Test with: $runtime `"$Repo\hooks\guard.test.mjs`""
