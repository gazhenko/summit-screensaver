# Run from a Visual Studio x64 developer shell with the Windows 11 SDK.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '../..')
function Confirm-Tool([string]$tool) {
    if ($LASTEXITCODE -ne 0) { throw "$tool exited with $LASTEXITCODE" }
}
node scripts/embed.cjs
Confirm-Tool 'embed'
$version = (Get-Content -Raw VERSION).Trim()
$sdk = '1.0.4443.33'
$digest = 'a570cb0767db31c525040c4f889aa32cedbd71ff92d5fc2e0e98b85f9530d44b'
$url = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdk/microsoft.web.webview2.$sdk.nupkg"
$archive = 'build/webview2.zip'
if (!(Test-Path $archive) -or (Get-FileHash $archive).Hash -ne $digest) {
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $archive
}
if ((Get-FileHash $archive).Hash -ne $digest) { throw 'WebView2 SDK checksum mismatch' }
Expand-Archive -Force $archive 'build/webview2'
New-Item -Type Directory -Force -Path 'build/windows', 'dist' | Out-Null
$numbers = $version.Replace('.', ',') + ',0'
@"
#define SUMMIT_VERSION_COMMAS $numbers
#define SUMMIT_VERSION "$version"
#include "native/windows/Summit.rc"
"@ | Set-Content -Path 'build/resources.rc' -Encoding ASCII
rc.exe /nologo /I . /I native/windows /fo build/Summit.res build/resources.rc
Confirm-Tool 'rc'
cl.exe /nologo /EHsc /std:c++17 /O2 /W4 /MT /utf-8 /DUNICODE /D_UNICODE /D_WIN32_WINNT=0x0A00 /D_CRT_SECURE_NO_WARNINGS `
    /Ibuild /Ibuild/webview2/build/native/include /Fobuild/Summit.obj native/windows/Summit.cpp `
    /link /SUBSYSTEM:WINDOWS /OUT:build/windows/Summit.exe build/Summit.res `
    build/webview2/build/native/x64/WebView2LoaderStatic.lib Ole32.lib OleAut32.lib Shell32.lib `
    User32.lib Shlwapi.lib Advapi32.lib Version.lib Gdi32.lib Pdh.lib Wtsapi32.lib WinSQLite3.lib
Confirm-Tool 'cl'
Copy-Item 'build/webview2/LICENSE.txt' 'build/windows/WebView2-LICENSE.txt'
Copy-Item 'build/webview2/NOTICE.txt' 'build/windows/WebView2-NOTICE.txt'
Copy-Item 'LICENSE' 'build/windows/Summit-LICENSE.txt'
Copy-Item 'native/windows/README.txt' 'build/windows/README.txt'
Compress-Archive -Force -Path 'build/windows/Summit.exe', 'build/windows/*.txt' -DestinationPath 'dist/Summit-Windows-x64.zip'
