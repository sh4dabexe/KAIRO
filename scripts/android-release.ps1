param([switch]$SignOnly)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (!$env:JAVA_HOME) { $env:JAVA_HOME = "$env:ProgramFiles\Android\Android Studio\jbr" }
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
$tools = Join-Path $env:ANDROID_HOME 'build-tools\37.0.0'
$signer = Join-Path $tools 'apksigner.bat'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
if (!(Test-Path $signer)) { throw 'Install Android SDK Build Tools 37.0.0.' }
if (!$SignOnly) {
    npm.cmd run android:sync
    if ($LASTEXITCODE) { throw 'Capacitor sync failed.' }
    & frontend\android\gradlew.bat -p frontend/android :app:assembleRelease --max-workers=4
    if ($LASTEXITCODE) { throw 'Android build failed.' }
}
$unsigned = 'frontend\android\app\build\outputs\apk\release\app-release-unsigned.apk'
if (!(Test-Path $unsigned)) { throw 'No unsigned release APK found.' }
$keys = Join-Path $env:USERPROFILE '.android\kairo-signing'
$store = Join-Path $keys 'kairo.p12'
$password = Join-Path $keys 'password.dpapi'
$apk = Join-Path (Get-Location) 'dist\KAIRO.apk'
New-Item -ItemType Directory -Force -Path $keys,'dist' | Out-Null
if ((Test-Path $store) -ne (Test-Path $password)) { throw 'Restore the missing signing file before continuing.' }
try {
    if (!(Test-Path $store)) {
        $bytes = New-Object byte[] 32
        [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        $env:KAIRO_SIGN_PASS = [Convert]::ToBase64String($bytes)
        $secret = ConvertTo-SecureString $env:KAIRO_SIGN_PASS -AsPlainText -Force
        $secret | ConvertFrom-SecureString | Set-Content -LiteralPath $password
        & "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -alias kairo -keyalg RSA -keysize 3072 -validity 10000 -storetype PKCS12 -keystore $store -storepass:env KAIRO_SIGN_PASS -dname 'CN=KAIRO'
        if ($LASTEXITCODE) { throw 'Key creation failed.' }
    } else {
        $secret = Get-Content -LiteralPath $password | ConvertTo-SecureString
        $env:KAIRO_SIGN_PASS = [Net.NetworkCredential]::new('', $secret).Password
    }
    & $signer sign --ks $store --ks-key-alias kairo --ks-pass env:KAIRO_SIGN_PASS --v4-signing-enabled false --out $apk $unsigned
    if ($LASTEXITCODE) { throw 'Signing failed.' }
} finally {
    Remove-Item Env:KAIRO_SIGN_PASS -ErrorAction SilentlyContinue
}
& $signer verify --verbose --print-certs $apk
if ($LASTEXITCODE) { throw 'Signature verification failed.' }
& "$tools\zipalign.exe" -c -P 16 4 $apk
if ($LASTEXITCODE) { throw 'Package alignment verification failed.' }
Get-FileHash -LiteralPath $apk
