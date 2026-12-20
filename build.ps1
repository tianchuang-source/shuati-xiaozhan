# 刷题小栈 (Quiz Study App)
# Copyright (c) 2026 天窗tianchuang. All rights reserved.
# Licensed under PolyForm Noncommercial 1.0.0 - personal non-commercial use only.
# 源码公开，仅供个人学习，禁止商用；详见根目录 LICENSE 与 NOTICE。
#
# 本脚本不包含任何本机路径或签名口令。配置方式（二选一）：
#   1) 复制 build.local.example.ps1 为 build.local.ps1 并填写（该文件已被 .gitignore 忽略）；
#   2) 设置环境变量：QUIZ_JDK、QUIZ_BUILD_TOOLS、QUIZ_PLATFORM（或 QUIZ_ANDROID_JAR）、
#      QUIZ_KEYSTORE、QUIZ_KEY_ALIAS、QUIZ_KEYSTORE_PASS、QUIZ_KEY_PASS。
# 未配置签名密钥时，脚本会构建出未签名 APK（build\FinalQuiz-unsigned.apk）。
$ErrorActionPreference = 'Stop'
$ROOT = Split-Path -Parent $MyInvocation.MyCommand.Path

$localConfig = Join-Path $ROOT 'build.local.ps1'
if (Test-Path -LiteralPath $localConfig) { . $localConfig }

function Resolve-Setting([string]$EnvName, $Current) {
    $envVal = [Environment]::GetEnvironmentVariable($EnvName)
    if (-not [string]::IsNullOrWhiteSpace($envVal)) { return $envVal }
    if ($null -ne $Current -and -not [string]::IsNullOrWhiteSpace([string]$Current)) { return [string]$Current }
    return $null
}

$JDK = Resolve-Setting 'QUIZ_JDK' $JDK
$BT = Resolve-Setting 'QUIZ_BUILD_TOOLS' $BT
$PLATFORM = Resolve-Setting 'QUIZ_PLATFORM' $PLATFORM
$ANDROID_JAR = Resolve-Setting 'QUIZ_ANDROID_JAR' $ANDROID_JAR
if (-not $ANDROID_JAR -and $PLATFORM) { $ANDROID_JAR = Join-Path $PLATFORM 'android.jar' }

$KEYSTORE = Resolve-Setting 'QUIZ_KEYSTORE' $KEYSTORE
$KEY_ALIAS = Resolve-Setting 'QUIZ_KEY_ALIAS' $KEY_ALIAS
$KEYSTORE_PASS = Resolve-Setting 'QUIZ_KEYSTORE_PASS' $KEYSTORE_PASS
$KEY_PASS = Resolve-Setting 'QUIZ_KEY_PASS' $KEY_PASS
if (-not $KEY_ALIAS) { $KEY_ALIAS = 'quiz' }
if (-not $KEY_PASS) { $KEY_PASS = $KEYSTORE_PASS }

if (-not $JDK) { throw '未配置 JDK：请设置 QUIZ_JDK 或在 build.local.ps1 中填写 $JDK。' }
if (-not $BT) { throw '未配置 Android build-tools：请设置 QUIZ_BUILD_TOOLS 或在 build.local.ps1 中填写 $BT。' }
if (-not $ANDROID_JAR) { throw '未配置 android.jar：请设置 QUIZ_PLATFORM 或 QUIZ_ANDROID_JAR。' }
if (-not (Test-Path -LiteralPath $ANDROID_JAR)) { throw "android.jar not found: $ANDROID_JAR" }
if (-not (Test-Path -LiteralPath (Join-Path $JDK 'bin\javac.exe'))) { throw "JDK not found: $JDK" }
if (-not (Test-Path -LiteralPath (Join-Path $BT 'aapt2.exe'))) { throw "build-tools not found: $BT" }

$env:JAVA_HOME = $JDK
$env:PATH = "$(Join-Path $JDK 'bin');$BT;$env:PATH"
$APP = Join-Path $ROOT 'app'
$BUILD = Join-Path $ROOT 'build'

$manifest = Get-Content -LiteralPath (Join-Path $APP 'AndroidManifest.xml') -Raw -Encoding UTF8
$versionCode = if ($manifest -match 'android:versionCode="(\d+)"') { $Matches[1] } else { '1' }
$versionName = if ($manifest -match 'android:versionName="([^"]+)"') { $Matches[1] } else { '1.0' }

Remove-Item -LiteralPath $BUILD -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $BUILD, (Join-Path $BUILD 'classes'), (Join-Path $BUILD 'dex') | Out-Null

Write-Host "[1/7] aapt2 compile resources"
& "$BT\aapt2.exe" compile --dir "$APP\res" -o "$BUILD\compiled.zip"
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile failed' }

Write-Host "[2/7] aapt2 link (build base apk with assets)"
& "$BT\aapt2.exe" link -o "$BUILD\base.apk" -I "$ANDROID_JAR" --manifest "$APP\AndroidManifest.xml" "$BUILD\compiled.zip" -A "$APP\assets" --min-sdk-version 21 --target-sdk-version 34 --version-code $versionCode --version-name $versionName
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }

Write-Host "[3/7] javac"
$srcs = Get-ChildItem -LiteralPath "$APP\java" -Recurse -Filter *.java | ForEach-Object { $_.FullName }
& "$JDK\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -d "$BUILD\classes" $srcs
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }

Write-Host "[4/7] d8 (dex)"
$classes = Get-ChildItem -LiteralPath "$BUILD\classes" -Recurse -Filter *.class | ForEach-Object { $_.FullName }
$quotedClasses = ($classes | ForEach-Object { "`"$_`"" }) -join ' '
$d8args = "`"$BT\d8.bat`" --release --lib `"$ANDROID_JAR`" --min-api 21 --output `"$BUILD\dex`" $quotedClasses"
cmd /c $d8args
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }

Write-Host "[5/7] add classes.dex into apk"
$env:BUILD_DIR = $BUILD
python -c "import zipfile,os; b=os.environ['BUILD_DIR']; z=zipfile.ZipFile(os.path.join(b,'base.apk'),'a',zipfile.ZIP_DEFLATED); z.write(os.path.join(b,'dex','classes.dex'),'classes.dex'); z.close()"
if ($LASTEXITCODE -ne 0) { throw 'add classes.dex failed' }

Write-Host "[6/7] zipalign"
& "$BT\zipalign.exe" -f -p 4 "$BUILD\base.apk" "$BUILD\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

Write-Host "[7/7] sign"
if (-not $KEYSTORE) {
    Copy-Item -LiteralPath "$BUILD\aligned.apk" -Destination "$BUILD\FinalQuiz-unsigned.apk" -Force
    Write-Host "[提示] 未配置签名密钥，已生成未签名 APK：$BUILD\FinalQuiz-unsigned.apk"
    Write-Host "[提示] 如需安装到手机，请使用自己的 keystore 通过 apksigner 签名，或参考 README 配置 build.local.ps1。"
    Get-Item -LiteralPath "$BUILD\FinalQuiz-unsigned.apk" | Select-Object FullName, @{n = 'MB'; e = { [math]::Round($_.Length / 1MB, 2) } }
    exit 0
}
if (-not [System.IO.Path]::IsPathRooted($KEYSTORE)) { $KEYSTORE = Join-Path $ROOT $KEYSTORE }
if (-not (Test-Path -LiteralPath $KEYSTORE)) { throw "签名密钥不存在：$KEYSTORE" }
if (-not $KEYSTORE_PASS) { throw '已配置密钥但未提供口令：请设置 QUIZ_KEYSTORE_PASS 或在 build.local.ps1 中填写 $KEYSTORE_PASS。' }

& "$BT\apksigner.bat" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass "pass:$KEYSTORE_PASS" --key-pass "pass:$KEY_PASS" --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out "$BUILD\FinalQuiz.apk" "$BUILD\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw 'apksigner sign failed' }
& "$BT\apksigner.bat" verify --verbose "$BUILD\FinalQuiz.apk"
if ($LASTEXITCODE -ne 0) { throw 'apksigner verify failed' }
& "$BT\aapt2.exe" dump badging "$BUILD\FinalQuiz.apk" | Select-Object -First 6
Get-Item -LiteralPath "$BUILD\FinalQuiz.apk" | Select-Object FullName, @{n = 'MB'; e = { [math]::Round($_.Length / 1MB, 2) } }