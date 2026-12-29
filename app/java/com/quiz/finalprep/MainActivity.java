/*
 * 刷题小栈 (Quiz Study App)
 * Copyright (c) 2026 天窗tianchuang. All rights reserved.
 * Licensed under PolyForm Noncommercial 1.0.0 - personal non-commercial use only.
 * 源码公开，仅供个人学习，禁止商用；详见根目录 LICENSE 与 NOTICE。
 */
package com.quiz.finalprep;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Xml;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;

import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends Activity {

    private static final int REQ_DOCX = 1001;
    private static final int REQ_BACKUP_SAVE = 1002;
    private static final int REQ_BACKUP_OPEN = 1003;
    private static final int REQ_BG_IMAGE = 1004;
    private static final int REQ_IMAGES = 1005;

    private static final String APP_HOST = "appassets.local";
    private static final String APP_BASE = "https://" + APP_HOST + "/";
    private static final int MAX_PICK_IMAGES = 9;
    // 仅用于检查更新：读取本仓库的 GitHub Release 信息，不上传任何数据
    private static final String UPDATE_API_URL = "https://api.github.com/repos/tianchuang-source/shuati-xiaozhan/releases?per_page=10";
    private static final String UPDATE_REPO_PATH = "/tianchuang-source/shuati-xiaozhan/";
    private static final Pattern VERSION_CODE_RE = Pattern.compile("versionCode\\s*[:：=]?\\s*(\\d+)", Pattern.CASE_INSENSITIVE);
    private boolean updateChecking = false;

    private WebView webView;
    private final Handler ui = new Handler(Looper.getMainLooper());

    private volatile String pendingDocxName = "";
    private volatile String pendingDocxText = "";
    private volatile String pendingDocxError = "";
    private volatile String pendingDocxType = "";
    private volatile String pendingPdfBase64 = "";
    private volatile String pendingImport = "";
    private volatile String pendingImportError = "";
    private volatile String pendingBgImage = "";
    private volatile String pendingImagesJson = "[]";
    private volatile String pendingImagesError = "";
    private String pendingBackupJson = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(0xFF4C7DF6);
        // 横屏/平板时内容延伸到刘海区域，由网页 safe-area 内边距避让
        if (Build.VERSION.SDK_INT >= 28) {
            try {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                getWindow().setAttributes(lp);
            } catch (Throwable ignored) {
            }
        }

        webView = new WebView(this);
        webView.setBackgroundColor(0xFFFFFFFF);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setDatabaseEnabled(true);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // 仅允许本地虚拟源 https://appassets.local/，拦截外部跳转
                return url == null || !url.startsWith(APP_BASE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (url != null && url.startsWith(APP_BASE)) {
                    callJs("window.__setAppVersion && window.__setAppVersion(" + JSONObject.quote(appVersionJson()) + ")");
                }
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request == null ? null : request.getUrl();
                if (uri != null && APP_HOST.equals(uri.getHost())) {
                    return serveAsset(uri);
                }
                return null;
            }
        });
        webView.addJavascriptInterface(new Bridge(), "Android");
        setContentView(webView);
        // 使用本地 HTTPS 虚拟源加载 assets：保证离线 OCR 的 Worker / WASM / fetch 同源可用
        webView.loadUrl(APP_BASE + "index.html");
    }

    // 把 https://appassets.local/xxx 映射到 APK assets/xxx（不访问网络）
    private WebResourceResponse serveAsset(Uri uri) {
        String path = uri.getPath();
        if (path == null) path = "/index.html";
        path = Uri.decode(path);
        while (path.startsWith("/")) path = path.substring(1);
        if (path.isEmpty()) path = "index.html";
        if (path.contains("..")) return assetNotFound();
        try {
            InputStream in = getAssets().open(path);
            String mime = guessMime(path);
            Map<String, String> headers = new HashMap<>();
            headers.put("Access-Control-Allow-Origin", "*");
            if (path.startsWith("vendor/")) {
                headers.put("Cache-Control", "public, max-age=604800");
            } else {
                headers.put("Cache-Control", "no-cache");
            }
            boolean text = mime.startsWith("text/") || "application/javascript".equals(mime) || "application/json".equals(mime);
            return new WebResourceResponse(mime, text ? "utf-8" : null, 200, "OK", headers, in);
        } catch (Exception e) {
            return assetNotFound();
        }
    }

    private WebResourceResponse assetNotFound() {
        try {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                    new ByteArrayInputStream("Not Found".getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            return null;
        }
    }

    private static String guessMime(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".gz")) return "application/octet-stream";
        return "application/octet-stream";
    }

    private void callJs(final String js) {
        ui.post(new Runnable() {
            @Override
            public void run() {
                if (webView != null) {
                    try {
                        webView.evaluateJavascript(js, null);
                    } catch (Exception ignored) {
                    }
                }
            }
        });
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(function(){try{if(window.__handleBack&&window.__handleBack())return 'handled';if(window.__flush)window.__flush();return 'exit';}catch(e){return 'exit';}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (value != null && value.contains("handled")) return;
                        finish();
                    }
                });
    }

    @Override
    protected void onPause() {
        // 退到后台/进程可能被系统回收前，先把防抖中的数据立即落盘
        if (webView != null) {
            try {
                webView.evaluateJavascript("window.__flush && window.__flush()", null);
            } catch (Exception ignored) {
            }
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            try {
                webView.removeJavascriptInterface("Android");
                webView.destroy();
            } catch (Exception ignored) {
            }
            webView = null;
        }
        super.onDestroy();
    }

    // ================= JS 桥 =================
    public class Bridge {
        @JavascriptInterface
        public String getStore(String key) {
            try {
                File f = storeFile(key);
                if (!f.exists()) return null;
                return new String(readAllBytes(new FileInputStream(f)), StandardCharsets.UTF_8);
            } catch (Exception e) {
                return null;
            }
        }

        @JavascriptInterface
        public boolean putStore(String key, String value) {
            try {
                File f = storeFile(key);
                File tmp = new File(getFilesDir(), f.getName() + ".tmp");
                byte[] data = value.getBytes(StandardCharsets.UTF_8);
                FileOutputStream fos = new FileOutputStream(tmp);
                try {
                    fos.write(data);
                    fos.flush();
                } finally {
                    try { fos.close(); } catch (Exception ignored) {}
                }
                if (!tmp.renameTo(f)) {
                    // 某些文件系统不允许 rename 覆盖已存在文件：删除旧文件后再试一次
                    if (f.exists()) f.delete();
                    if (!tmp.renameTo(f)) {
                        FileOutputStream fos2 = new FileOutputStream(f);
                        try {
                            fos2.write(data);
                            fos2.flush();
                        } finally {
                            try { fos2.close(); } catch (Exception ignored) {}
                        }
                        tmp.delete();
                    }
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void pickDocx() {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    openDocPicker();
                }
            });
        }

        @JavascriptInterface
        public String getLastFileName() {
            return pendingDocxName;
        }

        @JavascriptInterface
        public String getLastText() {
            return pendingDocxText;
        }

        @JavascriptInterface
        public String getLastError() {
            return pendingDocxError;
        }

        @JavascriptInterface
        public String getLastFileType() {
            return pendingDocxType;
        }

        @JavascriptInterface
        public String getLastPdfBase64() {
            return pendingPdfBase64;
        }

        @JavascriptInterface
        public void toast(final String msg) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void setStatusBar(final String colorHex, final boolean darkIcons) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    applyStatusBar(colorHex, darkIcons);
                }
            });
        }

        @JavascriptInterface
        public void saveBackup(final String json, final String suggestedName) {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    pendingBackupJson = json == null ? "" : json;
                    try {
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("application/json");
                        intent.putExtra(Intent.EXTRA_TITLE, suggestedName == null ? "刷题备份.json" : suggestedName);
                        startActivityForResult(intent, REQ_BACKUP_SAVE);
                    } catch (Exception e) {
                        callJs("window.__onBackupSaved && window.__onBackupSaved(false,'')");
                    }
                }
            });
        }

        @JavascriptInterface
        public void pickBackup() {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("*/*");
                        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
                        startActivityForResult(intent, REQ_BACKUP_OPEN);
                    } catch (Exception e) {
                        pendingImport = "";
                        pendingImportError = "无法打开文件选择器";
                        callJs("window.__onBackupReady && window.__onBackupReady()");
                    }
                }
            });
        }

        @JavascriptInterface
        public String getLastImport() {
            return pendingImport;
        }

        @JavascriptInterface
        public void pickBgImage() {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    openBgImagePicker();
                }
            });
        }

        @JavascriptInterface
        public String getBgImage() {
            return pendingBgImage;
        }

        @JavascriptInterface
        public void pickImages() {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    openImagePicker();
                }
            });
        }

        @JavascriptInterface
        public String getPickedImages() {
            return pendingImagesJson;
        }

        @JavascriptInterface
        public String getPickedImagesError() {
            return pendingImagesError;
        }

        // 检查 GitHub Release 是否有比当前安装包更新的版本（后台线程，结果通过 __onUpdateResult 回传）
        @JavascriptInterface
        public void checkUpdate() {
            synchronized (MainActivity.this) {
                if (updateChecking) return;
                updateChecking = true;
            }
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String payload;
                    try {
                        payload = fetchUpdateInfo();
                    } catch (Exception e) {
                        JSONObject err = new JSONObject();
                        try {
                            err.put("ok", false);
                            err.put("currentCode", getCurrentVersionCode());
                            err.put("currentName", getCurrentVersionName());
                            err.put("error", "network");
                        } catch (Exception ignored) {}
                        payload = err.toString();
                    } finally {
                        synchronized (MainActivity.this) { updateChecking = false; }
                    }
                    callJs("window.__onUpdateResult && window.__onUpdateResult(" + JSONObject.quote(payload) + ")");
                }
            }).start();
        }

        // 在系统浏览器中打开更新页面/APK 下载链接（仅允许本仓库 GitHub 地址）
        @JavascriptInterface
        public void openExternal(final String url) {
            boolean ok = false;
            try {
                Uri u = Uri.parse(url == null ? "" : url);
                if ("https".equals(u.getScheme()) && "github.com".equals(u.getHost())
                        && u.getPath() != null && u.getPath().startsWith(UPDATE_REPO_PATH)) {
                    final Uri target = u;
                    ui.post(new Runnable() {
                        @Override
                        public void run() {
                            boolean opened = false;
                            try {
                                Intent intent = new Intent(Intent.ACTION_VIEW, target);
                                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                startActivity(intent);
                                opened = true;
                            } catch (Exception ignored) {
                            }
                            callJs("window.__onExternalOpened && window.__onExternalOpened(" + opened + ")");
                        }
                    });
                    return;
                }
            } catch (Exception ignored) {
            }
            callJs("window.__onExternalOpened && window.__onExternalOpened(false)");
        }
    }

    private int getCurrentVersionCode() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= 28) return (int) pi.getLongVersionCode();
            return pi.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    private String getCurrentVersionName() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            return pi.versionName == null ? "" : pi.versionName;
        } catch (Exception e) {
            return "";
        }
    }

    private String appVersionJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("code", getCurrentVersionCode());
            o.put("name", getCurrentVersionName());
        } catch (Exception ignored) {}
        return o.toString();
    }

    private static int parseVersionCode(String body) {
        if (body == null) return 0;
        Matcher m = VERSION_CODE_RE.matcher(body);
        if (m.find()) {
            try { return Integer.parseInt(m.group(1)); } catch (Exception ignored) {}
        }
        return 0;
    }

    // 请求 GitHub Releases API，选出 versionCode 最大的正式版本并返回 JSON 字符串
    private String fetchUpdateInfo() throws Exception {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(UPDATE_API_URL);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(7000);
            conn.setReadTimeout(9000);
            conn.setRequestMethod("GET");
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", "shuati-xiaozhan-update-check");
            conn.setRequestProperty("Accept", "application/vnd.github+json");
            conn.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
            int status = conn.getResponseCode();
            if (status != 200) throw new IOException("HTTP " + status);
            InputStream in = conn.getInputStream();
            String text;
            try {
                text = new String(readAllBytes(in), StandardCharsets.UTF_8);
            } finally {
                try { in.close(); } catch (Exception ignored) {}
            }
            JSONArray arr = new JSONArray(text);
            JSONObject best = null;
            int bestCode = -1;
            for (int i = 0; i < arr.length(); i++) {
                JSONObject rel = arr.optJSONObject(i);
                if (rel == null || rel.optBoolean("draft") || rel.optBoolean("prerelease")) continue;
                int vc = parseVersionCode(rel.optString("body", ""));
                if (best == null || vc > bestCode) {
                    best = rel;
                    bestCode = vc;
                }
            }
            if (best == null) throw new IOException("no release");

            JSONObject out = new JSONObject();
            out.put("ok", true);
            out.put("currentCode", getCurrentVersionCode());
            out.put("currentName", getCurrentVersionName());
            out.put("versionCode", bestCode);
            out.put("tag", best.optString("tag_name", ""));
            String tag = best.optString("tag_name", "");
            out.put("versionName", tag.startsWith("v") || tag.startsWith("V") ? tag.substring(1) : tag);
            out.put("notes", best.optString("body", ""));
            out.put("pageUrl", best.optString("html_url", ""));
            String apkUrl = "";
            long apkSize = 0;
            JSONArray assets = best.optJSONArray("assets");
            if (assets != null) {
                for (int i = 0; i < assets.length(); i++) {
                    JSONObject a = assets.optJSONObject(i);
                    if (a == null) continue;
                    String name = a.optString("name", "");
                    if (name.toLowerCase(Locale.ROOT).endsWith(".apk")) {
                        apkUrl = a.optString("browser_download_url", "");
                        apkSize = a.optLong("size", 0);
                        break;
                    }
                }
            }
            out.put("apkUrl", apkUrl);
            out.put("apkSize", apkSize);
            return out.toString();
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private File storeFile(String key) {
        String safe = key == null ? "data" : key.replaceAll("[^a-zA-Z0-9_\\-]", "_");
        return new File(getFilesDir(), "store_" + safe + ".json");
    }

    private void applyStatusBar(String colorHex, boolean darkIcons) {
        try {
            int color = Color.parseColor(colorHex);
            Window w = getWindow();
            w.setStatusBarColor(color);
            View decor = w.getDecorView();
            int flags = decor.getSystemUiVisibility();
            if (darkIcons) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            decor.setSystemUiVisibility(flags);
        } catch (Exception ignored) {
        }
    }

    // ================= 文件选择 =================
    private void openDocPicker() {
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "application/pdf",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/msword",
                    "text/plain",
                    "text/markdown",
                    "application/octet-stream"
            });
            startActivityForResult(intent, REQ_DOCX);
        } catch (Exception e) {
            pendingDocxName = "";
            pendingDocxText = "";
            pendingDocxError = "无法打开文件选择器";
            callJs("window.__onDocxReady && window.__onDocxReady()");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_DOCX) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                return; // 用户取消
            }
            final Uri uri = data.getData();
            new Thread(new Runnable() {
                @Override
                public void run() {
                    handleDocxUri(uri);
                }
            }).start();
            return;
        }
        if (requestCode == REQ_BACKUP_SAVE) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                pendingBackupJson = "";
                callJs("window.__onBackupSaved && window.__onBackupSaved(false,'')");
                return;
            }
            final Uri uri = data.getData();
            final String json = pendingBackupJson;
            pendingBackupJson = "";
            new Thread(new Runnable() {
                @Override
                public void run() {
                    boolean ok = false;
                    String name = queryDisplayName(uri);
                    try {
                        OutputStream os = getContentResolver().openOutputStream(uri, "wt");
                        if (os != null) {
                            os.write(json.getBytes(StandardCharsets.UTF_8));
                            os.flush();
                            os.close();
                            ok = true;
                        }
                    } catch (Exception ignored) {
                    }
                    final boolean fok = ok;
                    ui.post(new Runnable() {
                        @Override
                        public void run() {
                            callJs("window.__onBackupSaved && window.__onBackupSaved(" + fok + "," + JSONObject.quote(name) + ")");
                        }
                    });
                }
            }).start();
            return;
        }
        if (requestCode == REQ_BG_IMAGE) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                callJs("window.__onBgPicked && window.__onBgPicked(false)");
                return;
            }
            final Uri uri = data.getData();
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String url = uriToBgDataUrl(uri);
                    if (url == null) {
                        pendingBgImage = "";
                        callJs("window.__onBgPicked && window.__onBgPicked(false)");
                    } else {
                        pendingBgImage = url;
                        callJs("window.__onBgPicked && window.__onBgPicked(true)");
                    }
                }
            }).start();
            return;
        }
        if (requestCode == REQ_IMAGES) {
            List<Uri> pickedUris = new ArrayList<>();
            if (resultCode == RESULT_OK && data != null) {
                ClipData clip = data.getClipData();
                if (clip != null) {
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        Uri u = clip.getItemAt(i).getUri();
                        if (u != null) pickedUris.add(u);
                    }
                } else if (data.getData() != null) {
                    pickedUris.add(data.getData());
                }
            }
            if (pickedUris.isEmpty()) {
                pendingImagesJson = "[]";
                pendingImagesError = "";
                callJs("window.__onImagesPicked && window.__onImagesPicked()");
                return;
            }
            final List<Uri> useUris = new ArrayList<>(pickedUris.subList(0, Math.min(MAX_PICK_IMAGES, pickedUris.size())));
            new Thread(new Runnable() {
                @Override
                public void run() {
                    JSONArray arr = new JSONArray();
                    int failed = 0;
                    for (int i = 0; i < useUris.size(); i++) {
                        Uri u = useUris.get(i);
                        String url = uriToImageDataUrl(u, 1600, 85, 2500 * 1024);
                        if (url == null) {
                            failed++;
                            continue;
                        }
                        try {
                            JSONObject o = new JSONObject();
                            o.put("name", queryDisplayName(u));
                            o.put("data", url);
                            arr.put(o);
                        } catch (Exception ignored) {
                        }
                    }
                    pendingImagesJson = arr.toString();
                    pendingImagesError = arr.length() == 0 ? "图片读取失败，请换一张图片重试" : "";
                    callJs("window.__onImagesPicked && window.__onImagesPicked()");
                }
            }).start();
            return;
        }
        if (requestCode == REQ_BACKUP_OPEN) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                return;
            }
            final Uri uri = data.getData();
            new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        InputStream in = getContentResolver().openInputStream(uri);
                        if (in == null) throw new IOException("无法读取文件");
                        String s = new String(readAllBytes(in), StandardCharsets.UTF_8);
                        in.close();
                        pendingImport = s;
                        pendingImportError = "";
                    } catch (Exception e) {
                        pendingImport = "";
                        pendingImportError = "备份文件读取失败";
                    }
                    callJs("window.__onBackupReady && window.__onBackupReady()");
                }
            }).start();
        }
    }

    // ================= 背景图片 / 图片导入选择 =================
    private void openBgImagePicker() {
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("image/*");
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(Intent.createChooser(intent, "选择背景图片"), REQ_BG_IMAGE);
        } catch (Exception e) {
            pendingBgImage = "";
            callJs("window.__onBgPicked && window.__onBgPicked(false)");
        }
    }

    // 图片识别导入：一次最多选 9 张，支持相册多选
    private void openImagePicker() {
        pendingImagesJson = "[]";
        pendingImagesError = "";
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("image/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "image/png", "image/jpeg", "image/webp", "image/bmp", "image/gif"
            });
            startActivityForResult(Intent.createChooser(intent, "选择图片（最多 " + MAX_PICK_IMAGES + " 张）"), REQ_IMAGES);
        } catch (Exception e) {
            pendingImagesJson = "[]";
            pendingImagesError = "无法打开图片选择器";
            callJs("window.__onImagesPicked && window.__onImagesPicked()");
        }
    }

    // 读取相册图片并压缩为最长边 1400 的 JPEG，返回 data URL（自动处理 EXIF 旋转）
    private String uriToBgDataUrl(Uri uri) {
        return uriToImageDataUrl(uri, 1400, 82, 2 * 1024 * 1024);
    }

    // 读取相册图片，按最长边缩放并压缩成 JPEG data URL（兼容 Android 5.0+，自动处理 EXIF 旋转）
    private String uriToImageDataUrl(Uri uri, int maxSide, int quality, int maxBytes) {
        Bitmap bmp = null;
        if (Build.VERSION.SDK_INT >= 28) {
            try {
                ImageDecoder.Source src = ImageDecoder.createSource(getContentResolver(), uri);
                bmp = ImageDecoder.decodeBitmap(src, new ImageDecoder.OnHeaderDecodedListener() {
                    @Override
                    public void onHeaderDecoded(ImageDecoder decoder, ImageDecoder.ImageInfo info, ImageDecoder.Source source) {
                        int w = info.getSize().getWidth();
                        int h = info.getSize().getHeight();
                        if (w <= 0 || h <= 0) return;
                        float sc = Math.min(1f, (float) maxSide / Math.max(w, h));
                        decoder.setTargetSize(Math.max(1, Math.round(w * sc)), Math.max(1, Math.round(h * sc)));
                        decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                    }
                });
            } catch (Throwable ignored) {
                bmp = null;
            }
        }
        if (bmp == null) {
            try {
                BitmapFactory.Options bounds = new BitmapFactory.Options();
                bounds.inJustDecodeBounds = true;
                InputStream in0 = getContentResolver().openInputStream(uri);
                if (in0 == null) return null;
                BitmapFactory.decodeStream(in0, null, bounds);
                try { in0.close(); } catch (Exception ignored) {}
                if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
                int sample = 1;
                while (Math.max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2;
                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inSampleSize = sample;
                InputStream in1 = getContentResolver().openInputStream(uri);
                if (in1 == null) return null;
                bmp = BitmapFactory.decodeStream(in1, null, opts);
                try { in1.close(); } catch (Exception ignored) {}
                if (bmp == null) return null;
                int w = bmp.getWidth(), h = bmp.getHeight();
                float sc = Math.min(1f, (float) maxSide / Math.max(w, h));
                if (sc < 1f) {
                    Bitmap scaled = Bitmap.createScaledBitmap(bmp, Math.max(1, Math.round(w * sc)), Math.max(1, Math.round(h * sc)), true);
                    if (scaled != bmp) {
                        bmp.recycle();
                        bmp = scaled;
                    }
                }
                if (Build.VERSION.SDK_INT >= 24) bmp = applyExifOrientation(uri, bmp);
            } catch (Throwable ignored) {
                return null;
            }
        }
        if (bmp == null) return null;
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, quality, bos);
            byte[] bytes = bos.toByteArray();
            if (bytes.length > maxBytes && quality > 70) {
                bos.reset();
                bmp.compress(Bitmap.CompressFormat.JPEG, 72, bos);
                bytes = bos.toByteArray();
            }
            bmp.recycle();
            if (bytes.length == 0 || bytes.length > maxBytes) return null;
            return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (Throwable ignored) {
            try { if (bmp != null && !bmp.isRecycled()) bmp.recycle(); } catch (Exception ignored2) {}
            return null;
        }
    }

    // Android 7.0~8.1 的 BitmapFactory 不会自动应用 EXIF 旋转，这里手动纠正
    private Bitmap applyExifOrientation(Uri uri, Bitmap bmp) {
        if (bmp == null || Build.VERSION.SDK_INT < 24) return bmp;
        InputStream in = null;
        try {
            in = getContentResolver().openInputStream(uri);
            if (in == null) return bmp;
            ExifInterface exif = new ExifInterface(in);
            int ori = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            Matrix m = new Matrix();
            if (ori == ExifInterface.ORIENTATION_ROTATE_90) m.postRotate(90);
            else if (ori == ExifInterface.ORIENTATION_ROTATE_180) m.postRotate(180);
            else if (ori == ExifInterface.ORIENTATION_ROTATE_270) m.postRotate(270);
            else if (ori == ExifInterface.ORIENTATION_FLIP_HORIZONTAL) m.postScale(-1, 1);
            else if (ori == ExifInterface.ORIENTATION_FLIP_VERTICAL) m.postScale(1, -1);
            else if (ori == ExifInterface.ORIENTATION_TRANSPOSE) { m.postRotate(90); m.postScale(-1, 1); }
            else if (ori == ExifInterface.ORIENTATION_TRANSVERSE) { m.postRotate(270); m.postScale(-1, 1); }
            if (m.isIdentity()) return bmp;
            Bitmap rotated = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
            if (rotated != bmp) {
                bmp.recycle();
                return rotated;
            }
            return bmp;
        } catch (Throwable ignored) {
            return bmp;
        } finally {
            if (in != null) {
                try { in.close(); } catch (Exception ignored) {}
            }
        }
    }

    // ================= docx 解析 =================
    private static final int MAX_PDF_BYTES = 30 * 1024 * 1024;

    private void handleDocxUri(Uri uri) {
        String name = queryDisplayName(uri);
        String lower = name.toLowerCase(Locale.ROOT);
        pendingDocxName = "";
        pendingDocxText = "";
        pendingDocxError = "";
        pendingDocxType = "";
        pendingPdfBase64 = "";
        try {
            if (lower.endsWith(".doc")) {
                pendingDocxError = "不支持旧版 .doc，请在 Word/WPS 中另存为 .docx 后再导入";
                callJs("window.__onDocxReady && window.__onDocxReady()");
                return;
            }
            InputStream in = getContentResolver().openInputStream(uri);
            if (in == null) throw new IOException("无法打开文件");
            if (lower.endsWith(".pdf")) {
                byte[] bytes = readAllBytes(in);
                if (bytes.length > MAX_PDF_BYTES) {
                    pendingDocxError = "PDF 文件过大（超过 30 MB），请压缩或拆分后再导入";
                } else {
                    pendingDocxName = name;
                    pendingDocxType = "pdf";
                    pendingPdfBase64 = Base64.encodeToString(bytes, Base64.NO_WRAP);
                }
                callJs("window.__onDocxReady && window.__onDocxReady()");
                return;
            }
            String text;
            if (lower.endsWith(".txt") || lower.endsWith(".md")) {
                text = new String(readAllBytes(in), StandardCharsets.UTF_8);
            } else {
                text = extractDocxText(in);
            }
            try {
                in.close();
            } catch (Exception ignored) {
            }
            if (text == null || text.trim().isEmpty()) {
                pendingDocxError = "文档内容为空，或未读取到文字（图片/扫描版文档暂不支持）";
            } else {
                pendingDocxName = name;
                pendingDocxText = text;
                pendingDocxError = "";
                pendingDocxType = "text";
            }
        } catch (Exception e) {
            String msg = e.getMessage();
            pendingDocxError = "导入失败：" + (msg == null ? "无法解析该文件，请确认是有效的 .docx / .pdf 文档" : msg);
        }
        callJs("window.__onDocxReady && window.__onDocxReady()");
    }

    private static String extractDocxText(InputStream in) throws Exception {
        ZipInputStream zis = new ZipInputStream(new BufferedInputStream(in));
        try {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if ("word/document.xml".equals(entry.getName())) {
                    return parseDocumentXml(zis);
                }
            }
        } finally {
            try {
                zis.close();
            } catch (Exception ignored) {
            }
        }
        throw new IOException("不是有效的 .docx 文件（未找到正文）");
    }

    private static String parseDocumentXml(InputStream xml) throws Exception {
        XmlPullParser p = Xml.newPullParser();
        p.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false);
        p.setInput(xml, "UTF-8");
        StringBuilder sb = new StringBuilder(65536);
        boolean inText = false;
        boolean inDeleted = false;
        int ev = p.getEventType();
        while (ev != XmlPullParser.END_DOCUMENT) {
            if (ev == XmlPullParser.START_TAG) {
                String n = p.getName();
                if ("w:t".equals(n) || "m:t".equals(n)) {
                    inText = true;
                } else if ("w:del".equals(n)) {
                    inDeleted = true;
                } else if ("w:tab".equals(n)) {
                    sb.append('\t');
                } else if ("w:br".equals(n) || "w:cr".equals(n)) {
                    sb.append('\n');
                } else if ("w:sym".equals(n)) {
                    String ch = p.getAttributeValue(null, "w:char");
                    if (ch != null) {
                        String mapped = mapSymbol(ch);
                        if (mapped != null) sb.append(mapped);
                    }
                }
            } else if (ev == XmlPullParser.TEXT) {
                if (inText && !inDeleted) {
                    sb.append(p.getText());
                }
            } else if (ev == XmlPullParser.END_TAG) {
                String n = p.getName();
                if ("w:t".equals(n) || "m:t".equals(n)) {
                    inText = false;
                } else if ("w:del".equals(n)) {
                    inDeleted = false;
                } else if ("w:p".equals(n) || "w:tc".equals(n) || "w:tr".equals(n)) {
                    sb.append('\n');
                }
            }
            ev = p.next();
        }
        return sb.toString();
    }

    private static String mapSymbol(String ch) {
        String c = ch.toUpperCase(Locale.ROOT);
        if (c.startsWith("F0")) c = c.substring(2);
        else if (c.length() == 4 && c.startsWith("00")) c = c.substring(2);
        switch (c) {
            case "B4": return "×";
            case "B6": return "÷";
            case "B1": return "±";
            case "D6": return "√";
            case "B3": return "≥";
            case "A3": return "≤";
            case "B9": return "≠";
            case "B0": return "°";
            case "2D": return "−";
            case "2B": return "+";
            case "3D": return "=";
            case "AE": return "→";
            case "A5": return "∞";
            case "E5": return "∑";
            case "B7": return "·";
            default: return null;
        }
    }

    private String queryDisplayName(Uri uri) {
        String name = null;
        Cursor c = null;
        try {
            c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) name = c.getString(i);
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) {
                try {
                    c.close();
                } catch (Exception ignored) {
                }
            }
        }
        if (name == null || name.trim().isEmpty()) {
            String p = uri.getLastPathSegment();
            name = (p == null || p.trim().isEmpty()) ? "题库.docx" : p;
        }
        return name;
    }

    private static byte[] readAllBytes(InputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream(65536);
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) {
            bos.write(buf, 0, n);
        }
        in.close();
        return bos.toByteArray();
    }
}