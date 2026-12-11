package com.dalilalkhair.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** جدولة الأذان بمنبهات دقيقة تعمل والتطبيق مغلق وبعد إعادة التشغيل. */
public class Scheduler {
    static final int REQ_BASE = 1000;

    static SharedPreferences sp(Context c) { return c.getSharedPreferences("dalil", Context.MODE_PRIVATE); }

    static JSONObject cfg(Context c) {
        try { return new JSONObject(sp(c).getString("cfg", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static boolean on(Context c) { return cfg(c).optBoolean("on", true); }
    static String voice(Context c) {
        String v = cfg(c).optString("voice", "emadi");
        return v;
    }
    static boolean fajrVoice(Context c) { return cfg(c).optBoolean("fajr", true); }
    static boolean remind(Context c) { return cfg(c).optBoolean("remind", false); }

    static String timesJson(Context c, double lat, double lon, int method) {
        Calendar now = Calendar.getInstance();
        double tz = now.getTimeZone().getOffset(now.getTimeInMillis()) / 3600000.0;
        int[] t = PrayerCalc.times(now.get(Calendar.YEAR), now.get(Calendar.MONTH) + 1, now.get(Calendar.DAY_OF_MONTH), lat, lon, tz, method);
        if (t == null) return "{}";
        StringBuilder sb = new StringBuilder("{\"times\":{");
        for (int i = 0; i < 6; i++) {
            if (i > 0) sb.append(",");
            sb.append("\"").append(PrayerCalc.NAMES[i]).append("\":\"").append(PrayerCalc.hm(t[i])).append("\"");
        }
        sb.append("}}");
        return sb.toString();
    }

    /** يجدول كل صلوات اليوم والغد. */
    static void scheduleAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        JSONObject o = cfg(c);
        double lat = o.optDouble("lat", 30.5877), lon = o.optDouble("lon", 31.502);
        int method = o.optInt("method", 5);
        Calendar base = Calendar.getInstance();
        double tz = base.getTimeZone().getOffset(base.getTimeInMillis()) / 3600000.0;
        long now = System.currentTimeMillis();
        for (int d = 0; d < 2; d++) {
            Calendar day = Calendar.getInstance();
            day.add(Calendar.DAY_OF_YEAR, d);
            int[] t = PrayerCalc.times(day.get(Calendar.YEAR), day.get(Calendar.MONTH) + 1, day.get(Calendar.DAY_OF_MONTH), lat, lon, tz, method);
            if (t == null) continue;
            for (int i = 0; i < 6; i++) {
                if (i == 1) continue; // الشروق ليس أذانًا
                Calendar at = (Calendar) day.clone();
                at.set(Calendar.HOUR_OF_DAY, t[i] / 60);
                at.set(Calendar.MINUTE, t[i] % 60);
                at.set(Calendar.SECOND, 0);
                at.set(Calendar.MILLISECOND, 0);
                long ms = at.getTimeInMillis();
                if (ms > now) {
                    setExact(c, am, ms, REQ_BASE + d * 10 + i, PrayerCalc.NAMES[i], false);
                    if (remind(c) && ms - 600000 > now) setExact(c, am, ms - 600000, REQ_BASE + 500 + d * 10 + i, PrayerCalc.NAMES[i], true);
                }
            }
        }
        // منبه احتياطي يومي لإعادة الجدولة
        Calendar mid = Calendar.getInstance();
        mid.add(Calendar.DAY_OF_YEAR, 1);
        mid.set(Calendar.HOUR_OF_DAY, 0);
        mid.set(Calendar.MINUTE, 20);
        setExact(c, am, mid.getTimeInMillis(), 9999, "RESCHEDULE", false);
    }

    private static void setExact(Context c, AlarmManager am, long ms, int req, String prayer, boolean reminder) {
        Intent i = new Intent(c, AdhanReceiver.class);
        i.setAction(reminder ? "com.dalilalkhair.app.REMIND" : "com.dalilalkhair.app.ADHAN");
        i.putExtra("prayer", prayer);
        i.putExtra("reminder", reminder);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(c, req, i, flags);
        try {
            boolean exact = true;
            if (Build.VERSION.SDK_INT >= 31) {
                exact = am.canScheduleExactAlarms();
            }
            if (exact) {
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(ms, showIntent(c, prayer, ms)), pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi);
            }
        } catch (Throwable t) {
            try { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, pi); } catch (Throwable ignored) {}
        }
    }

    private static PendingIntent showIntent(Context c, String prayer, long ms) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(c, 42, i, flags);
    }

    static String arabic(String key) {
        if ("Fajr".equals(key)) return "الفجر";
        if ("Dhuhr".equals(key)) return "الظهر";
        if ("Asr".equals(key)) return "العصر";
        if ("Maghrib".equals(key)) return "المغرب";
        if ("Isha".equals(key)) return "العشاء";
        if ("Sunrise".equals(key)) return "الشروق";
        return key;
    }

    static void notify(Context c, String title, String body, boolean fullScreen) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(c, 41, open, flags);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(c, "notif"); else b = new Notification.Builder(c);
        b.setContentTitle(title).setContentText(body).setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setAutoCancel(true).setContentIntent(pi).setWhen(System.currentTimeMillis());
        if (fullScreen && Build.VERSION.SDK_INT >= 21) {
            b.setFullScreenIntent(pi, true);
        }
        try { nm.notify(4001, b.build()); } catch (Throwable ignored) {}
    }

    static String timeLine(Context c, String prayer) {
        double lat = cfg(c).optDouble("lat", 30.5877), lon = cfg(c).optDouble("lon", 31.502);
        return "";
    }
}
