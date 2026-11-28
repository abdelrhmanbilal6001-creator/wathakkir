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
    "auth/weak-password": "كلمة المرور ضعيفة، اكتب ٦ حروف على الأقل.",
    "auth/email-already-in-use": "البريد ده مسجل قبل كده، جرب تدخل.",
    "auth/invalid-credential": "البريد أو كلمة المرور غلط.",
    "auth/user-not-found": "مفيش حساب بالبريد ده.",
    "auth/wrong-password": "كلمة المرور غلط.",
    "auth/too-many-requests": "محاولات كتير، استنى شوية وجرب تاني.",
    "auth/network-request-failed": "مفيش اتصال بالإنترنت.",
    "auth/popup-closed-by-user": "اتقفلت نافذة جوجل قبل ما تكمل.",
    "auth/popup-blocked": "المتصفح منع نافذة جوجل، اسمح بالنوافذ المنبثقة.",
    "auth/unauthorized-domain": "عنوان الموقع لسه مش مضاف في Firebase (Authorized domains)."
  };
  return map[c] || "حصلت مشكلة، جرب تاني.";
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
  if (!email) return authMsg("اكتب بريدك الأول وبعدين دوس هنا.");
  try { await sendPasswordResetEmail(auth, email); authMsg("بعتنا لك رابط تغيير كلمة المرور على بريدك.", true); }
  catch (e) { authMsg(errText(e)); }
};
$("#logoutBtn").onclick = () => signOut(auth);

onAuthStateChanged(auth, async (u) => {
  user = u;
  if (!u) { $("#app").hidden = true; $("#auth").hidden = false; return; }
  $("#auth").hidden = true; $("#app").hidden = false;
  try {
    const s = await getDoc(doc(db, "users", u.uid));
    if (s.exists()) data = { ...data, ...s.data() };
  } catch (e) { toast("تعذر تحميل بياناتك، اتأكد من قواعد Firestore."); }
  route();
});

let saveT;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    if (!user) return;
    try { await setDoc(doc(db, "users", user.uid), data); } catch (e) { toast("تعذر الحفظ."); }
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

async function api(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return (await r.json()).data; }
let surahs = null;
async function getSurahs() { if (!surahs) surahs = await api("https://api.alquran.cloud/v1/surah"); return surahs; }

function getPos() {
  return new Promise((res) => {
    const def = { lat: 30.0444, lon: 31.2357, def: true }; // القاهرة
    if (!navigator.geolocation) return res(def);
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(def), { timeout: 8000, maximumAge: 600000 });
  });
}

/* ---------- Views ---------- */
const view = $("#view");
function head(title, back) { $("#title").textContent = title; $("#backBtn").hidden = !back; }
$("#backBtn").onclick = () => history.back();

async function home() {
  head("وَذَكِّرْ", false);
  const name = user.displayName ? " يا " + esc(user.displayName.split(" ")[0]) : "";
  view.innerHTML = `
  <section class="hero"><small>السلام عليكم${name}</small><h2>وذكّر فإن الذكرى تنفع المؤمنين</h2><div id="nextP" class="big">…</div><small id="nextS"></small></section>
  <div class="grid">
    <a class="tile wide" href="#/quran"><span class="ic">📖</span><b>القرآن الكريم</b><span class="s">${data.lastRead ? "كمّل من " + esc(data.lastRead.name) : "ابدأ القراءة"}</span></a>
    <a class="tile" href="#/adhkar"><span class="ic">🤲</span><b>الأذكار</b></a>
    <a class="tile" href="#/prayer"><span class="ic">🕌</span><b>مواقيت الصلاة</b></a>
    <a class="tile" href="#/qibla"><span class="ic">🧭</span><b>القبلة</b></a>
    <a class="tile" href="#/tasbih"><span class="ic">📿</span><b>السبحة</b><span class="s">${AR(data.tasbih.total || 0)} إجمالي</span></a>
    <a class="tile" href="#/bookmarks"><span class="ic">🔖</span><b>المحفوظات</b><span class="s">${AR(data.bookmarks.length)} آية</span></a>
  </div>`;
  try {
    const p = await getPos();
    const t = await api(`https://api.aladhan.com/v1/timings?latitude=${p.lat}&longitude=${p.lon}&method=5`);
    const n = nextPrayer(t.timings);
    $("#nextP").textContent = n.ar + " " + n.time;
    $("#nextS").textContent = "الصلاة القادمة" + (p.def ? " (بتوقيت القاهرة)" : "");
  } catch { $("#nextP").textContent = ""; }
}
function nextPrayer(tm) {
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  const list = PRAYERS.filter((p) => p[0] !== "Sunrise").map(([k, ar]) => { const [h, m] = tm[k].slice(0, 5).split(":").map(Number); return { ar, time: tm[k].slice(0, 5), min: h * 60 + m }; });
  return list.find((p) => p.min > cur) || list[0];
}

async function prayer() {
  head("مواقيت الصلاة", true);
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try {
    const p = await getPos();
    const d = await api(`https://api.aladhan.com/v1/timings?latitude=${p.lat}&longitude=${p.lon}&method=5`);
    const n = nextPrayer(d.timings);
    view.innerHTML = `<p class="center mut">${esc(d.date.hijri.day)} ${esc(d.date.hijri.month.ar)} ${esc(d.date.hijri.year)} هـ — ${esc(d.date.readable)}${p.def ? "<br>الموقع مش متاح، المعروض بتوقيت القاهرة." : ""}</p>
    <div class="prayers">${PRAYERS.map(([k, ar]) => `<div class="p ${ar === n.ar && k !== "Sunrise" ? "next" : ""}"><b>${ar}</b><span dir="ltr">${esc(d.timings[k].slice(0, 5))}</span></div>`).join("")}</div>
    <p class="center mut">الحساب بطريقة الهيئة المصرية العامة للمساحة (المصدر: aladhan.com). راجع التوقيت المحلي المعتمد في بلدك.</p>`;
  } catch { view.innerHTML = '<p class="center">تعذر تحميل المواقيت، اتأكد من الإنترنت.</p>'; }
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
    <p class="mut" id="qh">لف الموبايل لحد ما السهم يبقى لفوق. لو السهم مش بيتحرك فالبوصلة مش متاحة في جهازك، واستخدم الدرجة المكتوبة.</p>
    ${p.def ? '<p class="mut">الموقع مش متاح، الحساب من القاهرة.</p>' : ""}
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
      toast("اتشغلت البوصلة");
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

async function quran() {
  head("القرآن الكريم", true);
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try {
    const s = await getSurahs();
    view.innerHTML = (data.lastRead ? `<a class="tile wide" style="margin-bottom:12px" href="#/surah/${data.lastRead.n}"><b>كمّل من ${esc(data.lastRead.name)}</b></a>` : "") +
      `<div class="list">${s.map((x) => `<a class="row" href="#/surah/${x.number}"><span class="num">${AR(x.number)}</span><span class="grow"><b>${esc(x.name)}</b><br><small>${AR(x.numberOfAyahs)} آية — ${x.revelationType === "Meccan" ? "مكية" : "مدنية"}</small></span></a>`).join("")}</div>`;
  } catch { view.innerHTML = '<p class="center">تعذر تحميل القائمة، اتأكد من الإنترنت.</p>'; }
}

async function surah(n) {
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try {
    const d = await api(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`);
    head(d.name, true);
    data.lastRead = { n: d.number, name: d.name }; save();
    const isB = (t) => t.startsWith("بِسْمِ ٱللَّهِ");
    const marked = new Set(data.bookmarks.map((b) => b.n + ":" + b.a));
    let ay = d.ayahs.map((a) => ({ ...a }));
    let bsm = "";
    if (d.number !== 1 && d.number !== 9 && ay[0] && isB(ay[0].text)) {
      ay[0].text = ay[0].text.replace(/^بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/, ""); bsm = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
    }
    view.innerHTML = (d.number !== 9 ? `<div class="bsm">${bsm || (d.number === 1 ? "" : "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")}</div>` : "") +
      `<div class="card ayah">${ay.map((a) => `${esc(a.text)} <span class="n ${marked.has(d.number + ":" + a.numberInSurah) ? "mk" : ""}" data-a="${a.numberInSurah}">${AR(a.numberInSurah)}</span>`).join(" ")}</div>
      <p class="center mut">دوس على رقم الآية لحفظها في المحفوظات. النص: المصحف العثماني (api.alquran.cloud).</p>`;
    view.querySelectorAll(".n").forEach((el) => (el.onclick = () => {
      const a = +el.dataset.a, k = d.number + ":" + a;
      const i = data.bookmarks.findIndex((b) => b.n + ":" + b.a === k);
      const txt = d.ayahs.find((x) => x.numberInSurah === a).text;
      if (i >= 0) { data.bookmarks.splice(i, 1); el.classList.remove("mk"); toast("اتشالت من المحفوظات"); }
      else { data.bookmarks.push({ n: d.number, a, name: d.name, text: txt }); el.classList.add("mk"); toast("اتحفظت"); }
      save();
    }));
  } catch { head("القرآن الكريم", true); view.innerHTML = '<p class="center">تعذر تحميل السورة.</p>'; }
}

function bookmarks() {
  head("المحفوظات", true);
  view.innerHTML = data.bookmarks.length
    ? `<div class="list">${data.bookmarks.map((b) => `<a class="card" href="#/surah/${b.n}" style="text-decoration:none;color:inherit"><div class="dhikr">${esc(b.text)}</div><div class="dhikr-src">${esc(b.name)}، آية ${AR(b.a)}</div></a>`).join("")}</div>`
    : '<p class="center mut">لسه مفيش آيات محفوظة. افتح أي سورة ودوس على رقم الآية.</p>';
}

function me() {
  head("حسابي", true);
  view.innerHTML = `<div class="card"><p><b>${esc(user.displayName || "بدون اسم")}</b><br><span dir="ltr" class="mut">${esc(user.email || "")}</span></p>
  <p class="mut">بياناتك (السبحة، آخر قراءة، المحفوظات) محفوظة في حسابك أنت بس.</p>
  <button class="btn" id="lo">تسجيل الخروج</button></div>`;
  $("#lo").onclick = () => signOut(auth);
}

/* ---------- Router ---------- */
function route() {
  if (!user) return;
  const h = location.hash.replace(/^#/, "") || "/";
  const [, r, id] = h.split("/");
  document.querySelectorAll(".bar a").forEach((a) => a.classList.toggle("on", a.dataset.r === (r || "home")));
  window.scrollTo(0, 0);
  if (!r) home();
  else if (r === "prayer") prayer();
  else if (r === "qibla") qibla();
  else if (r === "adhkar") adhkar();
  else if (r === "tasbih") tasbih();
  else if (r === "quran") quran();
  else if (r === "surah") surah(+id);
  else if (r === "bookmarks") bookmarks();
  else if (r === "me") me();
  else home();
}
window.addEventListener("hashchange", route);
setMode("login");
