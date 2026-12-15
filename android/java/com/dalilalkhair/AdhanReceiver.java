package com.dalilalkhair.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class AdhanReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        try { handle(c, intent); } catch (Throwable t) { CrashLog.log(c, "adhan", t); }
    }

    private void handle(Context c, Intent intent) {
        String action = intent.getAction();
        String prayer = intent.getStringExtra("prayer");

        // منبّه إعادة الجدولة: نتحقق من الـ action ومن الاسم معًا، لأن المنبهات القديمة
        // (2.16 وما قبلها) محفوظة على الجهاز وبتوصل باسم "RESCHEDULE".
        if (Plan.ACT_WARD.equals(action)) {
            Scheduler.notify(c, "وِرد القرآن اليومي", "افتح دليل الخير واقرأ وردك", false);
            return;
        }
        if (Plan.ACT_RESCHEDULE.equals(action) || "RESCHEDULE".equals(prayer)) {
            Scheduler.scheduleAll(c);
            return;
        }
        if (prayer == null || prayer.length() == 0) prayer = "الصلاة";

        boolean reminder = intent.getBooleanExtra("reminder", false) || Plan.ACT_REMIND.equals(action);
        String ar = Scheduler.arabic(prayer);
        if (reminder) {
            Scheduler.notify(c, "باقي عشر دقائق على صلاة " + ar, "استعد للصلاة — دليل الخير", false);
            return;
        }
        if (!Scheduler.on(c)) {
            Scheduler.notify(c, "حان الآن وقت صلاة " + ar, "الأذان متوقف من إعدادات التطبيق", false);
            Scheduler.scheduleAll(c);
            return;
        }
        Intent svc = new Intent(c, AdhanService.class);
        svc.putExtra("prayer", ar);
        svc.putExtra("key", prayer);
        svc.putExtra("voice", Scheduler.voice(c));
        try {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(svc);
            else c.startService(svc);
        } catch (Throwable t) {
            Scheduler.notify(c, "حان الآن وقت صلاة " + ar, "دليل الخير", true);
        }
        Scheduler.scheduleAll(c);
    }
}
