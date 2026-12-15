function Get-RepoRoot { Split-Path $PSScriptRoot -Parent }
$Agents = Join-Path $HOME '.agents'
$Backup = Join-Path $Agents ("backups\" + (Get-Date -Format 'yyyyMMdd-HHmmss'))

function Backup-Item {
    [CmdletBinding(SupportsShouldProcess)] param($Path)
    $dest = Join-Path $Backup ($Path.Substring($HOME.Length).TrimStart('\', '/') -replace '[\\/:]', '_')
    if ($PSCmdlet.ShouldProcess($Path, "Back up to $dest")) {
        New-Item -ItemType Directory -Force -Path $Backup | Out-Null
        Move-Item -LiteralPath $Path -Destination $dest
        Write-Host "backup   $Path -> $dest"
    }
}
function Set-Link {
    [CmdletBinding(SupportsShouldProcess)] param($Link, $Target, [switch]$File)
    $item = Get-Item -LiteralPath $Link -Force -ErrorAction SilentlyContinue
    if ($item -and $item.LinkType) {
        if ($item.Target -eq $Target) { Write-Host "ok       $Link"; return }
        if ($PSCmdlet.ShouldProcess($Link, 'Remove old link (target is untouched)')) { $item.Delete() }
    } elseif ($item) { Backup-Item $Link }
    if ($PSCmdlet.ShouldProcess($Link, "Link to $Target")) {
        New-Item -ItemType Directory -Force -Path (Split-Path $Link) | Out-Null
        $type = if ($File) { 'SymbolicLink' } else { 'Junction' }
        New-Item -ItemType $type -Path $Link -Target $Target | Out-Null
        Write-Host "linked   $Link -> $Target"
    }
}
