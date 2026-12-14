package com.dalilalkhair.app;

/** حساب مواقيت الصلاة فلكيًا (طريقة الهيئة المصرية العامة للمساحة: الفجر 19.5، العشاء 17.5). */
public class PrayerCalc {
    public static final String[] NAMES = {"Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"};

    private static double dsin(double d) { return Math.sin(Math.toRadians(d)); }
    private static double dcos(double d) { return Math.cos(Math.toRadians(d)); }
    private static double dtan(double d) { return Math.tan(Math.toRadians(d)); }
    private static double darcsin(double x) { return Math.toDegrees(Math.asin(x)); }
    private static double darccos(double x) { return Math.toDegrees(Math.acos(x)); }
    private static double darctan2(double y, double x) { return Math.toDegrees(Math.atan2(y, x)); }
    private static double darccot(double x) { return Math.toDegrees(Math.atan(1.0 / x)); }
    private static double fixAngle(double a) { a = a - 360.0 * Math.floor(a / 360.0); return a < 0 ? a + 360.0 : a; }
    private static double fixHour(double a) { a = a - 24.0 * Math.floor(a / 24.0); return a < 0 ? a + 24.0 : a; }

    private static double julian(int year, int month, int day) {
        if (month <= 2) { year -= 1; month += 12; }
        double a = Math.floor(year / 100.0);
        double b = 2 - a + Math.floor(a / 4.0);
        return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524.5;
    }

    private static double[] sunPosition(double jd) {
        double D = jd - 2451545.0;
        double g = fixAngle(357.529 + 0.98560028 * D);
        double q = fixAngle(280.459 + 0.98564736 * D);
        double L = fixAngle(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g));
        double e = 23.439 - 0.00000036 * D;
        double ra = darctan2(dcos(e) * dsin(L), dcos(L)) / 15.0;
        double eqt = q / 15.0 - fixHour(ra);
        double decl = darcsin(dsin(e) * dsin(L));
        return new double[]{decl, eqt};
    }

    /** @return مصفوفة بالدقائق من منتصف الليل بترتيب NAMES، أو null إن تعذّر الحساب */
    public static int[] times(int year, int month, int day, double lat, double lon, double tzHours, int method) {
        double fajrAngle = 19.5, ishaAngle = 17.5;
        if (method == 4) { fajrAngle = 18.5; ishaAngle = 18.5; }
        else if (method == 3) { fajrAngle = 18.0; ishaAngle = 17.0; }
        else if (method == 2) { fajrAngle = 15.0; ishaAngle = 15.0; }
        else if (method == 13) { fajrAngle = 18.0; ishaAngle = 17.0; }

        double jd = julian(year, month, day) - lon / (15.0 * 24.0);
        double[] sp = sunPosition(jd);
        double decl = sp[0], eqt = sp[1];

        double noon = fixHour(12.0 - eqt);
        double tzAdj = tzHours - lon / 15.0;

        double[] out = new double[6];
        out[2] = noon + tzAdj;

        double sunrise = angleTime(0.833, decl, lat, noon, true);
        double sunset = angleTime(0.833, decl, lat, noon, false);
        if (Double.isNaN(sunrise) || Double.isNaN(sunset)) return null;
        out[1] = sunrise + tzAdj;
        out[4] = sunset + tzAdj + 1.0 / 60.0;
        out[0] = angleTime(fajrAngle, decl, lat, noon, true) + tzAdj;
        out[5] = angleTime(ishaAngle, decl, lat, noon, false) + tzAdj;
        out[3] = asrTime(1.0, decl, lat, noon) + tzAdj;

        int[] mins = new int[6];
        for (int i = 0; i < 6; i++) {
            double t = out[i];
            if (Double.isNaN(t) || Double.isInfinite(t)) return null;
            t = fixHour(t + 0.5 / 60.0);
            mins[i] = (int) Math.round(t * 60.0);
        }
        return mins;
    }

    private static double angleTime(double angle, double decl, double lat, double noon, boolean ccw) {
        double cosT = (-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat));
        if (cosT > 1.0 || cosT < -1.0) return Double.NaN;
        double t = darccos(cosT) / 15.0;
        return noon + (ccw ? -t : t);
    }

    private static double asrTime(double factor, double decl, double lat, double noon) {
        double angle = -darccot(factor + dtan(Math.abs(lat - decl)));
        return angleTime(angle, decl, lat, noon, false);
    }

    public static String hm(int minutes) {
        int m = ((minutes % 1440) + 1440) % 1440;
        return String.format(java.util.Locale.US, "%02d:%02d", m / 60, m % 60);
    }

    /** الاسم العربي للصلاة؛ وأي مفتاح غير معروف يرجع «الصلاة» بدل تكرار المفتاح في نص التنبيه. */
    public static String arName(String key) {
        if ("Fajr".equals(key)) return "الفجر";
        if ("Sunrise".equals(key)) return "الشروق";
        if ("Dhuhr".equals(key)) return "الظهر";
        if ("Asr".equals(key)) return "العصر";
        if ("Maghrib".equals(key)) return "المغرب";
        if ("Isha".equals(key)) return "العشاء";
        return "الصلاة";
    }
}
