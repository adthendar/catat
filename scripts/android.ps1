param([string]$Serial)
$ErrorActionPreference='Stop'
$adb=Join-Path "$env:LOCALAPPDATA" 'Android\Sdk\platform-tools\adb.exe'
if($env:ANDROID_HOME){$adb=Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'}
$apk=Join-Path $PSScriptRoot '..\apps\mobile\build\app\outputs\flutter-apk\app-debug.apk'
if(!(Test-Path -LiteralPath $apk)){throw 'Build APK debug dahulu.'}
$target=@()
if($Serial){$target=@('-s',$Serial)}
& $adb @target reverse tcp:54801 tcp:54801
if($LASTEXITCODE){throw 'Hubungkan satu perangkat Android dengan USB debugging dan izinkan akses ADB.'}
& $adb @target install -r $apk
if($LASTEXITCODE){throw 'Instalasi tidak berhasil.'}
& $adb @target shell am start -n id.catatkita.catet/.MainActivity