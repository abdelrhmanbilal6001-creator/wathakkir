# دليل الخير

تطبيق إسلامي مجاني: المصحف، الأذكار، مواقيت الصلاة والأذان، القبلة، السبحة، الرقية، الختمة، المكتبة، القصص.

- الموقع/التطبيق الشبكي: `index.html` + `app.js` + `style.css` (يعمل من GitHub Pages)
- تطبيق أندرويد: مجلد `android/` (WebView + أذان أصلي + تنزيلات)
- الإصدار الحالي: 2.0 (versionCode 5)

## بناء ملف APK

```bash
export ANDROID_HOME=/path/to/android-sdk   # build-tools;34.0.0 + platforms;android-34
export PATH=/path/to/jdk17/bin:$PATH
cd android
KS_PASS=... bash build.sh                  # ينتج dalil-alkhair.apk
```

المفتاح `android/keystore.jks` (alias: dalil) هو مفتاح توقيع التطبيق، وكلمة سره محفوظة لدى صاحب التطبيق فقط.
بدون هذا المفتاح لن تُثبَّت التحديثات فوق النسخة المثبتة. احتفظ به ولا تفقده.
