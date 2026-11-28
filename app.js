import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, sendPasswordResetEmail, updateProfile, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC1cSfe_bD4u_ILQotLe-dpx8NM-ubZVyE",
  authDomain: "wathakkir-80867.firebaseapp.com",
  projectId: "wathakkir-80867",
  storageBucket: "wathakkir-80867.firebasestorage.app",
  messagingSenderId: "961543272135",
  appId: "1:961543272135:web:4db3e6cbe0facc172830e2",
  measurementId: "G-75LQ18PHC3"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = "ar";
const db = getFirestore(app);

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const AR = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
let user = null;
let data = { tasbih: { count: 0, total: 0 }, lastRead: null, bookmarks: [] };

function toast(t) { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (e.hidden = true), 2600); }

/* ---------- Auth ---------- */
let mode = "login";
function setMode(m) {
  mode = m;
  $("#tabLogin").classList.toggle("on", m === "login");
  $("#tabSignup").classList.toggle("on", m === "signup");
  $("#nameRow").hidden = m !== "signup";
  $("#submitBtn").textContent = m === "login" ? "دخول" : "إنشاء حساب";
  $("#pass").autocomplete = m === "login" ? "current-password" : "new-password";
  authMsg("");
}
function authMsg(t, ok) { const m = $("#authMsg"); m.textContent = t; m.classList.toggle("ok", !!ok); }
function errText(e) {
  const c = (e && e.code) || "";
  const map = {
    "auth/invalid-email": "البريد الإلكتروني غير صحيح.",
    "auth/missing-password": "اكتب كلمة المرور.",
    "auth/weak-password": "كلمة المرور ضعيفة، اكتب ستة أحرف على الأقل.",
    "auth/email-already-in-use": "هذا البريد مسجّل من قبل، جرّب تسجيل الدخول.",
    "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "auth/user-not-found": "لا يوجد حساب بهذا البريد.",
    "auth/wrong-password": "كلمة المرور غير صحيحة.",
    "auth/too-many-requests": "محاولات كثيرة، انتظر قليلًا ثم أعد المحاولة.",
    "auth/network-request-failed": "لا يوجد اتصال بالإنترنت.",
    "auth/popup-closed-by-user": "أُغلقت نافذة جوجل قبل إتمام الدخول.",
    "auth/popup-blocked": "منع المتصفح نافذة جوجل، اسمح بالنوافذ المنبثقة.",
    "auth/unauthorized-domain": "عنوان الموقع غير مضاف بعد إلى النطاقات المصرّح بها في إعدادات المصادقة."
  };
  return map[c] || "حدثت مشكلة، أعد المحاولة.";
}
$("#tabLogin").onclick = () => setMode("login");
$("#tabSignup").onclick = () => setMode("signup");
$("#authForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const email = $("#email").value.trim(), pass = $("#pass").value;
  authMsg("");
  $("#submitBtn").disabled = true;
  try {
    if (mode === "login") await signInWithEmailAndPassword(auth, email, pass);
    else {
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      const n = $("#name").value.trim();
      if (n) await updateProfile(cred.user, { displayName: n });
    }
  } catch (e) { authMsg(errText(e)); }
  $("#submitBtn").disabled = false;
});
$("#googleBtn").onclick = async () => {
  authMsg("");
  try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (e) { authMsg(errText(e)); }
};
$("#resetBtn").onclick = async () => {
  const email = $("#email").value.trim();
  if (!email) return authMsg("اكتب بريدك الإلكتروني أولًا ثم اضغط هنا.");
  try { await sendPasswordResetEmail(auth, email); authMsg("أرسلنا إلى بريدك رابطًا لتغيير كلمة المرور.", true); }
  catch (e) { authMsg(errText(e)); }
};
$("#logoutBtn").onclick = () => signOut(auth);

onAuthStateChanged(auth, async (u) => {
  user = u;
  if (!u) { $("#app").hidden = true; $("#auth").hidden = false; stopAudio(); return; }
  $("#auth").hidden = true; $("#app").hidden = false;
  try {
    const s = await getDoc(doc(db, "users", u.uid));
    if (s.exists()) data = { ...data, ...s.data() };
  } catch (e) { toast("تعذّر تحميل بياناتك، تأكد من قواعد قاعدة البيانات."); }
  route();
});

let saveT;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    if (!user) return;
    try { await setDoc(doc(db, "users", user.uid), data); } catch (e) { toast("تعذّر الحفظ."); }
  }, 600);
}

/* ---------- Data ---------- */
const DHIKR = [
  { t: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ" },
  { t: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ" },
  { t: "أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ" },
  { t: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ" },
  { t: "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ" },
  { t: "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ" },
  { t: "حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ ۖ عَلَيْهِ تَوَكَّلْتُ ۖ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ", s: "التوبة، آية ١٢٩" }
];
const PRAYERS = [["Fajr", "الفجر"], ["Sunrise", "الشروق"], ["Dhuhr", "الظهر"], ["Asr", "العصر"], ["Maghrib", "المغرب"], ["Isha", "العشاء"]];
const MQ = "https://cdn.mp3quran.net/audio/";
const RECITERS = [
  ["mq-abdulbasit", "عبد الباسط عبد الصمد", MQ + "abdulbasit-abdulsamad/r3/"],
  ["mq-minshawi", "محمد صديق المنشاوي", MQ + "muhammad-minshawi/r1/"],
  ["mq-sudais", "عبد الرحمن السديس", MQ + "abdulrahman-sudais/r1/"],
  ["mq-yasser", "ياسر الدوسري", MQ + "yasser-dosari/r1/"],
  ["mq-badr", "بدر التركي", MQ + "badr-turki/r1/"],
  ["ar.alafasy", "مشاري راشد العفاسي"], ["ar.husary", "محمود خليل الحصري"],
  ["ar.saoodshuraym", "سعود الشريم"], ["ar.mahermuaiqly", "ماهر المعيقلي"], ["ar.hudhaify", "علي بن عبد الرحمن الحذيفي"]
];
const reciterBase = (id) => (RECITERS.find((r) => r[0] === id) || [])[2];
const reciterName = (id) => (RECITERS.find((r) => r[0] === id) || RECITERS[0])[1];

/* ---------- Icons (3D-style, inline SVG) ---------- */
const ICONS = {
  quran: '<path d="M32 18c-6-4-14-5-22-3v30c8-2 16-1 22 3z" fill="url(#gGold)"/><path d="M32 18c6-4 14-5 22-3v30c-8-2-16-1-22 3z" fill="url(#gGold2)"/><path d="M32 18v30" stroke="#8a6a1f" stroke-width="2"/><path d="M14 22c5-1 10 0 14 2M14 30c5-1 10 0 14 2M50 22c-5-1-10 0-14 2M50 30c-5-1-10 0-14 2" stroke="#fff8" stroke-width="2" fill="none" stroke-linecap="round"/>',
  reciters: '<path d="M12 38V32a20 20 0 0 1 40 0v6" fill="none" stroke="url(#gGold)" stroke-width="5" stroke-linecap="round"/><rect x="8" y="36" width="12" height="18" rx="6" fill="url(#gBlue)"/><rect x="44" y="36" width="12" height="18" rx="6" fill="url(#gBlue)"/><ellipse cx="12" cy="41" rx="2.5" ry="4" fill="#fff6"/><ellipse cx="48" cy="41" rx="2.5" ry="4" fill="#fff6"/>',
  adhkar: '<path d="M42 8A24 24 0 1 0 42 56A18 18 0 1 1 42 8z" fill="url(#gGold)"/><path d="M47 22l2.4 5 5.4.6-4 3.7 1.1 5.4-4.9-2.7-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" fill="url(#gGold2)"/><path d="M16 26c2-6 7-10 12-12" stroke="#fff9" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  prayer: '<rect x="8" y="34" width="48" height="22" rx="3" fill="url(#gBlue)"/><path d="M14 34c0-12 9-18 18-18s18 6 18 18z" fill="url(#gGold)"/><path d="M32 8v8" stroke="#c9a95a" stroke-width="3"/><circle cx="32" cy="8" r="2.5" fill="#e6c97a"/><path d="M27 56V44a5 5 0 0 1 10 0v12z" fill="#0a1a33"/><path d="M20 26c3-5 7-7 12-7" stroke="#fff9" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="4" y="22" width="5" height="34" rx="2" fill="url(#gGold2)"/><rect x="55" y="22" width="5" height="34" rx="2" fill="url(#gGold2)"/>',
  qibla: '<circle cx="32" cy="32" r="24" fill="url(#gBlue)" stroke="url(#gGold)" stroke-width="4"/><path d="M32 12l7 20-7 20-7-20z" fill="url(#gGold)"/><path d="M32 12l7 20H25z" fill="#fff5"/><circle cx="32" cy="32" r="3.5" fill="#0a1a33"/>',
  tasbih: '<g fill="url(#gGold)"><circle cx="32" cy="10" r="5"/><circle cx="46" cy="16" r="5"/><circle cx="52" cy="30" r="5"/><circle cx="46" cy="44" r="5"/><circle cx="18" cy="44" r="5"/><circle cx="12" cy="30" r="5"/><circle cx="18" cy="16" r="5"/></g><circle cx="32" cy="50" r="5" fill="url(#gGold2)"/><path d="M32 55v7" stroke="#c9a95a" stroke-width="3" stroke-linecap="round"/><g fill="#fff7"><circle cx="30.5" cy="8.5" r="1.5"/><circle cx="44.5" cy="14.5" r="1.5"/><circle cx="16.5" cy="14.5" r="1.5"/></g>',
  bookmarks: '<path d="M16 8h32a3 3 0 0 1 3 3v46l-19-13-19 13V11a3 3 0 0 1 3-3z" fill="url(#gGold)"/><path d="M22 14h20" stroke="#fff8" stroke-width="3" stroke-linecap="round"/>',
  me: '<circle cx="32" cy="22" r="11" fill="url(#gGold)"/><path d="M10 56c2-14 12-20 22-20s20 6 22 20z" fill="url(#gBlue)"/><ellipse cx="28" cy="18" rx="4" ry="3" fill="#fff6"/>',
  home: '<path d="M8 30L32 10l24 20v24a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill="url(#gGold)"/><rect x="26" y="38" width="12" height="19" rx="2" fill="#0a1a33"/>'
};
const ic = (n, s = 56) => `<svg class="i3d" width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true">${ICONS[n]}</svg>`;

/* ---------- Helpers ---------- */
async function api(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return (await r.json()).data; }
let surahs = null;
async function getSurahs() { if (!surahs) surahs = await api("https://api.alquran.cloud/v1/surah"); return surahs; }
function getPos() {
  return new Promise((res) => {
    const def = { lat: 30.0444, lon: 31.2357, def: true };
    if (!navigator.geolocation) return res(def);
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(def), { timeout: 8000, maximumAge: 600000 });
  });
}
function to12(t) { // "HH:MM" -> "h:mm ص/م"
  const [h, m] = t.slice(0, 5).split(":").map(Number);
  const suf = h >= 12 ? "م" : "ص";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return AR(hh) + ":" + AR(String(m).padStart(2, "0")) + " " + suf;
}
function dates() {
  const now = new Date();
  const g = new Intl.DateTimeFormat("ar-EG-u-ca-gregory-nu-arab", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
  const h = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-arab", { day: "numeric", month: "long", year: "numeric" }).format(now);
  return { g, h };
}
function nextPrayer(tm) {
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  const list = PRAYERS.filter((p) => p[0] !== "Sunrise").map(([k, ar]) => { const [h, m] = tm[k].slice(0, 5).split(":").map(Number); return { ar, time: tm[k].slice(0, 5), min: h * 60 + m }; });
  let n = list.find((p) => p.min > cur), tomorrow = false;
  if (!n) { n = list[0]; tomorrow = true; }
  let diff = n.min - cur; if (tomorrow) diff += 1440;
  return { ...n, diff };
}
function durText(m) { const h = Math.floor(m / 60), r = m % 60; return (h ? AR(h) + " ساعة " : "") + (r ? (h ? "و" : "") + AR(r) + " دقيقة" : ""); }

/* ---------- Views ---------- */
const view = $("#view");
let audio = null, audioKey = "";
function stopAudio() { if (audio) { audio.pause(); audio = null; } }
function head(title, back) { $("#title").textContent = title; $("#backBtn").hidden = !back; }
$("#backBtn").onclick = () => history.back();

async function home() {
  head("وَذَكِّرْ", false);
  const d = dates();
  const name = user.displayName ? " " + esc(user.displayName) : "";
  const lr = data.lastRead;
  view.innerHTML = `
  <div class="greet"><div class="g1">السلام عليكم${name} 👋</div><div class="g2">وذكّر فإن الذكرى تنفع المؤمنين</div></div>
  <div class="dates"><div>التاريخ الهجري: ${esc(d.h)} هـ</div><div>التاريخ الميلادي: ${esc(d.g)} م</div><div id="nextLine" class="nl">…</div></div>
  <section class="hero orn">
    <div class="hero-txt">
      <h2>أكمل من حيث توقفت</h2>
      ${lr ? `<div class="hero-sub">توقفت عند سورة <b>${esc(lr.name.replace(/^سُورَةُ\s*/, ""))}</b></div><div class="hero-sub">آية <b>${AR(lr.a || 1)}</b></div>` : `<div class="hero-sub">لم تبدأ القراءة بعد، ابدأ من أول سورة.</div>`}
      <a class="hero-btn" href="${lr ? "#/surah/" + lr.n + "/" + (lr.a || 1) : "#/quran"}">${lr ? "متابعة" : "ابدأ القراءة"}</a>
    </div>
    <div class="hero-art">${ic("quran", 96)}</div>
  </section>
  <h3 class="sec">أنوار الإيمان بين يديك</h3>
  <div class="grid">
    <a class="tile" href="#/quran">${ic("quran")}<b>المصحف</b></a>
    <a class="tile" href="#/reciters">${ic("reciters")}<b>القرّاء</b></a>
    <a class="tile" href="#/adhkar">${ic("adhkar")}<b>الأذكار</b></a>
    <a class="tile" href="#/prayer">${ic("prayer")}<b>الصلاة</b></a>
    <a class="tile" href="#/qibla">${ic("qibla")}<b>القبلة</b></a>
    <a class="tile" href="#/tasbih">${ic("tasbih")}<b>السبحة</b><span class="s">${AR(data.tasbih.total || 0)}</span></a>
    <a class="tile" href="#/bookmarks">${ic("bookmarks")}<b>المحفوظات</b><span class="s">${AR(data.bookmarks.length)} آية</span></a>
    <a class="tile" href="#/me">${ic("me")}<b>حسابي</b></a>
  </div>`;
  try {
    const p = await getPos();
    const t = await api(`https://api.aladhan.com/v1/timings?latitude=${p.lat}&longitude=${p.lon}&method=5`);
    const n = nextPrayer(t.timings);
    const el = $("#nextLine");
    if (el) el.textContent = `الصلاة القادمة: ${n.ar} ${to12(n.time)} (بعد ${durText(n.diff)})` + (p.def ? " (بتوقيت القاهرة)" : "");
  } catch { const el = $("#nextLine"); if (el) el.textContent = ""; }
}

async function prayer() {
  head("مواقيت الصلاة", true);
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try {
    const p = await getPos();
    const d = await api(`https://api.aladhan.com/v1/timings?latitude=${p.lat}&longitude=${p.lon}&method=5`);
    const n = nextPrayer(d.timings), dt = dates();
    view.innerHTML = `<div class="dates"><div>التاريخ الهجري: ${esc(dt.h)} هـ</div><div>التاريخ الميلادي: ${esc(dt.g)} م</div></div>
    <div class="prayers">${PRAYERS.map(([k, ar]) => `<div class="p ${ar === n.ar && k !== "Sunrise" ? "next" : ""}"><b>${ar}</b><span>${to12(d.timings[k])}</span></div>`).join("")}</div>
    <p class="center mut">${p.def ? "تعذّر تحديد موقعك، والمعروض بتوقيت القاهرة.<br>" : ""}الحساب بطريقة الهيئة المصرية العامة للمساحة (المصدر: واجهة مواقيت الصلاة المفتوحة). راجع التوقيت المحلي المعتمد في بلدك.</p>`;
  } catch { view.innerHTML = '<p class="center">تعذّر تحميل المواقيت، تأكد من اتصالك بالإنترنت.</p>'; }
}

async function qibla() {
  head("القبلة", true);
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try {
    const p = await getPos();
    const q = await api(`https://api.aladhan.com/v1/qibla/${p.lat}/${p.lon}`);
    const dir = q.direction;
    view.innerHTML = `<div class="center"><div class="compass"><div class="needle" id="needle"></div></div>
    <h3>اتجاه القبلة ${AR(Math.round(dir))}° من الشمال</h3>
    <p class="mut">أدِر هاتفك حتى يشير السهم إلى الأعلى. إن لم يتحرك السهم فالبوصلة غير متاحة في جهازك، فاعتمد على الدرجة المكتوبة.</p>
    ${p.def ? '<p class="mut">تعذّر تحديد موقعك، والحساب من القاهرة.</p>' : ""}
    <button class="btn small" id="enable">تشغيل البوصلة</button></div>`;
    const needle = $("#needle");
    needle.style.transform = `rotate(${dir}deg)`;
    const on = (e) => {
      let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.alpha != null ? 360 - e.alpha : null;
      if (h == null) return;
      needle.style.transform = `rotate(${dir - h}deg)`;
    };
    $("#enable").onclick = async () => {
      try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch {}
      window.addEventListener("deviceorientationabsolute", on, true);
      window.addEventListener("deviceorientation", (e) => { if (!("ondeviceorientationabsolute" in window)) on(e); }, true);
      toast("تم تشغيل البوصلة");
    };
  } catch { view.innerHTML = '<p class="center">تعذر حساب القبلة.</p>'; }
}

function adhkar() {
  head("الأذكار", true);
  view.innerHTML = `<div class="list">${DHIKR.map((d) => `<div class="card"><div class="dhikr">${esc(d.t)}</div>${d.s ? `<div class="dhikr-src">${esc(d.s)}</div>` : ""}</div>`).join("")}</div>
  <p class="center mut">للتسبيح بعدد، افتح <a href="#/tasbih">السبحة</a>.</p>`;
}

function tasbih() {
  head("السبحة", true);
  view.innerHTML = `<div class="tasbih"><div class="count" id="cnt" role="button" aria-label="سبّح">${AR(data.tasbih.count)}</div>
  <div class="mut">الإجمالي: <b id="tot">${AR(data.tasbih.total)}</b></div>
  <button class="btn ghost small" id="rst">تصفير العدّاد</button></div>`;
  $("#cnt").onclick = () => {
    data.tasbih.count++; data.tasbih.total++;
    $("#cnt").textContent = AR(data.tasbih.count); $("#tot").textContent = AR(data.tasbih.total);
    if (navigator.vibrate) navigator.vibrate(15);
    save();
  };
  $("#rst").onclick = () => { data.tasbih.count = 0; $("#cnt").textContent = AR(0); save(); };
}

async function surahList(hrefFor, title, extra = "") {
  head(title, true);
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try {
    const s = await getSurahs();
    view.innerHTML = extra + `<div class="list">${s.map((x) => `<a class="row" href="${hrefFor(x.number)}"><span class="num">${AR(x.number)}</span><span class="grow"><b>${esc(x.name)}</b><br><small>${AR(x.numberOfAyahs)} آية — ${x.revelationType === "Meccan" ? "مكية" : "مدنية"}</small></span></a>`).join("")}</div>`;
  } catch { view.innerHTML = '<p class="center">تعذّر تحميل القائمة، تأكد من اتصالك بالإنترنت.</p>'; }
}
function quran() {
  const lr = data.lastRead;
  surahList((n) => "#/surah/" + n, "المصحف", lr ? `<a class="hero-btn wide" href="#/surah/${lr.n}/${lr.a || 1}">أكمل من ${esc(lr.name)} آية ${AR(lr.a || 1)}</a>` : "");
}

async function surah(n, startAyah) {
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try {
    const d = await api(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`);
    head(d.name, true);
    const marked = new Set(data.bookmarks.map((b) => b.n + ":" + b.a));
    let ay = d.ayahs.map((a) => ({ ...a }));
    const BSM = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
    if (d.number !== 1 && d.number !== 9 && ay[0] && ay[0].text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/\u0671/g, "\u0627").startsWith("بسم")) ay[0].text = ay[0].text.split(" ").slice(4).join(" ");
    const mz = data.mushaf || { theme: "ivory", size: 2 };
    const THEMES = [["ivory", "العاجي"], ["sepia", "الرقّ"], ["green", "الزمرّد"], ["night", "الليل"], ["royal", "الأزرق الملكي"], ["rose", "الوردي"]];
    view.innerHTML = `<div class="rd-tools"><a class="btn small" href="#/listen/${esc(data.reciter || "mq-abdulbasit")}/${d.number}">استماع بصوت ${esc(reciterName(data.reciter || "mq-abdulbasit"))}</a>
      <div class="sz"><button class="icon txt" id="szDn" aria-label="تصغير الخط">أ-</button><button class="icon txt" id="szUp" aria-label="تكبير الخط">أ+</button></div></div>
      <div class="themes" role="group" aria-label="سمات المصحف">${THEMES.map((t) => `<button class="tchip t-${t[0]} ${mz.theme === t[0] ? "on" : ""}" data-t="${t[0]}">${t[1]}</button>`).join("")}</div>
      <div class="mushaf t-${mz.theme} s-${mz.size}" id="mushaf"><div class="mframe">
      <div class="mhead"><span class="dm"></span><span class="mname">${esc(d.name)}</span><span class="dm"></span></div>
      <div class="mmeta">${d.revelationType === "Meccan" ? "مكية" : "مدنية"} · عدد الآيات ${AR(d.numberOfAyahs)}</div>
      ${d.number !== 9 && d.number !== 1 ? `<div class="bsm">${BSM}</div>` : ""}
      <div class="mtext">${ay.map((a) => `<span class="ay" id="a${a.numberInSurah}" data-a="${a.numberInSurah}">${esc(a.text)}<span class="n ${marked.has(d.number + ":" + a.numberInSurah) ? "mk" : ""}" data-a="${a.numberInSurah}">${AR(a.numberInSurah)}</span></span>`).join(" ")}</div>
      </div></div>
      <div class="snav" id="snav"></div>
      <p class="center mut">اضغط على رقم الآية لحفظها في المحفوظات. يُحفظ موضع توقفك تلقائيًا. النص: المصحف العثماني (من واجهة القرآن الكريم المفتوحة).</p>`;
    getSurahs().then((L) => {
      const p = L.find((x) => x.number === d.number - 1), q = L.find((x) => x.number === d.number + 1);
      $("#snav").innerHTML = (p ? `<a class="btn small ghost" href="#/surah/${p.number}">→ السورة السابقة: ${esc(p.name)}</a>` : "<span></span>") + (q ? `<a class="btn small" href="#/surah/${q.number}">السورة التالية: ${esc(q.name)} ←</a>` : "<span></span>");
    }).catch(() => {});
    const applyMz = () => { const m = $("#mushaf"); m.className = `mushaf t-${mz.theme} s-${mz.size}`; view.querySelectorAll(".tchip").forEach((c) => c.classList.toggle("on", c.dataset.t === mz.theme)); data.mushaf = mz; save(); };
    view.querySelectorAll(".tchip").forEach((c) => (c.onclick = () => { mz.theme = c.dataset.t; applyMz(); }));
    $("#szUp").onclick = () => { if (mz.size < 4) { mz.size++; applyMz(); } };
    $("#szDn").onclick = () => { if (mz.size > 1) { mz.size--; applyMz(); } };
    view.querySelectorAll(".n").forEach((el) => (el.onclick = () => {
      const a = +el.dataset.a, k = d.number + ":" + a;
      const i = data.bookmarks.findIndex((b) => b.n + ":" + b.a === k);
      const txt = d.ayahs.find((x) => x.numberInSurah === a).text;
      if (i >= 0) { data.bookmarks.splice(i, 1); el.classList.remove("mk"); toast("أُزيلت من المحفوظات"); }
      else { data.bookmarks.push({ n: d.number, a, name: d.name, text: txt }); el.classList.add("mk"); toast("تم الحفظ"); }
      save();
    }));
    // مكان الوقوف
    if (!data.lastRead || data.lastRead.n !== d.number) { data.lastRead = { n: d.number, name: d.name, a: 1 }; save(); }
    if (startAyah > 1) { const t = document.getElementById("a" + startAyah); if (t) t.scrollIntoView({ block: "center" }); }
    let cur = 0, tmr;
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { const a = +e.target.dataset.a; if (a > cur) cur = a; } });
      clearTimeout(tmr);
      tmr = setTimeout(() => {
        if (cur && data.lastRead && (data.lastRead.n !== d.number || data.lastRead.a !== cur) && location.hash.startsWith("#/surah/" + d.number)) { data.lastRead = { n: d.number, name: d.name, a: cur }; save(); }
      }, 1500);
    }, { rootMargin: "0px 0px -55% 0px" });
    view.querySelectorAll(".ay").forEach((el) => io.observe(el));
  } catch { head("المصحف", true); view.innerHTML = '<p class="center">تعذر تحميل السورة.</p>'; }
}

function reciters() {
  head("القرّاء", true);
  const cur = data.reciter || "mq-abdulbasit";
  view.innerHTML = `<p class="center mut">اختر القارئ ثم السورة.</p><div class="list">${RECITERS.map(([id, n]) => `<a class="row" href="#/reciter/${id}"><span class="num">${AR(RECITERS.findIndex((r) => r[0] === id) + 1)}</span><span class="grow"><b>${esc(n)}</b>${id === cur ? "<br><small>القارئ الحالي</small>" : ""}</span></a>`).join("")}</div>
  <p class="center mut">الصوت من موقع مشروع القرآن الكريم للتسجيلات ومن واجهة القرآن الكريم المفتوحة.</p>`;
}
function reciterSurahs(id) {
  data.reciter = id; save();
  surahList((n) => `#/listen/${id}/${n}`, reciterName(id));
}

async function listen(id, n) {
  head("استماع", true);
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  data.reciter = id; save(); stopAudio();
  const base = reciterBase(id);
  if (base) {
    try {
      const sl = await getSurahs(); const sd = sl.find((x) => x.number === n);
      head(sd.name, true);
      view.innerHTML = `<div class="player card orn"><div class="p-rec">${esc(reciterName(id))}</div><div class="p-sur">${esc(sd.name)}</div>
        <audio id="pAud" controls preload="none" src="${base}${String(n).padStart(3, "0")}.mp3" style="width:100%;margin:14px 0"></audio>
        <div class="p-ctl"><a class="btn small" href="#/listen/${id}/${Math.max(1, n - 1)}">السورة السابقة</a> <a class="btn small" href="#/listen/${id}/${Math.min(114, n + 1)}">السورة التالية</a></div>
        <p><a class="link" href="#/surah/${n}">فتح السورة في المصحف</a> · <a class="link" href="#/reciters">تغيير القارئ</a></p></div>`;
      const el = $("#pAud"); audio = el; el.onended = () => { if (n < 114) location.hash = `#/listen/${id}/${n + 1}`; };
    } catch { view.innerHTML = '<p class="center">تعذّر تحميل التلاوة، تأكد من اتصالك بالإنترنت.</p>'; }
    return;
  }
  try {
    const d = await api(`https://api.alquran.cloud/v1/surah/${n}/${id}`);
    head(d.name, true);
    const ay = d.ayahs;
    view.innerHTML = `<div class="player card orn">
      <div class="p-rec">${esc(reciterName(id))}</div>
      <div class="p-sur">${esc(d.name)}</div>
      <div class="p-ayah" id="pAyah">—</div>
      <div class="p-meta mut" id="pMeta"></div>
      <div class="p-ctl"><button class="icon big" id="pPrev" aria-label="السابقة">السابقة</button><button class="icon big gold" id="pPlay" aria-label="تشغيل">تشغيل</button><button class="icon big" id="pNext" aria-label="التالية">التالية</button></div>
      <a class="link" href="#/surah/${d.number}">فتح السورة في المصحف</a> · <a class="link" href="#/reciters">تغيير القارئ</a>
    </div>`;
    stopAudio();
    audio = new Audio(); audioKey = id + n;
    let i = 0;
    const show = () => { $("#pAyah").textContent = ay[i].text.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*(?=.)/, ""); $("#pMeta").textContent = "آية " + AR(ay[i].numberInSurah) + " من " + AR(ay.length); };
    const load = (play) => { audio.src = ay[i].audio; show(); if (play) audio.play().catch(() => toast("اضغط زر التشغيل")); };
    audio.onended = () => { if (i < ay.length - 1) { i++; load(true); } else { $("#pPlay").textContent = "تشغيل"; i = 0; load(false); } };
    audio.onplay = () => ($("#pPlay") && ($("#pPlay").textContent = "إيقاف"));
    audio.onpause = () => ($("#pPlay") && ($("#pPlay").textContent = "تشغيل"));
    $("#pPlay").onclick = () => { if (!audio.src) load(false); audio.paused ? audio.play().catch(() => toast("تعذّر التشغيل")) : audio.pause(); };
    $("#pNext").onclick = () => { if (i < ay.length - 1) { i++; const w = !audio.paused; load(w); } };
    $("#pPrev").onclick = () => { if (i > 0) { i--; const w = !audio.paused; load(w); } };
    load(false);
  } catch { view.innerHTML = '<p class="center">تعذّر تحميل التلاوة، تأكد من اتصالك بالإنترنت.</p>'; }
}

function bookmarks() {
  head("المحفوظات", true);
  view.innerHTML = data.bookmarks.length
    ? `<div class="list">${data.bookmarks.map((b) => `<a class="card" href="#/surah/${b.n}/${b.a}" style="text-decoration:none;color:inherit"><div class="dhikr">${esc(b.text)}</div><div class="dhikr-src">${esc(b.name)}، آية ${AR(b.a)}</div></a>`).join("")}</div>`
    : '<p class="center mut">لا توجد آيات محفوظة بعد. افتح أي سورة واضغط على رقم الآية.</p>';
}

function me() {
  head("حسابي", true);
  view.innerHTML = `<div class="card"><p><b>${esc(user.displayName || "بلا اسم")}</b><br><span dir="ltr" class="mut">${esc(user.email || "")}</span></p>
  <p class="mut">بياناتك (السبحة، موضع توقفك في القرآن، المحفوظات، القارئ) محفوظة في حسابك أنت وحدك.</p>
  <button class="btn" id="lo">تسجيل الخروج</button></div>`;
  $("#lo").onclick = () => signOut(auth);
}

/* ---------- Router ---------- */
function route() {
  if (!user) return;
  const h = location.hash.replace(/^#/, "") || "/";
  const [, r, id, id2] = h.split("/");
  document.querySelectorAll(".bar a").forEach((a) => a.classList.toggle("on", a.dataset.r === (r || "home") || (a.dataset.r === "quran" && r === "surah") || (a.dataset.r === "reciters" && (r === "reciter" || r === "listen"))));
  if (r !== "listen") stopAudio();
  view.scrollTop = 0;
  if (!r) home();
  else if (r === "prayer") prayer();
  else if (r === "qibla") qibla();
  else if (r === "adhkar") adhkar();
  else if (r === "tasbih") tasbih();
  else if (r === "quran") quran();
  else if (r === "surah") surah(+id, +id2 || 1);
  else if (r === "reciters") reciters();
  else if (r === "reciter") reciterSurahs(id);
  else if (r === "listen") listen(id, +id2);
  else if (r === "bookmarks") bookmarks();
  else if (r === "me") me();
  else home();
}
window.addEventListener("hashchange", route);
setMode("login");
