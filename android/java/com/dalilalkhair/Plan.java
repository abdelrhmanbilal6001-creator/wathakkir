package com.dalilalkhair.app;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;

/**
 * يبني خطة المنبهات (صلوات اليوم والغد + التنبيه المسبق + منبّه إعادة الجدولة) بدون أي اعتماد على أندرويد،
 * حتى يمكن اختبارها على الحاسوب كما تعمل داخل التطبيق.
 */
public class Plan {
    public static final String ACT_ADHAN = "com.dalilalkhair.app.ADHAN";
    public static final String ACT_REMIND = "com.dalilalkhair.app.REMIND";
    public static final String ACT_RESCHEDULE = "com.dalilalkhair.app.RESCHEDULE";
    public static final String ACT_WARD = "com.dalilalkhair.app.WARD";
    public static final int REQ_BASE = 1000;
    public static final int REQ_REMIND = 1500;
    public static final int REQ_RESCHEDULE = 9999;
    public static final int REQ_WARD = 2000;
    public static final long REMIND_AHEAD_MS = 10 * 60 * 1000L;

    public static final class Item {
        public final int req;
        public final long at;
        public final String prayer;   // مفتاح الصلاة (Fajr..Isha) أو null لمنبّه إعادة الجدولة
        public final String action;
        public final boolean reminder;

        Item(int req, long at, String prayer, String action, boolean reminder) {
            this.req = req; this.at = at; this.prayer = prayer;
            this.action = action; this.reminder = reminder;
        }

        @Override public String toString() {
            return req + "|" + at + "|" + prayer + "|" + action + "|" + reminder;
        }
    }

    /**
     * @param nowMs الوقت الحالي (epoch)
     * @param tz    منطقة الوقت للجهاز
     * @param resHour/resMin وقت منبّه إعادة الجدولة (الساعة المحلية)
     */
    public static List<Item> build(long nowMs, TimeZone tz, double lat, double lon, int method,
                                   boolean remind, int resHour, int resMin) {
        return build(nowMs, tz, lat, lon, method, remind, resHour, resMin, false, 20, 0);
    }

    public static List<Item> build(long nowMs, TimeZone tz, double lat, double lon, int method,
                                   boolean remind, int resHour, int resMin,
                                   boolean wardOn, int wardHour, int wardMin) {
        List<Item> out = new ArrayList<Item>();
        for (int d = 0; d < 2; d++) {
            Calendar day = Calendar.getInstance(tz);
            day.setTimeInMillis(nowMs);
            day.add(Calendar.DAY_OF_YEAR, d);
            // فرق التوقيت يُحسب لكل يوم على حدة حتى تصح المواقيت حول التوقيت الصيفي
            double tzHours = tz.getOffset(day.getTimeInMillis()) / 3600000.0;
            int[] t = PrayerCalc.times(day.get(Calendar.YEAR), day.get(Calendar.MONTH) + 1,
                    day.get(Calendar.DAY_OF_MONTH), lat, lon, tzHours, method);
            if (t == null) continue;
            for (int i = 0; i < 6; i++) {
                if (i == 1) continue; // الشروق ليس أذانًا
                Calendar at = (Calendar) day.clone();
                at.set(Calendar.HOUR_OF_DAY, t[i] / 60);
                at.set(Calendar.MINUTE, t[i] % 60);
                at.set(Calendar.SECOND, 0);
                at.set(Calendar.MILLISECOND, 0);
                long ms = at.getTimeInMillis();
                if (ms <= nowMs) continue;
                out.add(new Item(REQ_BASE + d * 10 + i, ms, PrayerCalc.NAMES[i], ACT_ADHAN, false));
                if (remind && ms - REMIND_AHEAD_MS > nowMs) {
                    out.add(new Item(REQ_REMIND + d * 10 + i, ms - REMIND_AHEAD_MS,
                            PrayerCalc.NAMES[i], ACT_REMIND, true));
                }
            }
        }
        if (wardOn) {
            for (int d = 0; d < 2; d++) {
                Calendar w = Calendar.getInstance(tz);
                w.setTimeInMillis(nowMs);
                w.add(Calendar.DAY_OF_YEAR, d);
                w.set(Calendar.HOUR_OF_DAY, wardHour);
                w.set(Calendar.MINUTE, wardMin);
                w.set(Calendar.SECOND, 0);
                w.set(Calendar.MILLISECOND, 0);
                long ms = w.getTimeInMillis();
                if (ms > nowMs) out.add(new Item(REQ_WARD + d, ms, null, ACT_WARD, false));
            }
        }
        Calendar mid = Calendar.getInstance(tz);
        mid.setTimeInMillis(nowMs);
        mid.add(Calendar.DAY_OF_YEAR, 1);
        mid.set(Calendar.HOUR_OF_DAY, resHour);
        mid.set(Calendar.MINUTE, resMin);
        mid.set(Calendar.SECOND, 0);
        mid.set(Calendar.MILLISECOND, 0);
        out.add(new Item(REQ_RESCHEDULE, mid.getTimeInMillis(), null, ACT_RESCHEDULE, false));
        return out;
    }
}
