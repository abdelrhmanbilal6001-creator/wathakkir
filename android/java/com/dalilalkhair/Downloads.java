package com.dalilalkhair.app;

import android.content.Context;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

/** تنزيل ملفات الصوت والكتب إلى ذاكرة التطبيق مع تتبّع الحالة. */
public class Downloads {
    private static final Map<String, String> STATE = new HashMap<>(); // name -> "run:got:total" | "done" | "err"

    static File dir(Context c) {
        File d = new File(c.getFilesDir(), "dl");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private static Context CTX;

    static synchronized String state(String name) {
        String s = STATE.get(name);
        if (s == null) {
            if (CTX != null && exists(CTX, name)) return "{\"state\":\"done\",\"got\":1,\"total\":1}";
            return "{\"state\":\"idle\"}";
        }
        return toJson(name, s);
    }

    private static String toJson(String name, String s) {
        if ("done".equals(s)) return "{\"state\":\"done\",\"got\":1,\"total\":1}";
        if ("err".equals(s)) return "{\"state\":\"err\",\"got\":0,\"total\":0}";
        String[] p = s.split(":");
        long got = p.length > 1 ? Long.parseLong(p[1]) : 0;
        long total = p.length > 2 ? Long.parseLong(p[2]) : 0;
        return "{\"state\":\"run\",\"got\":" + got + ",\"total\":" + total + "}";
    }

    static synchronized void start(final Context c, final String url, final String name) {
        CTX = c.getApplicationContext();
        String cur = STATE.get(name);
        if (cur != null && (cur.equals("done") || cur.startsWith("run"))) return;
        STATE.put(name, "run:0:0");
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                File out = new File(dir(c), name);
                File tmp = new File(dir(c), name + ".part");
                URL u = new URL(url);
                conn = (HttpURLConnection) u.openConnection();
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(30000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "DalilAlKhair/2.0");
                conn.connect();
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) { STATE.put(name, "err"); return; }
                long total = conn.getContentLength();
                InputStream in = conn.getInputStream();
                FileOutputStream fos = new FileOutputStream(tmp);
                byte[] buf = new byte[32768];
                long got = 0;
                int n;
                int tick = 0;
                while ((n = in.read(buf)) > 0) {
                    fos.write(buf, 0, n);
                    got += n;
                    if ((++tick % 20) == 0) STATE.put(name, "run:" + got + ":" + total);
                }
                fos.flush();
                fos.close();
                in.close();
                if (out.exists()) out.delete();
                tmp.renameTo(out);
                STATE.put(name, "done");
            } catch (Throwable t) {
                STATE.put(name, "err");
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    static String list(Context c) {
        StringBuilder sb = new StringBuilder("[");
        File[] fs = dir(c).listFiles();
        boolean first = true;
        if (fs != null) for (File f : fs) {
            if (f.getName().endsWith(".part")) continue;
            if (!first) sb.append(",");
            first = false;
            sb.append("\"").append(f.getName()).append("\"");
        }
        return sb.append("]").toString();
    }

    static void delete(Context c, String name) {
        File f = new File(dir(c), name);
        if (f.exists()) f.delete();
        STATE.remove(name);
    }

    static boolean exists(Context c, String name) { return new File(dir(c), name).exists(); }
}
