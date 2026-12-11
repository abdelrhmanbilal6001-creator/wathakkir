package com.dalilalkhair.app;

import android.content.Context;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** يسجّل أي انهيار في ملف داخل التطبيق، ويحاول إرساله للمشرف، حتى نعرف سبب الإغلاق. */
public class CrashLog {
    static final String FILE = "last_crash.txt";
    static final String TOPIC = "https://ntfy.sh/dalilalkhair-inbox-k7m2q";

    static void install(final Context ctx) {
        try {
            final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
            Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
                public void uncaughtException(Thread t, Throwable e) {
                    try { write(ctx, t, e, true); } catch (Throwable ignored) {}
                    try { if (prev != null) prev.uncaughtException(t, e); } catch (Throwable ignored) {}
                }
            });
        } catch (Throwable ignored) {}
    }

    static synchronized void write(Context ctx, Thread t, Throwable e) { write(ctx, t, e, false); }

    static synchronized void write(Context ctx, Thread t, Throwable e, boolean sync) {
        try {
            StringWriter sw = new StringWriter();
            PrintWriter pw = new PrintWriter(sw);
            pw.println("TIME " + new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(new Date()));
            pw.println("APP  " + versionName(ctx));
            pw.println("DEVICE " + android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL
                    + " / Android " + android.os.Build.VERSION.RELEASE + " (API " + android.os.Build.VERSION.SDK_INT + ")");
            pw.println("THREAD " + (t == null ? "-" : t.getName()));
            if (e != null) e.printStackTrace(pw);
            pw.flush();
            String txt = sw.toString();
            FileOutputStream fo = ctx.openFileOutput(FILE, Context.MODE_PRIVATE);
            fo.write(txt.getBytes("UTF-8"));
            fo.close();
            if (sync) sendNow(txt); else send(txt);
        } catch (Throwable ignored) {}
    }

    /** خطأ غير قاتل: يُرسل للمشرف فقط ولا يُخزَّن كشاشة انهيار. */
    static void log(Context ctx, String where, Throwable e) {
        try { note(ctx, "[" + where + "] " + e); } catch (Throwable ignored) {}
    }

    static synchronized void note(Context ctx, String msg) {
        try {
            String txt = "TIME " + new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(new Date())
                    + "\nAPP  " + versionName(ctx)
                    + "\nDEVICE " + android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL + " / API " + android.os.Build.VERSION.SDK_INT
                    + "\nNON-FATAL " + msg;
            send(txt);
        } catch (Throwable ignored) {}
    }

    static String read(Context ctx) {
        try {
            File f = new File(ctx.getFilesDir(), FILE);
            if (!f.exists() || f.length() == 0) return null;
            FileInputStream in = ctx.openFileInput(FILE);
            byte[] b = new byte[(int) Math.min(f.length(), 200000)];
            int n = in.read(b);
            in.close();
            return new String(b, 0, Math.max(n, 0), "UTF-8");
        } catch (Throwable t) { return null; }
    }

    static void clear(Context ctx) {
        try { new File(ctx.getFilesDir(), FILE).delete(); } catch (Throwable ignored) {}
    }

    static String versionName(Context ctx) {
        try { return ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionName + " (" + ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionCode + ")"; }
        catch (Throwable t) { return "?"; }
    }

    static void sendNow(String txt) {
        try {
            String body = txt.length() > 3000 ? txt.substring(0, 3000) : txt;
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(TOPIC).openConnection();
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setConnectTimeout(4000);
            c.setReadTimeout(4000);
            c.setRequestProperty("Title", "DalilCrash");
            c.setRequestProperty("Tags", "warning");
            c.getOutputStream().write(body.getBytes("UTF-8"));
            c.getOutputStream().close();
            c.getResponseCode();
            c.disconnect();
        } catch (Throwable ignored) {}
    }

    /** نبضة عند كل تشغيل: تعرفنا هل التطبيق وصل لكودنا أصلًا. */
    static void beacon(final Context ctx, final String tag) {
        new Thread(new Runnable() {
            public void run() {
                try { sendNow("BEACON " + tag + " | " + versionName(ctx) + " | " + android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL + " / Android " + android.os.Build.VERSION.RELEASE + " API " + android.os.Build.VERSION.SDK_INT + " | " + new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date())); } catch (Throwable ignored) {}
            }
        }).start();
    }

    static void send(final String txt) {
        new Thread(new Runnable() {
            public void run() {
                try {
                    String body = txt.length() > 3000 ? txt.substring(0, 3000) : txt;
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(TOPIC).openConnection();
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(8000);
                    c.setRequestProperty("Title", "DalilCrash");
                    c.setRequestProperty("Tags", "warning");
                    c.getOutputStream().write(body.getBytes("UTF-8"));
                    c.getOutputStream().close();
                    c.getResponseCode();
                    c.disconnect();
                } catch (Throwable ignored) {}
            }
        }).start();
    }
}
