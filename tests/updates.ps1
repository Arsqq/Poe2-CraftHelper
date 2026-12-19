$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$base=Join-Path $PWD ('.deps\test-'+[guid]::NewGuid().ToString('N'))
$work=Join-Path $base '.update-test'
New-Item -ItemType Directory -Path $work -Force | Out-Null
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:exe /platform:x64 /codepage:65001 "/out:$base\checks.exe" /r:System.Web.Extensions.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Windows.Forms.dll Updates.cs "$PSScriptRoot\updates.cs"
if($LASTEXITCODE){throw 'Update tests failed to compile'}
& "$base\checks.exe" Poe2-CraftHelper-win-x64.zip $work
if($LASTEXITCODE){throw 'Verification failed'}
Copy-Item dist\Updater.exe $work
Set-Content "$base\Poe2CraftHelper.exe" 'original'
Set-Content "$base\unrelated.txt" 'untouched'
$p=Start-Process "$work\Updater.exe" -ArgumentList '--test' -WindowStyle Hidden -Wait -PassThru
if($p.ExitCode -or (Get-FileHash "$base\Poe2CraftHelper.exe").Hash -ne (Get-FileHash dist\Poe2CraftHelper.exe).Hash -or (Get-Content "$work\previous\Poe2CraftHelper.exe") -ne 'original' -or (Get-Content "$base\unrelated.txt") -ne 'untouched'){throw 'Install failed'}
$fail=Join-Path $base '.update-rollback'
New-Item -ItemType Directory -Path "$fail\next\web" -Force | Out-Null
Copy-Item dist\Updater.exe $fail
Set-Content "$fail\next\Poe2CraftHelper.exe" 'invalid'
Set-Content "$fail\next\web\index.html" 'invalid'
$lock=[System.IO.File]::OpenRead("$base\web\index.html")
try{
    $p=Start-Process "$fail\Updater.exe" -ArgumentList '--test' -WindowStyle Hidden -Wait -PassThru
    if($p.ExitCode -ne 1 -or (Get-FileHash "$base\Poe2CraftHelper.exe").Hash -ne (Get-FileHash dist\Poe2CraftHelper.exe).Hash){throw 'Rollback failed'}
}finally{$lock.Dispose()}
Write-Output 'Installation, preserved files and rollback checks passed'
