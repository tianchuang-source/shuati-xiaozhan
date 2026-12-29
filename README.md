# 刷题小栈

> **Copyright (c) 2026 天窗tianchuang. All rights reserved.**
>
> 源码公开，仅供个人学习、研究与非商业用途；**禁止商用**、付费分发、广告变现或二次打包上架。
> 许可协议：[PolyForm Noncommercial License 1.0.0](LICENSE)（SPDX：`PolyForm-Noncommercial-1.0.0`）。

刷题小栈是一款**核心功能纯离线、无广告**的安卓本地刷题 App。支持导入 Word（`.docx`）题库和**图片识别导入**（离线 OCR 自动区分「完整题目」与「题目配图」），自动识别五大题型，按题型设置考试分值，支持背题模式、错题本、自定义考试方案、横向轮播滑动切题和**自动检查更新**，并适配手机、平板与横竖屏。

- 当前版本：`v1.5`（versionCode 26）
- 作者 / 著作权人：**天窗tianchuang**
- 应用包名：`com.quiz.finalprep`
- 支持系统：Android 5.0 及以上（minSdk 21，targetSdk 34），适配手机与平板（大屏、横屏、小屏）
- 安装包：见 GitHub Releases 中的 `shuati-xiaozhan-v1.5.apk`
- 使用说明：[使用说明.txt](使用说明.txt)

## 功能特性

- **Word / PDF / 文本题库导入**：选择 `.docx`、文本型 `.pdf`、`.txt` 或 `.md` 文件，自动识别单选题、多选题、判断题、简答题、计算题五类题型，题目、答案、解析一并整理。PDF 使用内置 pdf.js **完全离线提取文字**（支持多页、中文 CMap、页脚页码清理，单文件上限 30 MB）；扫描版/图片版 PDF 没有可提取文字时会提示改用「图片识别导入」。
- **图片识别导入（离线 OCR）**：在首页点「图片识别导入」，或在题库详情页点「图片识别导入」直接导入到当前题库；一次可选 1–9 张图片。内置 Tesseract.js 离线识别中英文（不联网、不调用任何在线服务）：
  - 自动区分图片是**完整题目**还是**题目配图**：完整题目提取文字并解析成题目（单选 / 多选 / 判断 / 简答 / 计算）；题目配图自动挂载到对应题目
  - 识别结果可预览、逐项校对：可修改 OCR 文字后重新解析、在「完整题目 / 题目配图」之间手动切换、移除条目
  - 配图自动关联规则：优先匹配题干/选项/解析里引用的图号（如「图1」「Fig.1」），其次匹配目标题库已有题目，再按同批次相邻题目关联；未匹配到时会要求手动选择对应题目
  - 题卡内直接展示配图，点击可放大查看；「纠错」弹窗内可移除或继续添加配图（每道题最多 4 张）；导出/导入备份包含配图
- **多设备适配**：不锁定竖屏，支持手机竖屏/横屏、平板竖屏/横屏、小屏手机（≤340px）与大屏（≥1000px）；平板上首页、题库详情、刷题、答题卡与弹窗自动加宽并居中，刘海屏适配安全区。
- **多种练习方式**：顺序练习、随机练习、题型练习、章节练习、收藏练习、笔记本、搜索练习。
- **随机练习记忆（v1.3）**：随机练习会记住每道题的历史作答情况，自动**优先给出未作答和答错过的题目**，已答对题排在后面；每一档内部仍随机打乱，避免固定顺序。
- **背题模式 / 答题模式**：刷题练习和错题本顶部可一键切换；背题模式直接高亮正确答案并展示解析，不参与判分、不记对错。
- **错题本（背题模式 / 答题模式 / 错题次数）**：点击题库详情页的「错题本」后，可直接选择**背题模式**或**答题模式**，也可进入**错题次数**按累计答错次数分组练习：
  - 错题次数自动统计每道题答错了几次（练习、考试、主观题自评均计入），页面展示「错1次」「错2次」「错3次」「错4次」…各档题目数量；最多档位超过 4 次时自动扩展
  - 点击「错N次」开始练习该分组的题目，进入后仍可在顶部**切换背题模式 / 答题模式**
  - 每道题题卡显示「累计错 N 次」；答错一次记 1 次，答对后移出错题本但历史错误次数继续保留
  - 兼容旧版本数据：升级后原来错题本中的错题自动记为「错1次」
- **斩题本**：已掌握的题可斩题，不再出现在普通练习中。
- **自定义模拟考试**：
  - 按题型设置题量与单题分值，支持 0.5 分小数
  - 自定义时长（1–300 分钟）
  - 固定按题型顺序出题：**单选 → 多选 → 判断 → 简答 → 计算**
  - 考试方案可命名保存、一键载入，并自动记住上次考试方案
  - 考试答完自动下一题（仅单选、判断，可开关）
  - 交卷后可直接查看本次所有错题，支持背题模式逐题记忆
- **界面与交互**：12 种主题色、深色模式、4 档字号、自定义背景图片、下一题按钮大小自定义、切题方式（仅按钮 / 仅滑动 / 按钮+滑动）、相邻题卡横向轮播跟手滑动（**滑动超过页面宽度 50%** 或**快速轻扫 ≥55px** 松手即切换，否则按当前位置平滑回弹）。
- **自动检查更新（v1.2）**：启动时自动检索 GitHub Releases（每 12 小时最多一次），发现更高 versionCode 的新版本时弹窗展示更新内容和安装包大小，点「前往下载」用系统浏览器打开 GitHub 下载 APK；设置页可手动「检查更新」或关闭启动自动检查。
- **隐私说明**：核心功能（刷题、导入、离线 OCR、错题本、备份等）完全离线运行，无广告、无统计 SDK；题库、配图与记录仅保存在本机。**唯一联网行为**是检查更新时通过 HTTPS 请求 GitHub Releases API（仅获取版本号、更新说明和下载链接，不登录、不收集、不上传任何个人数据）；可在「设置与主题 → 版本更新」关闭启动自动检查。离线 OCR 使用开源 Tesseract.js 及中英文语言模型，PDF 解析使用开源 pdf.js，全部随安装包内置，许可文本见 `app/assets/vendor/tesseract/` 与 `app/assets/vendor/pdfjs/LICENSE-pdfjs.txt`。

## 项目截图

| 背题模式 | 错题本背题 | 考试成绩 | 本次错题回顾 |
| --- | --- | --- | --- |
| ![背题模式](screenshots/01_recite_mode.png) | ![错题本背题](screenshots/02_wrong_book.png) | ![考试成绩](screenshots/03_exam_result.png) | ![本次错题回顾](screenshots/04_exam_wrong_review.png) |

关于页版权声明：

![关于页版权声明](screenshots/05_about_copyright.png)

图片识别导入、题目配图与平板布局：

| 图片识别结果预览 | 题卡展示配图 | 平板端题库详情 |
| --- | --- | --- |
| ![图片识别结果预览](screenshots/06_image_import_preview.png) | ![题卡展示配图](screenshots/07_quiz_figure.png) | ![平板端题库详情](screenshots/08_tablet_layout.png) |

错题本与错题次数（v1.1）：

| 错题次数面板 | 错题本 · 错2次 | 平板端错题次数 |
| --- | --- | --- |
| ![错题次数面板](screenshots/09_wrong_times.png) | ![错题本 · 错2次](screenshots/10_wrong_times_quiz.png) | ![平板端错题次数](screenshots/11_wrong_times_tablet.png) |

## 目录结构

```text
.
├─ app/
│  ├─ assets/              # WebView 前端：HTML / CSS / JS，vendor/tesseract 为离线 OCR 资源，vendor/pdfjs 为离线 PDF 解析资源
│  ├─ java/                # Android 壳（WebView、文件/多图选择、图片压缩、本地存储）
│  ├─ res/                 # 应用名、主题、图标
│  └─ AndroidManifest.xml
├─ build.ps1               # 公开构建脚本（不含本机路径与签名口令）
├─ build.local.example.ps1 # 本地配置模板（复制为 build.local.ps1 使用）
├─ .gitignore              # 忽略本地配置、密钥与构建产物
├─ LICENSE                 # PolyForm Noncommercial 1.0.0
├─ NOTICE                  # 版权与作者声明
├─ README.md
├─ 使用说明.txt
└─ screenshots/            # 项目截图
```

## 构建

需要准备：

- JDK 17
- Android build-tools 34（`aapt2`、`d8`、`zipalign`、`apksigner`）
- Android 34 平台（`android.jar`）
- Python 3（构建脚本中用于把 `classes.dex` 写入 APK）
- Windows PowerShell

构建步骤：

1. 复制 `build.local.example.ps1` 为 `build.local.ps1`，填写自己的 `$JDK`、`$BT`、`$PLATFORM` 路径；
2. 如需签名安装，在 `build.local.ps1` 中填写**自己的** keystore 路径与口令；不填写则输出未签名 APK；
3. 执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
```

- 已配置签名：产物位于 `build\FinalQuiz.apk`；
- 未配置签名：产物位于 `build\FinalQuiz-unsigned.apk`，需自行用 `apksigner` 签名后安装；
- 也可以通过环境变量配置：`QUIZ_JDK`、`QUIZ_BUILD_TOOLS`、`QUIZ_PLATFORM`、`QUIZ_KEYSTORE`、`QUIZ_KEY_ALIAS`、`QUIZ_KEYSTORE_PASS`、`QUIZ_KEY_PASS`。

> **安全说明**：`build.local.ps1`、`*.keystore`、`*.jks`、`build/` 均已写入 `.gitignore`，不会进入版本控制。官方发布的 `刷题小栈.apk` 由作者使用私人密钥签名，公开仓库中不包含私钥；丢失签名密钥后将无法覆盖安装更新旧版本。

### 发布新版本（供更新检查识别）

1. 先把 `app/AndroidManifest.xml` 的 `android:versionCode` 加 1，并按需修改 `android:versionName`（同时修改 `app/assets/app.js` 中的 `APP_VERSION_NAME`）。
2. 用同一签名密钥构建 `build\FinalQuiz.apk`，重命名为 `shuati-xiaozhan-vX.Y.apk` 上传到 GitHub Release。
3. **必须在 Release 说明正文里写明 `versionCode N`**（例如 `当前安装包 versionCode 24`），更新检查会读取各正式 Release 正文中的 `versionCode` 最大值，并取对应 Release 的 `.apk` 资产作为下载地址；请勿把 Release 标为 draft 或 pre-release。
4. 在手机上覆盖安装同签名的新 APK 即可保留全部本机数据。

## 版权与许可

```text
Copyright (c) 2026 天窗tianchuang. All rights reserved.
```

- 本项目的源码、界面、图标与文档版权归 **天窗tianchuang** 所有。
- 源码采用 **PolyForm Noncommercial License 1.0.0** 许可：允许个人学习、研究、实验及非商业用途，**不允许任何商业用途**。
- 再分发源码或安装包时，必须保留版权声明、`LICENSE` 全文以及 `Required Notice:` 声明。
- 禁止未经书面许可的商用、付费分发、广告变现、换皮打包上架。
- 如需商业授权，请通过项目仓库 Issue 联系作者 **天窗tianchuang**。
- 许可协议全文以根目录 [LICENSE](LICENSE) 为准；`README` 中的中文说明仅为便于理解，不替代许可证正文。

## 创作证据与署名

- 作者署名 / 著作权人：**天窗tianchuang**
- 版本：`刷题小栈 v1.0`（2026 年初版）、`v1.1`（新增错题次数与稳定性优化，2026）、`v1.2`（新增自动检查更新，2026）、`v1.3`（随机练习记忆，优先未答与错题，2026）、`v1.4`（新增 PDF 题库导入，离线提取文字，2026）、`v1.5`（修复题型识别：选择题大类下的单选不再误判为多选，按答案自动区分单选/多选，2026）
- 本仓库中每个源码文件顶部均保留版权文件头；应用内「设置与主题 → 关于」页面展示版权行。
- Git 提交历史、源码文件头、`NOTICE`、`LICENSE`、APK 签名证书与带作者的提交记录可作为创作与版本时间证据。
- 如需更强的权属证明，可在中国版权保护中心申请《计算机软件著作权登记证书》，登记时软件名称填写「刷题小栈」，著作权人填写「天窗tianchuang」。