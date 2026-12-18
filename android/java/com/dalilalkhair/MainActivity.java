package com.dalilalkhair.app;

import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.KeyEvent;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    static final String HOST = "dalilalkhair.local";
    private WebView web;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try { CrashLog.install(this); } catch (Throwable ignored) {}
        String lastCrash = CrashLog.read(this);
        try { createChannels(); } catch (Throwable t) { CrashLog.log(this, "channels", t); }
        if (lastCrash != null) { showCrash(lastCrash); return; }
        try { web = new WebView(this); } catch (Throwable t) { CrashLog.log(this, "webview", t); showFatal("تعذّر فتح محرّك العرض على هذا الجهاز", t); return; }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                try { return serve(req.getUrl()); } catch (Throwable t) { CrashLog.log(MainActivity.this, "serve", t); return null; }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                try {
                    Uri u = req.getUrl();
                    if (u == null || HOST.equals(u.getHost())) return false;
                    String sc = u.getScheme();
                    if ("http".equals(sc) || "https".equals(sc) || "mailto".equals(sc) || "tel".equals(sc)) {
                        startActivity(new Intent(Intent.ACTION_VIEW, u));
                        return true;
                    }
                } catch (Throwable t) { CrashLog.log(MainActivity.this, "url", t); }
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                try {
                    Uri u = Uri.parse(url);
                    if (u == null || HOST.equals(u.getHost())) return false;
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                    return true;
                } catch (Throwable t) { return true; }
            }

            @Override
            public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                // محرّك العرض مات (غالبًا ضغط ذاكرة). لا نرمي استثناء ولا نعرض شاشة انهيار:
                // نتخلص من الويب فيو الميت ونعيد بناء التطبيق.
                try { CrashLog.note(MainActivity.this, "RENDERER_GONE didCrash=" + (d != null && d.didCrash())); } catch (Throwable ignored) {}
                try {
                    if (web != null) {
                        web.loadUrl("about:blank");
                        android.view.ViewGroup parent = (android.view.ViewGroup) web.getParent();
                        if (parent != null) parent.removeView(web);
                        web.destroy();
                    }
                } catch (Throwable ignored) {}
                web = null;
                // حماية من حلقة إعادة تشغيل: ٣ مرات في ١٠ دقايق = وقف بدل ما يفضل يلف
                if (rendererBumps() >= 3) {
                    try { showFatal("محرّك العرض تعب على الجهاز ده. اقفل التطبيق وافتحه تاني.", null); } catch (Throwable ignored) {}
                    return true;
                }
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(new Runnable() {
                    public void run() {
                        try { recreate(); } catch (Throwable t) { try { finish(); } catch (Throwable ignored) {} }
                    }
                }, 250);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                cb.invoke(origin, true, false);
            }
        });
        web.addJavascriptInterface(new Bridge(), "DalilNative");
        setContentView(web);
        try { web.loadUrl("https://" + HOST + "/index.html"); } catch (Throwable t) { CrashLog.log(this, "load", t); }
        try { Scheduler.scheduleAll(this); } catch (Throwable t) { CrashLog.log(this, "scheduler", t); }
        if (Build.VERSION.SDK_INT >= 33) {
            try { requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7); } catch (Throwable ignored) {}
        }
    }

    private void showCrash(final String txt) {
        try {
            android.widget.ScrollView sc = new android.widget.ScrollView(this);
            android.widget.LinearLayout ll = new android.widget.LinearLayout(this);
            ll.setOrientation(android.widget.LinearLayout.VERTICAL);
            ll.setPadding(28, 60, 28, 60);
            android.widget.TextView head = new android.widget.TextView(this);
            head.setText("أُغلق التطبيق في المرة السابقة. انسخ النص التالي وأرسله للمطوّر:");
            head.setTextSize(16);
            ll.addView(head);
            android.widget.TextView tv = new android.widget.TextView(this);
            tv.setText(txt);
            tv.setTextSize(11);
            tv.setTextIsSelectable(true);
            tv.setPadding(0, 24, 0, 24);
            ll.addView(tv);
            android.widget.Button copy = new android.widget.Button(this);
            copy.setText("نسخ الخطأ");
            copy.setOnClickListener(new android.view.View.OnClickListener() {
                public void onClick(android.view.View v) {
                    try {
                        android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                        cm.setPrimaryClip(android.content.ClipData.newPlainText("crash", txt));
                        Toast.makeText(MainActivity.this, "تم النسخ", Toast.LENGTH_SHORT).show();
                    } catch (Throwable ignored) {}
                }
            });
            ll.addView(copy);
            android.widget.Button go = new android.widget.Button(this);
            go.setText("حذف ومتابعة إلى التطبيق");
            go.setOnClickListener(new android.view.View.OnClickListener() {
                public void onClick(android.view.View v) {
                    try { CrashLog.clear(MainActivity.this); recreate(); } catch (Throwable ignored) {}
                }
            });
            ll.addView(go);
            sc.addView(ll);
            setContentView(sc);
        } catch (Throwable t) {
            try { Toast.makeText(this, "أُغلق التطبيق في المرة السابقة: " + txt, Toast.LENGTH_LONG).show(); } catch (Throwable ignored) {}
            finish();
        }
    }

    private void showFatal(String msg, Throwable e) {
        try {
            android.widget.LinearLayout ll = new android.widget.LinearLayout(this);
            ll.setOrientation(android.widget.LinearLayout.VERTICAL);
            ll.setPadding(40, 120, 40, 40);
            android.widget.TextView tv = new android.widget.TextView(this);
            tv.setText(msg + (e == null ? "" : "\n\n" + e.toString()));
            tv.setTextSize(15);
            ll.addView(tv);
            android.widget.Button b = new android.widget.Button(this);
            b.setText("إعادة المحاولة");
            b.setOnClickListener(new android.view.View.OnClickListener() {
                public void onClick(android.view.View v) { try { recreate(); } catch (Throwable ignored) {} }
            });
            ll.addView(b);
            setContentView(ll);
        } catch (Throwable ignored) {}
    }

    private void createChannels() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationChannel a = new NotificationChannel("adhan", getString(R.string.adhan_channel), NotificationManager.IMPORTANCE_HIGH);
            a.setDescription(getString(R.string.adhan_channel_desc));
            a.setSound(null, null);
            a.enableVibration(true);
            try { if (nm.isNotificationPolicyAccessGranted()) a.setBypassDnd(true); } catch (Throwable ignored) {}
            nm.createNotificationChannel(a);
            NotificationChannel n = new NotificationChannel("notif", getString(R.string.notif_channel), NotificationManager.IMPORTANCE_HIGH);
            nm.createNotificationChannel(n);
        }
    }

    private WebResourceResponse serve(Uri u) {
        if (u == null || !HOST.equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null) path = "/index.html";
        try {
            InputStream in;
            if (path.startsWith("/dl/")) {
                File f = new File(new File(getFilesDir(), "dl"), path.substring(4));
                if (!f.exists()) return null;
                in = new FileInputStream(f);
            } else {
                if (path.equals("/")) path = "/index.html";
                in = getAssets().open(path.substring(1));
            }
            Map<String, String> h = new HashMap<>();
            h.put("Access-Control-Allow-Origin", "*");
            return new WebResourceResponse(mime(path), "utf-8", 200, "OK", h, in);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) { web.goBack(); return true; }
        return super.onKeyDown(code, e);
    }

    private int rendererBumps() {
        try {
            android.content.SharedPreferences sp = getSharedPreferences("dalil", MODE_PRIVATE);
            long now = System.currentTimeMillis();
            long at = sp.getLong("rg_at", 0);
            int n = sp.getInt("rg_n", 0);
            if (now - at > 10 * 60 * 1000L) n = 0;
            n++;
            sp.edit().putLong("rg_at", now).putInt("rg_n", n).apply();
            return n;
        } catch (Throwable t) { return 0; }
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        try {
            if (web == null) return;
            if (level >= TRIM_MEMORY_RUNNING_CRITICAL) { web.clearCache(false); web.freeMemory(); }
            else if (level >= TRIM_MEMORY_RUNNING_LOW) { web.freeMemory(); }
        } catch (Throwable ignored) {}
    }

    @Override
    public void onLowMemory() {
        super.onLowMemory();
        try { if (web != null) { web.freeMemory(); web.clearCache(false); } } catch (Throwable ignored) {}
    }

    @Override
    protected void onDestroy() {
        try {
            if (web != null) {
                web.loadUrl("about:blank");
                web.clearHistory();
                web.removeAllViews();
                web.destroy();
                web = null;
            }
        } catch (Throwable ignored) {}
        super.onDestroy();
    }

    class Bridge {
        @JavascriptInterface
        public String platform() { return "android"; }

        @JavascriptInterface
        public String version() {
            try { return String.valueOf(getPackageManager().getPackageInfo(getPackageName(), 0).versionCode); }
            catch (Exception e) { return "0"; }
        }

        @JavascriptInterface
        public String getTimes(String cfg) {
            try {
                JSONObject o = new JSONObject(cfg);
                return Scheduler.timesJson(MainActivity.this, o.optDouble("lat", 30.5877), o.optDouble("lon", 31.502), o.optInt("method", 5));
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface
        public void setConfig(String cfg) {
            SharedPreferences sp = getSharedPreferences("dalil", MODE_PRIVATE);
            sp.edit().putString("cfg", cfg).apply();
            Scheduler.scheduleAll(MainActivity.this);
        }

        @JavascriptInterface
        public void testAdhan() {
            runOnUiThread(() -> {
                Intent i = new Intent(MainActivity.this, AdhanService.class);
                i.putExtra("prayer", "تجربة");
                i.putExtra("voice", Scheduler.voice(MainActivity.this));
                i.putExtra("test", true);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(i); else startService(i);
            });
        }

        @JavascriptInterface
        public void notifyNow(String title, String body) {
            runOnUiThread(() -> Scheduler.notify(MainActivity.this, title, body, false));
        }

        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                startActivity(Intent.createChooser(i, "مشاركة"));
            });
        }

        @JavascriptInterface
        public void openUrl(String url) {
            runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {} });
        }

        @JavascriptInterface
        public void shareImage(String b64) {
            runOnUiThread(() -> {
                try {
                    byte[] bytes = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                    File dir = ShareProvider.dir(MainActivity.this);
                    File f = new File(dir, "ayah-" + System.currentTimeMillis() + ".png");
                    java.io.FileOutputStream fo = new java.io.FileOutputStream(f);
                    fo.write(bytes);
                    fo.close();
                    Uri uri = Uri.parse("content://" + ShareProvider.AUTH + "/" + f.getName());
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("image/png");
                    i.putExtra(Intent.EXTRA_STREAM, uri);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(i, "مشاركة الآية"));
                } catch (Throwable t) {
                    Toast.makeText(MainActivity.this, "تعذّر تجهيز الصورة", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try { android.os.Vibrator v = (android.os.Vibrator) getSystemService(Context.VIBRATOR_SERVICE); v.vibrate(ms); } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public void dlStart(String url, String name) { Downloads.start(MainActivity.this, url, name); }

        @JavascriptInterface
        public String dlState(String name) { return Downloads.state(name); }

        @JavascriptInterface
        public String dlList() { return Downloads.list(MainActivity.this); }

        @JavascriptInterface
        public void dlDel(String name) { Downloads.delete(MainActivity.this, name); }

        @JavascriptInterface
        public String localUrl(String name) {
            File f = new File(new File(getFilesDir(), "dl"), name);
            return f.exists() ? "https://" + HOST + "/dl/" + name : null;
        }

        @JavascriptInterface
        public void requestPerms() {
            runOnUiThread(() -> {
                StringBuilder sb = new StringBuilder();
                try {
                    if (Build.VERSION.SDK_INT >= 31) {
                        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                        if (!am.canScheduleExactAlarms()) {
                            startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                        }
                    }
                    android.os.PowerManager pm = (android.os.PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName())) {
                        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()));
                        startActivity(i);
                    }
                } catch (Throwable t) {
                    Toast.makeText(MainActivity.this, "افتح إعدادات التطبيق للسماح بالتنبيهات", Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
