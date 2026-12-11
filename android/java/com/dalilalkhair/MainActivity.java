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
        createChannels();
        web = new WebView(this);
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
                return serve(req.getUrl());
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
        web.loadUrl("https://" + HOST + "/index.html");
        Scheduler.scheduleAll(this);
        if (Build.VERSION.SDK_INT >= 33) {
            try { requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7); } catch (Throwable ignored) {}
        }
    }

    private void createChannels() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationChannel a = new NotificationChannel("adhan", getString(R.string.adhan_channel), NotificationManager.IMPORTANCE_HIGH);
            a.setDescription(getString(R.string.adhan_channel_desc));
            a.setSound(null, null);
            a.enableVibration(true);
            a.setBypassDnd(true);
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
