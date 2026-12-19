/*
 * 刷题小栈 (Quiz Study App)
 * Copyright (c) 2026 天窗tianchuang. All rights reserved.
 * Licensed under PolyForm Noncommercial 1.0.0 - personal non-commercial use only.
 * 源码公开，仅供个人学习，禁止商用；详见根目录 LICENSE 与 NOTICE。
 */
package com.quiz.finalprep;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.ImageDecoder;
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
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class MainActivity extends Activity {

    private static final int REQ_DOCX = 1001;
    private static final int REQ_BACKUP_SAVE = 1002;
    private static final int REQ_BACKUP_OPEN = 1003;
    private static final int REQ_BG_IMAGE = 1004;

    private WebView webView;
    private final Handler ui = new Handler(Looper.getMainLooper());

    private volatile String pendingDocxName = "";
    private volatile String pendingDocxText = "";
    private volatile String pendingDocxError = "";
    private volatile String pendingImport = "";
    private volatile String pendingImportError = "";
    private volatile String pendingBgImage = "";
    private String pendingBackupJson = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(0xFF4C7DF6);

        webView = new WebView(this);
        webView.setBackgroundColor(0xFFFFFFFF);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setDatabaseEnabled(true);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true; // 仅加载本地 assets，拦截外部跳转
            }
        });
        webView.addJavascriptInterface(new Bridge(), "Android");
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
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
        public void putStore(String key, String value) {
            try {
                File f = storeFile(key);
                File tmp = new File(getFilesDir(), f.getName() + ".tmp");
                FileOutputStream fos = new FileOutputStream(tmp);
                fos.write(value.getBytes(StandardCharsets.UTF_8));
                fos.flush();
                fos.close();
                if (f.exists() && !f.delete()) {
                    // 忽略删除失败，直接覆盖
                }
                if (!tmp.renameTo(f)) {
                    FileOutputStream fos2 = new FileOutputStream(f);
                    fos2.write(value.getBytes(StandardCharsets.UTF_8));
                    fos2.close();
                    tmp.delete();
                }
            } catch (Exception ignored) {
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
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/msword",
                    "text/plain",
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

    // ================= 背景图片选择 =================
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

    // 读取相册图片并压缩为最长边 1400 的 JPEG，返回 data URL（自动处理 EXIF 旋转）
    private String uriToBgDataUrl(Uri uri) {
        final int maxSide = 1400;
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
            } catch (Throwable ignored) {
                return null;
            }
        }
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 82, bos);
            bmp.recycle();
            byte[] bytes = bos.toByteArray();
            if (bytes.length == 0 || bytes.length > 2 * 1024 * 1024) return null;
            return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (Throwable ignored) {
            return null;
        }
    }

    // ================= docx 解析 =================
    private void handleDocxUri(Uri uri) {
        String name = queryDisplayName(uri);
        String lower = name.toLowerCase(Locale.ROOT);
        try {
            if (lower.endsWith(".doc")) {
                pendingDocxName = "";
                pendingDocxText = "";
                pendingDocxError = "不支持旧版 .doc，请在 Word/WPS 中另存为 .docx 后再导入";
                callJs("window.__onDocxReady && window.__onDocxReady()");
                return;
            }
            InputStream in = getContentResolver().openInputStream(uri);
            if (in == null) throw new IOException("无法打开文件");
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
                pendingDocxName = "";
                pendingDocxText = "";
                pendingDocxError = "文档内容为空，或未读取到文字（图片/扫描版文档暂不支持）";
            } else {
                pendingDocxName = name;
                pendingDocxText = text;
                pendingDocxError = "";
            }
        } catch (Exception e) {
            pendingDocxName = "";
            pendingDocxText = "";
            String msg = e.getMessage();
            pendingDocxError = "导入失败：" + (msg == null ? "无法解析该文件，请确认是有效的 .docx 文档" : msg);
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