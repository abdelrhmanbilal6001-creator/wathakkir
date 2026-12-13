#!/usr/bin/env bash
# بناء APK لتطبيق دليل الخير بدون Gradle: aapt2 + javac + d8 + apksigner
# المتطلبات: ANDROID_HOME (build-tools;34.0.0 + platforms;android-34) و JDK 17
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?set ANDROID_HOME}"
BT="$ANDROID_HOME/build-tools/34.0.0"
PLATFORM="$ANDROID_HOME/platforms/android-34/android.jar"
JAVAC="${JAVAC:-javac}"
KEYSTORE="${KEYSTORE:-keystore.jks}"
KS_PASS="${KS_PASS:?set KS_PASS}"
OUT="${OUT:-dalil-alkhair.apk}"
VERSION_CODE=21
VERSION_NAME=2.16

rm -rf build
mkdir -p build/gen build/classes build/dex build/res

# 1) نسخ واجهة الموقع إلى assets
rm -rf assets && mkdir -p assets
cp -r ../site/* assets/
rm -rf assets/data/musnad-ahmad.json   # كتاب كبير يُنزّل عند الطلب من الموقع

# 2) الأيقونات لكل الكثافات
python3 - <<'PY'
from PIL import Image
import os
src=Image.open('../site/img/icon.png').convert('RGB')
fg=Image.open('../work/ic_fg_1024.png').convert('RGBA')
sizes={'mdpi':48,'hdpi':72,'xhdpi':96,'xxhdpi':144,'xxxhdpi':192}
fgs={'mdpi':108,'hdpi':162,'xhdpi':216,'xxhdpi':324,'xxxhdpi':432}
for k,v in sizes.items():
    d=f'res/mipmap-{k}'; os.makedirs(d,exist_ok=True)
    src.resize((v,v),Image.LANCZOS).save(f'{d}/ic_launcher.png')
    src.resize((v,v),Image.LANCZOS).save(f'{d}/ic_launcher_round.png')
    # الطبقة الأمامية للأيقونة التكيفية: الرسم داخل 66% من المساحة الآمنة
    canvas=Image.new('RGBA',(fgs[k],fgs[k]),(0,0,0,0))
    inner=int(fgs[k]*0.66)
    canvas.paste(fg.resize((inner,inner),Image.LANCZOS),(int((fgs[k]-inner)/2),int((fgs[k]-inner)/2)),fg.resize((inner,inner),Image.LANCZOS))
    canvas.save(f'{d}/ic_fg.png')
print('icons ok')
PY

# 3) الأذان في res/raw (mp3 خفيف)
mkdir -p res/raw
ffmpeg -v error -y -i ../work/Ahmed_al_Imadi_Adhan.mp3 -ac 1 -ar 22050 -b:a 64k res/raw/adhan_emadi.mp3
ffmpeg -v error -y -i ../work/Nasser_al_Qatami_Adhan.mp3 -ac 1 -ar 22050 -b:a 64k res/raw/adhan_qatami.mp3
ffmpeg -v error -y -i ../work/Mishary_Rashid_al_Afasy_Fajr_Adhan.mp3 -ac 1 -ar 22050 -b:a 64k res/raw/adhan_fajr.mp3

# 4) تجميع الموارد
"$BT/aapt2" compile --dir res -o build/res/resources.zip
"$BT/aapt2" link -o build/base.apk \
  -I "$PLATFORM" \
  --manifest AndroidManifest.xml \
  -R build/res/resources.zip \
  -A assets \
  --java build/gen \
  --min-sdk-version 21 --target-sdk-version 33 \
  --version-code $VERSION_CODE --version-name $VERSION_NAME \
  --auto-add-overlay

# 5) تجميع الجافا
find java build/gen -name '*.java' > build/sources.txt
"$JAVAC" -encoding UTF-8 -source 8 -target 8 -nowarn -classpath "$PLATFORM" \
  -d build/classes @build/sources.txt

# 6) dex
find build/classes -name '*.class' > build/classes.txt
"$BT/d8" --release --lib "$PLATFORM" --min-api 21 --output build/dex @build/classes.txt

# 7) حزم + توقيع
cd build
cp base.apk unaligned.apk
zip -q -j unaligned.apk dex/classes.dex
"$BT/zipalign" -f -p 4 unaligned.apk aligned.apk
"$BT/apksigner" sign --ks "../$KEYSTORE" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --out "../$OUT" aligned.apk
cd ..
"$BT/apksigner" verify --print-certs "$OUT" | head -5
ls -la "$OUT"
