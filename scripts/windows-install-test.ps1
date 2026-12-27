# Exercises only a fresh, disposable GitHub-hosted Windows runner.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw 'Use a GitHub-hosted runner for the installer test.'
}
$desktop = 'HKCU:\Control Panel\Desktop'
$saver = Join-Path $env:LOCALAPPDATA 'Summit\Summit.scr'
if (Test-Path $saver) { throw 'The runner already has Summit' }
function Read-Desktop {
    $values = Get-ItemProperty -LiteralPath $desktop
    return @([string]$values.'SCRNSAVE.EXE', [string]$values.ScreenSaveTimeOut, [string]$values.ScreenSaverIsSecure)
}
function Invoke-Installer([string]$mode) {
    $program = Start-Process -FilePath 'build/windows/Summit.exe' -ArgumentList $mode -Wait -PassThru
    if ($program.ExitCode -ne 0) { throw "Installer failed in $mode" }
}
$before = Read-Desktop
try {
    Invoke-Installer '--install'
    Invoke-Installer '--install'
    $after = Read-Desktop
    if ($after[0] -ne $saver -or !(Test-Path $saver)) { throw 'Windows did not select Summit' }
    if ($before[1] -ne $after[1] -or $before[2] -ne $after[2]) { throw 'Lock preferences changed' }
} finally {
    Invoke-Installer '--uninstall'
}
$restored = Read-Desktop
if (($before -join '|') -ne ($restored -join '|') -or (Test-Path $saver)) { throw 'Did not restore the previous saver' }
Write-Output 'Installation, update, unchanged wait time and sign-in settings, and removal passed.'
