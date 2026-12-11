package com.dalilalkhair.app;

import android.app.Application;

/** يثبّت مسجّل الأخطاء قبل إنشاء أي شاشة، حتى نلتقط أي انهيار مبكر. */
public class CrashApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        try { CrashLog.install(this); } catch (Throwable ignored) {}
        try { CrashLog.beacon(this, "app-start"); } catch (Throwable ignored) {}
        try {
            final String pending = CrashLog.read(this);
            if (pending != null) CrashLog.send(pending);
        } catch (Throwable ignored) {}
    }
}
