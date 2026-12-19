# 刷题小栈 本地构建配置示例
# Copyright (c) 2026 天窗tianchuang. All rights reserved.
# Licensed under PolyForm Noncommercial 1.0.0 - personal non-commercial use only.
#
# 使用方式：复制本文件为 build.local.ps1，然后填写自己的本机路径与签名信息。
# build.local.ps1 已被 .gitignore 忽略，请勿提交到公开仓库。

# JDK 17 根目录（包含 bin\javac.exe）
$JDK = "C:\path\to\jdk-17"

# Android build-tools 目录（包含 aapt2.exe、d8.bat、zipalign.exe、apksigner.bat）
$BT = "C:\path\to\android-sdk\build-tools\34.0.0"

# Android 34 平台目录（包含 android.jar）
$PLATFORM = "C:\path\to\android-sdk\platforms\android-34"

# 签名密钥（可选；不填写则输出未签名 APK）
$KEYSTORE = "C:\path\to\your-keystore.jks"
$KEY_ALIAS = "quiz"
$KEYSTORE_PASS = "your-store-password"
$KEY_PASS = "your-key-password"