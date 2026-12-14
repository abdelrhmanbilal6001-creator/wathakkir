package com.dalilalkhair.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/** يشغّل صوت الأذان كخدمة أمامية حتى يسمع والتطبيق مغلق. */
public class AdhanService extends Service {
    private MediaPlayer mp;
    private PowerManager.WakeLock wl;

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String prayer = intent != null ? intent.getStringExtra("prayer") : "الصلاة";
        String key = intent != null ? intent.getStringExtra("key") : "Fajr";
        if (prayer == null || prayer.length() == 0) prayer = "الصلاة";
        if (key == null) key = "";
        String voice = intent != null ? intent.getStringExtra("voice") : "emadi";
        boolean test = intent != null && intent.getBooleanExtra("test", false);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "adhan") : new Notification.Builder(this);
        Intent open = new Intent(this, MainActivity.class);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) pf |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, 41, open, pf);
        b.setContentTitle("حان الآن وقت صلاة " + prayer)
                .setContentText("دليل الخير")
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setOngoing(true)
                .setContentIntent(pi)
                .setCategory(Notification.CATEGORY_ALARM);
        if (Build.VERSION.SDK_INT >= 21) b.setFullScreenIntent(pi, true);
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(11, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(11, b.build());
        } catch (Throwable t) {
            startForeground(11, b.build());
        }

        // إشعار الخدمة الأمامية أعلاه هو الإشعار الوحيد لكل أذان (كان قبل كده إشعار ثانٍ مكرر)

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "dalil:adhan");
            wl.setReferenceCounted(false);
            wl.acquire(10 * 60 * 1000L);
        }

        int raw = R.raw.adhan_emadi;
        String v = voice == null ? "emadi" : voice;
        if ("qatami".equals(v)) raw = R.raw.adhan_qatami;
        if ("fajr".equals(v) || "Fajr".equals(key)) raw = R.raw.adhan_fajr;

        try {
            mp = MediaPlayer.create(this, raw);
            if (mp != null) {
                mp.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
                mp.setOnCompletionListener(m -> stopSelf());
                mp.start();
            } else {
                stopSelf();
            }
        } catch (Throwable t) {
            stopSelf();
        }
        // جدولة اليوم التالي بعد كل أذان
        if (!test) Scheduler.scheduleAll(this);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        try { if (mp != null) { mp.release(); mp = null; } } catch (Throwable ignored) {}
        try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable ignored) {}
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(11);
        } catch (Throwable ignored) {}
        super.onDestroy();
    }
}
