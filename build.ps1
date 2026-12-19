$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$wv = '.deps\WebView'
if (!(Test-Path "$wv\lib\net462\Microsoft.Web.WebView2.Core.dll")) {
    New-Item -ItemType Directory -Force .deps | Out-Null
    $package='.deps\WebView.zip'
    Invoke-WebRequest 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg' -OutFile $package -UseBasicParsing
    if ((Get-FileHash $package).Hash -ne '5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA') { throw 'Unexpected WebView2 package hash' }
    Expand-Archive -LiteralPath $package -DestinationPath $wv -Force
}
if(Test-Path 'dist'){Move-Item -LiteralPath 'dist' -Destination (Join-Path '.deps' ('build-'+[guid]::NewGuid().ToString()))}
New-Item -ItemType Directory -Force dist | Out-Null
Copy-Item "$wv\lib\net462\Microsoft.Web.WebView2.Core.dll","$wv\lib\net462\Microsoft.Web.WebView2.WinForms.dll","$wv\runtimes\win-x64\native\WebView2Loader.dll" dist -Force
Copy-Item "$wv\LICENSE.txt" dist\WebView2-LICENSE.txt
Copy-Item "$wv\NOTICE.txt" dist\WebView2-NOTICE.txt
Copy-Item licenses dist -Recurse -Force
Copy-Item web dist -Recurse -Force
if(Test-Path README.md){Copy-Item README.md dist}
if(Test-Path preview.png){Copy-Item preview.png dist}
Copy-Item docs dist -Recurse -Force
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /win32icon:app.ico /out:dist\Poe2CraftHelper.exe /r:System.Web.Extensions.dll /r:dist\Microsoft.Web.WebView2.Core.dll /r:dist\Microsoft.Web.WebView2.WinForms.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll Overlay.cs Updates.cs
if($LASTEXITCODE){throw 'Compilation failed'}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /win32icon:app.ico /out:dist\Updater.exe Updater.cs
if($LASTEXITCODE){throw 'Update helper compilation failed'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$target=Join-Path $PSScriptRoot 'Poe2-CraftHelper-win-x64.zip'
if(Test-Path $target){Move-Item -LiteralPath $target -Destination '.deps/previous-build.zip' -Force}
[System.IO.Compression.ZipFile]::CreateFromDirectory((Resolve-Path dist).Path,$target)
