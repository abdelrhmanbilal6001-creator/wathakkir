package com.dalilalkhair.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** يعيد جدولة الأذان بعد إعادة تشغيل الهاتف أو تغيير الوقت/المنطقة. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        try { Scheduler.scheduleAll(c); } catch (Throwable t) { CrashLog.log(c, "boot", t); }
    }
}
