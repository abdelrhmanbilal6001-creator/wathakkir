/* ==========================================================================
   دليل الخير — تطبيق إسلامي (مصحف، أذكار، صلاة، قبلة، سبحة، رقية، ختمة، مكتبة)
   يعمل داخل المتصفح وعلى أندرويد عبر جسر DalilNative.
   ========================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const AR = (n) => String(n).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const N = window.DalilNative || null;
const APP_VER = (N && N.version) ? (parseInt(N.version(), 10) || 20) : 20;
const VN = "2.21";
const NT = "https://ntfy.sh/dalilalkhair-99bc15d079acf06d936f55408e12";
const VURL = "https://abdelrhmanbilal6001-creator.github.io/wathakkir/version.json";
const DEFAULT_CITY = { name: "الزقازيق، الشرقية", lat: 30.5877, lon: 31.502 };

/* ------------------------------ storage ------------------------------ */
const K = (k) => "dk." + k;
function ls(k, d) { try { const v = localStorage.getItem(K(k)); return v == null ? d : JSON.parse(v); } catch { return d; } }
function lsSet(k, v) { try { localStorage.setItem(K(k), JSON.stringify(v)); } catch {} }
let S = {
  night: ls("night", false),
  adhan: ls("adhan", { on: true, voice: "emadi", fajr: true, remind: false }),
  city: ls("city", null),
  gps: ls("gps", null),
  lastRead: ls("lastRead", null),
  bookmarks: ls("bookmarks", []),
  tasbih: ls("tasbih", null),
  khatma: ls("khatma", { parts: {}, round: 1 }),
  ward: ls("ward", { days: 60, start: "", done: {}, on: false, at: "20:00" }),
  cont: ls("cont", true),
  font: ls("font", 0),
  adminCode: ls("adminCode", null),
  feedback: ls("feedback", []),
  player: ls("player", { rid: "badr-turki", surah: 1 }),
  downloads: ls("downloads", {}),
  lastPage: ls("lastPage", null),
  mfont: ls("mfont", 0),
  pmode: ls("pmode", "mushaf"),
  seenUpdates: ls("seenUpdates", null),
};
function save(k) { lsSet(k, S[k]); }

/* ------------------------------ utils ------------------------------ */
let toastT;
function toast(t) { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (e.hidden = true), 2400); }
function norm(s) { return String(s || "").replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim(); }
function today() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function dayIndex() { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); }
function hijri(d = new Date()) {
  try { return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric", weekday: "long" }).format(d).replace("،", ""); }
  catch { return ""; }
}
function hm12(t) {
  if (!t) return "--";
  const [h, m] = t.split(":").map(Number);
  const p = h < 12 ? "ص" : "م";
  let hh = h % 12; if (hh === 0) hh = 12;
  return `${AR(hh)}:${AR(String(m).padStart(2, "0"))} ${p}`;
}
function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return [h, m, s].map((x) => String(x).padStart(2, "0")).join(":");
}
function durText(min) { const h = Math.floor(min / 60), m = Math.round(min % 60); return (h ? AR(h) + " ساعة " : "") + (m ? (h ? "و " : "") + AR(m) + " دقيقة" : (h ? "" : "أقل من دقيقة")); }
function share(text) {
  if (N && N.share) { try { N.share(text); return; } catch {} }
  if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
  navigator.clipboard?.writeText(text).then(() => toast("تم نسخ النص")).catch(() => toast("تعذّر النسخ"));
}


/* -------------------- مشاركة الآية كصورة + الورد + النسخ الاحتياطي -------------------- */
function todayStr() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function wrapText(x, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = []; let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
async function ayahPng(sn, a) {
  const q = await load("quran");
  const s = q[sn - 1], ay = s.ayahs[a - 1];
  const txt = String(ay.t).replace(/^\ufeff/, "").trim();
  try { await document.fonts.load("40px AmiriQuran"); await document.fonts.load("600 28px Cairo"); await document.fonts.load("28px ArefRuqaa"); } catch (e) {}
  const W = 1080, H = 1350;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#0A3A2C"); g.addColorStop(.5, "#10553F"); g.addColorStop(1, "#072B24");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = "rgba(233,245,238,.26)"; x.lineWidth = 2.5; x.strokeRect(46, 46, W - 92, H - 92);
  x.strokeStyle = "rgba(233,245,238,.14)"; x.lineWidth = 1.2; x.strokeRect(64, 64, W - 128, H - 128);
  x.textAlign = "center"; x.direction = "rtl";
  x.fillStyle = "rgba(233,245,238,.6)"; x.font = "28px ArefRuqaa";
  x.fillText("دليل الخير", W / 2, 130);
  const maxW = W - 200;
  let size = 48, lines = [];
  for (;;) {
    x.font = size + "px AmiriQuran";
    lines = wrapText(x, txt, maxW);
    if (lines.length * size * 1.95 <= H - 560 || size <= 24) break;
    size -= 2;
  }
  const lh = size * 1.95, blockH = lines.length * lh;
  let y = (H - blockH) / 2 + lh * 0.32 + 26;
  x.fillStyle = "#F6FBF8"; x.font = size + "px AmiriQuran";
  for (const l of lines) { x.fillText(l, W / 2, y); y += lh; }
  const label = "سورة " + s.name.replace(/^سورة\s*/, "") + " · الآية " + AR(a);
  x.font = "600 26px Cairo";
  const bw = x.measureText(label).width + 64, bh = 62, bx = (W - bw) / 2, by = H - 296;
  x.fillStyle = "rgba(233,245,238,.12)"; roundRect(x, bx, by, bw, bh, 31); x.fill();
  x.strokeStyle = "rgba(233,245,238,.3)"; x.lineWidth = 1.4; roundRect(x, bx, by, bw, bh, 31); x.stroke();
  x.fillStyle = "#DFF3E8"; x.fillText(label, W / 2, by + 41);
  x.fillStyle = "rgba(233,245,238,.3)"; x.fillRect(W / 2 - 40, H - 214, 80, 2);
  x.font = "22px Cairo"; x.fillStyle = "rgba(233,245,238,.55)";
  x.fillText("قرآن كريم — من تطبيق دليل الخير", W / 2, H - 166);
  return c.toDataURL("image/png");
}
async function shareAyahSheet(sn, a) {
  openSheet("مشاركة الآية", `<div class="hint" style="margin:0">جارٍ تجهيز الصورة...</div>`);
  let url = "";
  try { url = await ayahPng(sn, a); } catch (e) { openSheet("مشاركة الآية", `<div class="empty">تعذّر تجهيز الصورة</div>`); return; }
  openSheet("مشاركة الآية", `<img src="${url}" alt="آية" style="width:100%;border-radius:16px;display:block" />
    <div style="display:flex;gap:10px;margin-top:12px">
      <button class="btn" id="shGo" style="flex:1">${ICON.share} مشاركة</button>
      <button class="btn ghost" id="shCopy" style="flex:1">نسخ النص</button>
    </div>`);
  $("#shGo").onclick = () => {
    const b64 = url.split(",")[1];
    if (N && N.shareImage) { try { N.shareImage(b64); toast("اختار التطبيق اللي هتبعت عليه"); closeSheet(); return; } catch (e) {} }
    const a2 = document.createElement("a"); a2.href = url; a2.download = "ayah.png"; a2.click();
  };
  $("#shCopy").onclick = async () => {
    const q = await load("quran"); const s = q[sn - 1]; const ay = s.ayahs[a - 1];
    const t = String(ay.t).replace(/^\ufeff/, "").trim();
    try { await navigator.clipboard.writeText(t + "\n\n(سورة " + s.name.replace(/^سورة\s*/, "") + ": " + AR(a) + ")"); toast("تم نسخ الآية"); } catch (e) { toast("تعذّر النسخ"); }
  };
}
function wardInfo() {
  const w = S.ward || {};
  const days = w.days || 60;
  const start = w.start || todayStr();
  const ppd = 604 / days;
  const d0 = new Date(start + "T00:00:00");
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const idx = Math.floor((now.getTime() - d0.getTime()) / 86400000);
  const doneDays = Object.keys(w.done || {}).filter((k) => w.done[k]).length;
  if (idx < 0) return { days, ppd, idx, from: 1, to: Math.max(1, Math.floor(ppd)), pages: Math.max(1, Math.floor(ppd)), doneDays, finished: false };
  if (idx >= days) return { days, ppd, idx, from: 0, to: 0, pages: 0, doneDays, finished: true };
  const from = Math.floor(idx * ppd) + 1;
  const to = Math.min(604, Math.floor((idx + 1) * ppd));
  return { days, ppd, idx, from, to, pages: to - from + 1, doneDays, finished: false };
}
function exportBackup() {
  const data = { app: "dalil-alkhair", v: 1, t: Date.now(), bookmarks: S.bookmarks, lastPage: S.lastPage, lastRead: S.lastRead, khatma: S.khatma, ward: S.ward };
  return "DK1." + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}
function importBackup(str) {
  const t = String(str || "").trim().replace(/\s+/g, "");
  if (!t.startsWith("DK1.")) throw new Error("bad");
  const d = JSON.parse(decodeURIComponent(escape(atob(t.slice(4)))));
  if (d.app !== "dalil-alkhair") throw new Error("bad");
  if (Array.isArray(d.bookmarks)) { S.bookmarks = d.bookmarks; save("bookmarks"); }
  if (typeof d.lastPage === "number") { S.lastPage = d.lastPage; save("lastPage"); }
  if (d.lastRead) { S.lastRead = d.lastRead; save("lastRead"); }
  if (d.khatma) { S.khatma = d.khatma; save("khatma"); }
  if (d.ward) { S.ward = d.ward; save("ward"); }
  return d;
}

/* ------------------------------ data ------------------------------ */
const cache = {};
async function load(name) {
  if (cache[name]) return cache[name];
  const r = await fetch("data/" + name + ".json", { cache: "no-cache" });
  if (!r.ok) throw new Error("data " + name);
  cache[name] = await r.json();
  return cache[name];
}

/* ------------------------------ icons ------------------------------ */
const ICON = {
  adhkar: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 34c0-6 4-9 8-9s7 3 7 9" stroke="#9CC7B7"/><path d="M27 34c0-6 4-9 8-9 3 0 6 2 7 6" stroke="#12805E"/><path d="M24 9a6 6 0 1 0 6 6 5 5 0 0 0-2-4"/><path d="M33 11l1.2 2.6 2.8.3-2 1.9.6 2.8-2.6-1.4-2.6 1.4.6-2.8-2-1.9 2.8-.3z" stroke="#12805E"/></svg>`,
  reciters: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 28v-4a14 14 0 0 1 28 0v4"/><rect x="6" y="26" width="8" height="12" rx="3.5"/><rect x="34" y="26" width="8" height="12" rx="3.5"/></svg>`,
  mushaf: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 14l16-7 16 7-16 7-16-7z"/><path d="M8 24l16 7 16-7"/><path d="M8 33l16 7 16-7"/></svg>`,
  qibla: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="16" fill="#BBD9CC" stroke="none"/><path d="M31 17l-5 9-9 5 5-9z" fill="#12805E" stroke="none"/></svg>`,
  tasbeeh: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="12" r="4"/><path d="M11 20c0 10 5 16 13 16s13-6 13-16" stroke="#9CC7B7"/><path d="M13 30c3-4 7-6 11-6s8 2 11 6" stroke="#12805E"/><circle cx="24" cy="38" r="4"/></svg>`,
  ruqyah: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10h16l8 8v20a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2z" fill="#CFE5DB" stroke="#12805E"/><path d="M28 10v9h9"/><circle cx="34" cy="33" r="6" fill="#12805E" stroke="none"/><path d="M32 33v-3m4 3v-3" stroke="#fff" stroke-width="1.6"/></svg>`,
  khatma: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M24 14c-3-3-8-4-13-3v24c5-1 10 0 13 3 3-3 8-4 13-3V11c-5-1-10 0-13 3z" fill="#CFE5DB"/><path d="M24 14v24"/></svg>`,
  prayer: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M24 10c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7z" fill="#9CC7B7" stroke="none"/><path d="M10 38V28c0-2 1-3 3-4l6-3v17" fill="#CFE5DB"/><path d="M38 38V26c0-2-1-3-3-4l-3-2"/><path d="M17 38v-6a7 7 0 0 1 14 0v6" fill="#CFE5DB"/><path d="M8 38h32"/></svg>`,
  library: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="12" width="12" height="24" rx="4" fill="#CFE5DB"/><rect x="24" y="8" width="12" height="28" rx="4" fill="#9CC7B7"/></svg>`,
  admin: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M24 6l14 5v12c0 9-6 15-14 19-8-4-14-10-14-19V11l14-5z" fill="#CFE5DB"/><path d="M24 17l2.3 4.7 5.2.7-3.8 3.6.9 5.1-4.6-2.5-4.6 2.5.9-5.1-3.8-3.6 5.2-.7z" fill="#12805E" stroke="none"/></svg>`,
  tafsir: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 12h12a5 5 0 0 1 5 5v22a4 4 0 0 0-4-4H11z" fill="#CFE5DB"/><path d="M37 12H25a5 5 0 0 0-5 5v22a4 4 0 0 1 4-4h13z" fill="#9CC7B7"/><path d="M30 20v9M25.5 24.5h9" stroke="#12805E"/></svg>`,
  prophets: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10h16a6 6 0 0 1 6 6v22H18a6 6 0 0 1-6-6V10z" fill="#CFE5DB"/><path d="M12 10v22a6 6 0 0 0 6 6"/><path d="M20 18h8M20 24h8"/></svg>`,
  updates: `<svg viewBox="0 0 48 48" fill="none" stroke="#12805E" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="15" fill="#CFE5DB"/><path d="M24 15v10l6 4"/><path d="M24 8v3M24 37v3M8 24h3M37 24h3"/></svg>`,
  bell: `<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>`,
  search: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>`,
  cal: `<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>`,
  clock: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
  pin: `<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>`,
  share: `<svg viewBox="0 0 24 24"><circle cx="18" cy="5.5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.4 10.7l7.2-3.9M8.4 13.3l7.2 3.9"/></svg>`,
  chev: `<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>`,
  left: `<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>`,
  right: `<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>`,
  bookmark: `<svg viewBox="0 0 24 24"><path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/></svg>`,
  moon: `<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>`,
  sun: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/></svg>`,
  sunrise: `<svg viewBox="0 0 24 24"><path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M12 3v4M5 7l1.6 1.6M19 7l-1.6 1.6"/></svg>`,
  sunset: `<svg viewBox="0 0 24 24"><path d="M3 18h18M6.5 18a5.5 5.5 0 0 1 11 0"/><path d="M12 9V3M5 13l1.6-1.6M19 13l-1.6-1.6"/></svg>`,
  moonStars: `<svg viewBox="0 0 24 24"><path d="M19 15.5A7 7 0 0 1 10 6a7 7 0 1 0 9 9.5z"/><path d="M17 4l.8 1.7 1.7.8-1.7.8L17 9l-.8-1.7-1.7-.8 1.7-.8z"/></svg>`,
  play: `<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>`,
  prev: `<svg viewBox="0 0 24 24"><path d="M18 6v12L9 12z"/><path d="M6 5v14"/></svg>`,
  next: `<svg viewBox="0 0 24 24"><path d="M6 6v12l9-6z"/><path d="M18 5v14"/></svg>`,
  repeat: `<svg viewBox="0 0 24 24"><path d="M4 9a5 5 0 0 1 5-5h7l-2.5-2.5M20 15a5 5 0 0 1-5 5H8l2.5 2.5"/><path d="M16 4l-2.5 2.5M8 20l2.5-2.5"/></svg>`,
  vol: `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8.5a5 5 0 0 1 0 7"/></svg>`,
  mute: `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9.5l4 5M21 9.5l-4 5"/></svg>`,
  dl: `<svg viewBox="0 0 24 24"><path d="M12 4v10m0 0l4-4m-4 4l-4-4"/><path d="M5 17.5v1A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-1"/></svg>`,
  trash: `<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>`,
};

/* ------------------------------ shell ------------------------------ */
const view = $("#view");
function head(title, back = true, showBar = true) {
  $("#top").style.display = showBar ? "flex" : "none";
  $("#topTitle").textContent = title;
  $("#backBtn").hidden = !back;
  document.title = title === "دليل الخير" ? "دليل الخير" : title + " — دليل الخير";
}
$("#backBtn").onclick = () => (history.length > 1 ? history.back() : (location.hash = "#/"));

let current = "home";
function navMark(r) {
  current = r;
  $$("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.r === r));
  $("#nav").style.display = r === "reader" || r === "player" ? "none" : "flex";
}
function scrollTop() { window.scrollTo({ top: 0 }); }

/* ------------------------------ router ------------------------------ */
const ROUTES = [
  [/^\/?$/, () => homeView(), "home"],
  [/^\/quran$/, (m) => quranView(), "quran"],
  [/^\/quran\/(\d+)$/, (m) => readerView(+m[1]), "reader"],
  [/^\/quran\/p\/(\d+)$/, (m) => pageView(+m[1], "mushaf"), "reader"],
  [/^\/quran\/p\/(\d+)\/tafsir$/, (m) => pageView(+m[1], "tafsir"), "reader"],
  [/^\/quran\/p\/(\d+)\/mushaf$/, (m) => pageView(+m[1], "mushaf"), "reader"],
  [/^\/prophets$/, () => prophetsView(), "home"],
  [/^\/prophets\/([\w-]+)$/, (m) => prophetView(m[1]), "home"],
  [/^\/updates$/, () => updatesView(), "menu"],
  [/^\/reciters$/, () => recitersView(), "quran"],
  [/^\/reciters\/([\w-]+)$/, (m) => reciterView(m[1]), "quran"],
  [/^\/player\/([\w-]+)\/(\d+)$/, (m) => playerView(m[1], +m[2]), "player"],
  [/^\/prayer$/, () => prayerView(), "prayer"],
  [/^\/library$/, () => libraryView(), "library"],
  [/^\/library\/([\w-]+)$/, (m) => bookView(m[1]), "library"],
  [/^\/adhkar$/, () => adhkarView(), "home"],
  [/^\/adhkar\/me$/, () => adhkarMe("sabah"), "home"],
  [/^\/adhkar\/me\/(sabah|masaa)$/, (m) => adhkarMe(m[1]), "home"],
  [/^\/adhkar\/(\d+)$/, (m) => adhkarItem(+m[1]), "home"],
  [/^\/tasbeeh$/, () => tasbeehView(), "home"],
  [/^\/tasbeeh\/([\w-]+)$/, (m) => tasbeehRun(m[1]), "home"],
  [/^\/qibla$/, () => qiblaView(), "home"],
  [/^\/ruqyah$/, () => ruqyahView(), "home"],
  [/^\/khatma$/, () => khatmaView(), "home"],
  [/^\/stories$/, () => storiesView(), "home"],
  [/^\/stories\/([\w-]+)$/, (m) => storyView(m[1]), "home"],
  [/^\/menu$/, () => menuView(), "menu"],
  [/^\/bookmark$/, () => bookmarkGo(), "home"],
  [/^\/dev$/, () => devView(), "menu"],
  [/^\/contact$/, () => contactView(), "menu"],
  [/^\/feedback$/, () => feedbackView(), "menu"],
  [/^\/admin$/, () => adminView(), "menu"],
];
function freeHeavy(hash) {
  try {
    if (!/tafsir/.test(hash || "")) {
      tafData = null;
      delete cache.tafsir;
    }
    if (window.__bookRelease) { try { window.__bookRelease(); } catch (e) {} window.__bookRelease = null; }
  } catch (e) {}
}
function route() {
  clearInterval(window.__tick);
  if (window.__qiblaOff) { try { window.__qiblaOff(); } catch {} window.__qiblaOff = null; }
  window.onscroll = null;
  const h = (location.hash || "#/").slice(1).split("?")[0];
  freeHeavy(h);
  for (const [re, fn, nav] of ROUTES) {
    const m = h.match(re);
    if (m) { navMark(nav); try { fn(m); } catch (e) { view.innerHTML = `<div class="empty">حدث خطأ في العرض</div>`; console.error(e); } scrollTop(); return; }
  }
  location.hash = "#/";
}
window.addEventListener("hashchange", route);

/* ------------------------------ prayer times ------------------------------ */
const PRAYERS = [["Fajr", "الفجر", "moon"], ["Sunrise", "الشروق", "sunrise"], ["Dhuhr", "الظهر", "sun"], ["Asr", "العصر", "sun"], ["Maghrib", "المغرب", "sunset"], ["Isha", "العشاء", "moonStars"]];
const METHODS = { 5: "الهيئة المصرية العامة للمساحة", 4: "أم القرى", 3: "رابطة العالم الإسلامي", 2: "ISNA", 13: "الشؤون الدينية التركية" };
let timesCache = null;

function place() { return S.gps || S.city || DEFAULT_CITY; }

async function getTimes() {
  const p = place(), key = today() + "|" + p.lat.toFixed(3) + "|" + p.lon.toFixed(3);
  if (timesCache && timesCache.key === key) return timesCache.data;
  if (N && N.getTimes) {
    try {
      const d = JSON.parse(N.getTimes(JSON.stringify({ lat: p.lat, lon: p.lon, method: 5 })));
      if (d && d.times) { timesCache = { key, data: d }; return d; }
    } catch (e) { console.warn("native times", e); }
  }
  const c = ls("times", null);
  if (c && c.key === key) { timesCache = c; return c.data; }
  try {
    const r = await fetch(`https://api.aladhan.com/v1/timings/${Math.floor(Date.now() / 1000)}?latitude=${p.lat}&longitude=${p.lon}&method=5`);
    const j = await r.json();
    const t = j.data.timings;
    const data = { times: { Fajr: t.Fajr, Sunrise: t.Sunrise, Dhuhr: t.Dhuhr, Asr: t.Asr, Maghrib: t.Maghrib, Isha: t.Isha }, hijri: j.data.date.hijri };
    timesCache = { key, data }; lsSet("times", timesCache);
    return data;
  } catch {
    return null;
  }
}
function minutesOf(t) { const [h, m] = String(t).slice(0, 5).split(":").map(Number); return h * 60 + m; }
function nextPrayer(data) {
  if (!data) return null;
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  for (const [k, ar] of PRAYERS) {
    if (k === "Sunrise") continue;
    const m = minutesOf(data.times[k]);
    if (m > cur) return { k, ar, in: m - cur };
  }
  const m = minutesOf(data.times.Fajr) + 1440;
  return { k: "Fajr", ar: "الفجر", in: m - cur };
}
function currentPrayer(data) {
  if (!data) return null;
  const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  let last = null;
  for (const [k] of PRAYERS) { if (k === "Sunrise") continue; if (minutesOf(data.times[k]) <= cur) last = k; }
  return last || "Isha";
}
function syncNative() {
  if (!N || !N.setConfig) return;
  const p = place();
  try { N.setConfig(JSON.stringify({ lat: p.lat, lon: p.lon, method: 5, on: !!S.adhan.on, voice: S.adhan.voice, fajr: S.adhan.fajr !== false, remind: !!S.adhan.remind, place: p.name || "", wardOn: !!(S.ward && S.ward.on), wardAt: (S.ward && S.ward.at) || "20:00" })); } catch (e) { console.warn(e); }
}

/* ------------------------------ home ------------------------------ */
const AYAHS = [[2, 152], [2, 186], [2, 255], [2, 286], [3, 139], [3, 173], [6, 17], [7, 205], [9, 40], [9, 51], [10, 62], [11, 88], [13, 28], [14, 7], [16, 97], [17, 82], [18, 10], [20, 114], [21, 87], [24, 35], [25, 74], [29, 69], [33, 3], [39, 53], [40, 60], [41, 30], [50, 16], [55, 13], [57, 4], [59, 19], [65, 3], [67, 2], [73, 8], [94, 5], [103, 3], [112, 2]];
const DHIKR = [
  { t: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ", s: "كلمتان خفيفتان على اللسان، ثقيلتان في الميزان" },
  { t: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ", s: "كانت له عدل عشر رقاب، وكُتبت له مئة حسنة" },
  { t: "أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ", s: "من لزم الاستغفار جعل الله له من كل ضيق مخرجًا" },
  { t: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ", s: "كنز من كنوز الجنة" },
  { t: "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ", s: "أحبُّ الكلام إلى الله" },
  { t: "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ", s: "من صلى عليّ صلاة صلى الله عليه بها عشرًا" },
  { t: "حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ", s: "من قالها كفاه الله ما أهمّه" },
  { t: "رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الْغَفُورُ", s: "كان النبي ﷺ يقولها في المجلس مئة مرة" },
];

async function ayahOfDay() {
  const [s, a] = AYAHS[dayIndex() % AYAHS.length];
  const q = await load("quran");
  const surah = q[s - 1];
  const ay = surah.ayahs[a - 1];
  return { s, a, name: surah.name, text: ay ? ay.t : "" };
}

async function homeView() {
  head("دليل الخير", false, false);
  setTimeout(updateCard, 60);
  setTimeout(() => bindAdminLongPress(), 30);
  const [names, t] = await Promise.all([load("names").catch(() => []), getTimes()]);
  const np = nextPrayer(t);
  const ay = await ayahOfDay().catch(() => null);
  const nm = names[dayIndex() % (names.length || 1)] || null;
  const dh = DHIKR[dayIndex() % DHIKR.length];
  const lr = S.lastRead;
  const tiles = [
    ["adhkar", "الأذكار", "#/adhkar"], ["reciters", "القراء", "#/reciters"], ["mushaf", "المصحف", "#/quran"],
    ["tafsir", "المصحف المفسر", "#/quran/p/" + (S.lastPage || 1) + "/tafsir"],
    ["qibla", "القبلة", "#/qibla"], ["tasbeeh", "السبحة", "#/tasbeeh"], ["ruqyah", "الرقية", "#/ruqyah"],
    ["khatma", "الختمة", "#/khatma"], ["prayer", "الصلاة", "#/prayer"], ["library", "المكتبة", "#/library"],
    ["prophets", "قصص الأنبياء", "#/prophets"], ["updates", "التحديثات", "#/updates"],
  ];
  view.innerHTML = `
  <div id="updBox"></div>
  <div class="hh" id="hhLogo">
    <div class="txt">
      <div class="hi">مرحبًا بعودتك</div>
      <div class="sub">اكتشف روعة الإسلام معنا !</div>
    </div>
    <div class="acts">
      <button class="ic" id="bell" aria-label="التنبيهات">${ICON.bell}</button>
      <button class="ic" id="qsearch" aria-label="بحث">${ICON.search}</button>
    </div>
  </div>
  <div class="meta-row"><span>${esc(hijri())}</span>${ICON.cal}</div>
  <div class="meta-row"><span>${np ? "صلاة " + np.ar + " بعد " + durText(np.in) : "جارٍ حساب المواقيت..."}</span>${ICON.clock}</div>
  <a class="cont" href="${S.lastPage ? `#/quran/p/${S.lastPage}` : (lr ? `#/quran/${lr.s}` : "#/quran")}">
    <div class="art"><svg viewBox="0 0 200 160" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M40 40c30-14 60-14 90 0M40 40v70c30-14 60-14 90 0V40" opacity=".9"/><path d="M52 52c20-8 40-8 60 0M52 64c20-8 40-8 60 0" opacity=".5"/><circle cx="150" cy="90" r="26" opacity=".5"/></svg></div>
    <div class="c-t">القراءة من حيث توقفت...</div>
    <div class="c-s">${S.lastPage ? "توقفت عند صفحة " + AR(S.lastPage) : (lr ? "توقفت عند سورة " + esc(lr.name || "") : "ابدأ رحلتك مع القرآن الكريم")}</div>
    <div class="c-p">${lr ? "الآية " + AR(lr.a) : "المصحف الشريف"}</div>
    <div class="btn-w">${lr ? "متابعة" : "ابدأ القراءة"}</div>
  </a>
  <div class="sec-title">أنوار الإيمان بين يديك</div>
  <div class="grid">
    ${tiles.map(([ic, lb, href]) => { const nw = ic === "updates" && S.seenUpdates !== VN; return `<a class="tile${nw ? " hasnew" : ""}" href="${href}"><span class="art">${ICON[ic]}${nw ? '<span class="dot"></span>' : ""}</span><b>${lb}</b>${nw ? '<span class="tnew">جديد</span>' : ""}</a>`; }).join("")}
  </div>
  ${ay ? `<div class="ayah-card" style="margin-top:20px">
    <div class="ac-top"><span>آية اليوم</span><b>سورة ${esc(ay.name)} (${AR(ay.s)})</b></div>
    <div class="ayah-txt">${esc(ay.text)}</div>
    <button class="btn ghost" id="shareAyah">${ICON.share} مشاركة</button>
  </div>` : ""}
  ${nm ? `<div class="name-card" style="margin-top:14px">
    <div class="lb">اسم من أسماء الله الحسنى</div>
    <div class="nm">${esc(nm.n)}</div>
    <div class="mn">${esc(nm.m)}</div>
  </div>` : ""}
  <div class="dhikr-card" style="margin-top:14px">
    <div class="dl">ذكر اليوم</div>
    <div class="dt">${esc(dh.t)}</div>
    <div class="dl" style="margin:8px 0 0">${esc(dh.s)}</div>
  </div>
  <div class="hint">دليل الخير — صدقة جارية</div>`;
  $("#shareAyah") && ($("#shareAyah").onclick = () => ay && share(`${ay.text}\n\nسورة ${ay.name} — آية ${AR(ay.a)}\n\nمن تطبيق دليل الخير`));
  $("#bell").onclick = () => notifSheet();
  $("#qsearch").onclick = () => searchSheet();
  syncNative();
}

/* ------------------------------ mushaf list ------------------------------ */
let qtab = "surahs";
async function quranView() {
  head("القرآن الكريم", false);
  const idx = await load("index");
  const q = $("#qsearchBox");
  view.innerHTML = `
  <div class="search"><input id="qs" type="search" placeholder="أدخل اسم السورة أو الآية" /><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg></div>
  <div class="tabs">
    <button class="tab ${qtab === "surahs" ? "on" : ""}" data-t="surahs">السور</button>
    <button class="tab ${qtab === "juz" ? "on" : ""}" data-t="juz">الأجزاء</button>
    <button class="tab ${qtab === "hizb" ? "on" : ""}" data-t="hizb">الأحزاب</button>
    <button class="tab ${qtab === "pages" ? "on" : ""}" data-t="pages">الصفحات</button>
  </div>
  <div id="qbody"></div>`;
  $$(".tab").forEach((b) => (b.onclick = () => { qtab = b.dataset.t; $$(".tab").forEach((x) => x.classList.toggle("on", x === b)); paintQ(); }));
  function paintQ(filter = "") {
    const body = $("#qbody");
    if (qtab === "surahs") {
      const f = norm(filter);
      const list = idx.surahs.filter((s) => !f || norm(s.name).includes(f) || norm(s.en).includes(f) || String(s.n) === f);
      body.innerHTML = list.map((s) => `<a class="sura" href="#/quran/${s.n}">
        <span class="ros"><svg viewBox="0 0 44 44"><path d="M22 3l4.3 3.1 5.2-.9 2 4.9 4.6 2.6-1.2 5.1 2.2 4.8-3.8 3.6-.4 5.3-5.2.8-2.8 4.5-5.1-1.4-5.1 1.4-2.8-4.5-5.2-.8-.4-5.3L3.9 22l2.2-4.8-1.2-5.1 4.6-2.6 2-4.9 5.2.9z"/></svg><b>${AR(s.n)}</b></span>
        <span class="grow"><span class="nm">سُورَةُ ${esc(s.name.replace(/^سورة\s*/, ""))}</span><span class="mt">${s.type} · ${AR(s.count)} آيات</span></span></a>`).join("") || `<div class="empty">لا توجد سورة بهذا الاسم</div>`;
    } else if (qtab === "pages") {
      body.innerHTML = `<div class="gridnum">${idx.pages.map((p) => `<a href="#/quran/p/${p.n}" data-p="${p.n}">${AR(p.n)}<small>${esc(idx.surahs[p.s - 1].name.replace(/^سورة\s*/, ""))}</small></a>`).join("")}</div>`;
    } else {
      const arr = qtab === "juz" ? idx.juzs : idx.hizbs;
      body.innerHTML = arr.map((x) => `<a class="row" href="#/quran/p/${x.p}">
        <span class="chev">${ICON.bookmark}</span>
        <span class="grow"><span class="t">${qtab === "juz" ? "الجزء " + AR(x.n) : "الحزب " + AR(x.n)}</span>
        <span class="s">يبدأ من سورة ${esc(idx.surahs[x.s - 1].name.replace(/^سورة\s*/, ""))} — الآية ${AR(x.a)} · صفحة ${AR(x.p)}</span></span></a>`).join("");
    }
  }
  paintQ();
  const inp = $("#qs");
  inp.oninput = () => { if (qtab !== "surahs") { qtab = "surahs"; $$(".tab").forEach((x) => x.classList.toggle("on", x.dataset.t === "surahs")); } paintQ(inp.value); };
  if (qtab === "pages") { $$("#qbody a[data-p]").forEach((a) => (a.onclick = () => { location.hash = "#/quran/p/" + a.dataset.p; })); }
}

/* ------------------------------ reader ------------------------------ */
let readerFont = S.font;
async function readerView(sn) {
  const q = await load("quran");
  const s = q[sn - 1];
  if (!s) { location.hash = "#/quran"; return; }
  const bm = S.bookmarks.find((b) => b.s === sn);
  const rec = S.player.rid;
  view.innerHTML = `
  <div class="hint" style="margin:0 0 10px">اضغط على أي آية لمشاركتها كصورة</div>
  <div class="reader">
    ${sn !== 1 && sn !== 9 ? `<div class="bism">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>` : ""}
    ${s.ayahs.map((a) => `<span class="ayah" data-a="${a.n}" id="a${a.n}">${esc(a.t)}<span class="num">${AR(a.n)}</span> </span>`).join(" ")}
  </div>
  <div style="height:60px"></div>
  <div class="reader-bar">
    <button id="rbPlay" aria-label="تشغيل">${ICON.play}</button>
    <button id="rbBm" aria-label="علامة">${ICON.bookmark}</button>
    <div class="grow">${esc(s.name)} · صفحة ${AR(s.ayahs[0].p)}</div>
    <button id="rbA" aria-label="تكبير">+</button>
    <button id="rbS" aria-label="تصغير">−</button>
  </div>`;
  head("القرآن الكريم", true);
  navMark("reader");
  const applyFont = () => { $$(".ayah").forEach((e) => (e.style.fontSize = 24 + readerFont * 3 + "px")); };
  applyFont();
  $$(".reader .ayah").forEach((e) => (e.onclick = () => shareAyahSheet(sn, +e.dataset.a)));
  $("#rbA").onclick = () => { readerFont = Math.min(6, readerFont + 1); S.font = readerFont; save("font"); applyFont(); };
  $("#rbS").onclick = () => { readerFont = Math.max(-3, readerFont - 1); S.font = readerFont; save("font"); applyFont(); };
  $("#rbPlay").onclick = () => { location.hash = `#/player/${rec}/${sn}`; };
  $("#rbBm").onclick = () => {
    const at = visibleAyah();
    if (bm) { S.bookmarks = S.bookmarks.filter((b) => b.s !== sn); toast("تم حذف العلامة من هذه السورة"); }
    else { S.bookmarks.push({ s: sn, a: at, name: s.name, t: Date.now() }); toast("تم وضع علامة عند الآية " + AR(at)); }
    save("bookmarks"); route();
  };
  S.lastRead = { s: sn, a: 1, name: s.name };
  save("lastRead");
  let t;
  window.onscroll = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const at = visibleAyah();
      S.lastRead = { s: sn, a: at, name: s.name }; save("lastRead");
      $("#rbPlay") && ($(".reader-bar .grow").textContent = `${s.name} · صفحة ${AR(pageOf(s, at))}`);
    }, 400);
  };
}
function pageOf(s, a) { const ay = s.ayahs.find((x) => x.n === a); return ay ? ay.p : s.ayahs[0].p; }
function visibleAyah() {
  const els = $$(".ayah");
  let best = els[0], bestD = 1e9;
  for (const e of els) { const d = Math.abs(e.getBoundingClientRect().top - 120); if (d < bestD) { bestD = d; best = e; } }
  return best ? +best.dataset.a : 1;
}
async function bookmarkGo() {
  const b = S.bookmarks[0];
  if (!b) { toast("لا توجد علامة محفوظة بعد"); setTimeout(() => (location.hash = "#/quran"), 700); return; }
  location.hash = `#/quran/${b.s}`;
  setTimeout(() => { const el = $("#a" + b.a); if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("on"); } }, 500);
}

/* ------------------------------ search / notifications sheets ------------------------------ */
/* الدخول لخانة المشرف: ضغطة طويلة ٥ ثواني على عنوان الرئيسية فقط */
function bindAdminLongPress() {
  const el = document.getElementById("hhLogo");
  if (!el || el.dataset.lp) return;
  el.dataset.lp = "1";
  let t = null;
  const stop = () => { if (t) { clearTimeout(t); t = null; } };
  const start = () => {
    stop();
    t = setTimeout(() => {
      t = null;
      try { if (N && N.vibrate) N.vibrate(35); } catch (e) {}
      location.hash = "#/admin";
    }, 5000);
  };
  el.addEventListener("touchstart", start, { passive: true });
  el.addEventListener("touchend", stop);
  el.addEventListener("touchcancel", stop);
  el.addEventListener("touchmove", stop, { passive: true });
  el.addEventListener("mousedown", start);
  el.addEventListener("mouseup", stop);
  el.addEventListener("mouseleave", stop);
}

function openSheet(title, html) {
  $("#sheetBody").innerHTML = `<h3>${title}</h3>${html}`;
  $("#sheetWrap").hidden = false;
}
function closeSheet() { $("#sheetWrap").hidden = true; }
$("#sheetWrap").addEventListener("click", (e) => { if (e.target.closest(".sheet-bg")) closeSheet(); });

async function searchSheet() {
  openSheet("بحث", `<div class="search" style="margin:0 0 10px"><input id="gs" placeholder="سورة، ذكر، قصة..." /></div><div id="gres"></div>`);
  const [idx, adh, st] = await Promise.all([load("index"), load("adhkar").catch(() => []), load("stories").catch(() => [])]);
  const box = $("#gres");
  const paint = (f) => {
    const nf = norm(f);
    if (!nf) { box.innerHTML = `<div class="hint">اكتب كلمة للبحث في السور والأذكار والقصص</div>`; return; }
    const su = idx.surahs.filter((s) => norm(s.name).includes(nf)).slice(0, 6).map((s) => `<a class="row" href="#/quran/${s.n}" onclick="document.getElementById('sheetWrap').hidden=true"><span class="grow"><span class="t">سورة ${esc(s.name)}</span><span class="s">${s.type} · ${AR(s.count)} آيات</span></span></a>`).join("");
    const ad = adh.filter((a) => norm(a.title).includes(nf)).slice(0, 6).map((a) => `<a class="row" href="#/adhkar/${a.id}" onclick="document.getElementById('sheetWrap').hidden=true"><span class="grow"><span class="t">${esc(a.title)}</span><span class="s">أذكار</span></span></a>`).join("");
    const sy = st.filter((x) => norm(x.title).includes(nf)).slice(0, 6).map((x) => `<a class="row" href="#/stories/${x.id}" onclick="document.getElementById('sheetWrap').hidden=true"><span class="grow"><span class="t">${esc(x.title)}</span><span class="s">قصة</span></span></a>`).join("");
    box.innerHTML = su + ad + sy || `<div class="empty">لا نتائج</div>`;
  };
  paint("");
  $("#gs").oninput = (e) => paint(e.target.value);
  $("#gs").focus();
}
function notifSheet() {
  openSheet("التنبيهات والأذان", `
  <button class="row" id="nAdhan"><span class="grow"><span class="t">الأذان وقت الصلاة</span><span class="s">${S.adhan.on ? "مفعّل" : "متوقف"}</span></span><span class="switch ${S.adhan.on ? "on" : ""}"><i></i></span></button>
  <button class="row" id="nRemind"><span class="grow"><span class="t">تنبيه قبل الصلاة بعشر دقائق</span><span class="s">${S.adhan.remind ? "مفعّل" : "متوقف"}</span></span><span class="switch ${S.adhan.remind ? "on" : ""}"><i></i></span></button>
  <button class="row" id="nTest"><span class="grow"><span class="t">جرّب الأذان الآن</span><span class="s">للتأكد من أن الصوت يعمل</span></span><span class="chev">${ICON.right}</span></button>
  <a class="row" href="#/prayer" onclick="document.getElementById('sheetWrap').hidden=true"><span class="grow"><span class="t">إعدادات المواقيت والمؤذن</span></span><span class="chev">${ICON.right}</span></a>`);
  $("#nAdhan").onclick = () => { S.adhan.on = !S.adhan.on; save("adhan"); syncNative(); notifSheet(); toast(S.adhan.on ? "الأذان مفعّل" : "الأذان متوقف"); };
  $("#nRemind").onclick = () => { S.adhan.remind = !S.adhan.remind; save("adhan"); syncNative(); notifSheet(); };
  $("#nTest").onclick = () => {
    if (N && N.testAdhan) { N.testAdhan(); toast("سيُشغّل الأذان الآن"); }
    else if (N && N.notify) { N.notify("دليل الخير", "هذا تنبيه تجريبي"); }
    else if ("Notification" in window) { Notification.requestPermission().then((p) => p === "granted" ? new Notification("دليل الخير", { body: "هذا تنبيه تجريبي" }) : toast("الإشعارات غير مسموح بها")); }
    else toast("الإشعارات غير متاحة على هذا الجهاز");
  };
}

/* ------------------------------ downloads ------------------------------ */
const AUDIO_CACHE = "dk-audio";
async function dlList() {
  if (N && N.dlList) { try { return JSON.parse(N.dlList()); } catch { return []; } }
  try { const c = await caches.open(AUDIO_CACHE); const ks = await c.keys(); return ks.map((r) => r.url); } catch { return []; }
}
function dlName(rid, s) { return `${rid}_${String(s).padStart(3, "0")}.mp3`; }
function audioUrl(rid, s) {
  const r = (cacheReciters || []).find((x) => x.id === rid);
  return (r ? r.base : "https://cdn.mp3quran.net/audio/badr-turki/r1/") + String(s).padStart(3, "0") + ".mp3";
}
async function isDownloaded(rid, s) {
  const key = dlName(rid, s);
  if (N && N.dlState) { try { const st = JSON.parse(N.dlState(key)); return st && st.state === "done"; } catch { return false; } }
  try { const c = await caches.open(AUDIO_CACHE); return !!(await c.match(audioUrl(rid, s))); } catch { return false; }
}
async function localSrc(rid, s) {
  if (N && N.localUrl) { try { const u = N.localUrl(dlName(rid, s)); if (u) return u; } catch {} }
  return audioUrl(rid, s);
}
async function downloadOne(rid, s, onp) {
  const url = audioUrl(rid, s), key = dlName(rid, s);
  if (N && N.dlStart) {
    N.dlStart(url, key);
    for (let i = 0; i < 900; i++) {
      await new Promise((r) => setTimeout(r, 400));
      let st; try { st = JSON.parse(N.dlState(key)); } catch { st = null; }
      if (!st) continue;
      if (onp && st.total) onp(st.got / st.total);
      if (st.state === "done") return true;
      if (st.state === "err") return false;
    }
    return false;
  }
  try {
    const c = await caches.open(AUDIO_CACHE);
    const res = await fetch(url);
    if (!res.ok) return false;
    await c.put(url, res.clone());
    onp && onp(1);
    return true;
  } catch { return false; }
}
async function downloadAll(rid, btn) {
  const q = await load("index");
  let done = 0;
  for (const s of q.surahs) {
    if (await isDownloaded(rid, s.n)) { done++; continue; }
    if (btn) btn.textContent = `تحميل ${AR(done)}/${AR(114)}`;
    const ok = await downloadOne(rid, s.n);
    if (!ok) { toast("تعذّر تحميل بعض السور، تحقق من الاتصال"); break; }
    done++;
    if (btn) btn.textContent = `تحميل ${AR(done)}/${AR(114)}`;
  }
  if (btn) btn.textContent = "تم التحميل";
  S.downloads[rid] = true; save("downloads");
  toast("تم تحميل تلاوات " + recName(rid));
}

/* ------------------------------ reciters ------------------------------ */
let cacheReciters = null;
function recName(rid) { const r = (cacheReciters || []).find((x) => x.id === rid); return r ? r.name : rid; }
async function recitersView() {
  head("القراء", true);
  const rec = await load("reciters");
  cacheReciters = rec;
  view.innerHTML = `
  <div class="search"><input id="rs" type="search" placeholder="أدخل اسم القاريء" /><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg></div>
  <div id="rlist"></div>`;
  const paint = (f) => {
    const nf = norm(f);
    $("#rlist").innerHTML = rec.filter((r) => !nf || norm(r.name).includes(nf)).map((r) => `
      <div class="rec" data-id="${r.id}">
        <button class="hd">
          ${r.photo ? `<img src="${r.photo}" alt="${esc(r.name)}" loading="lazy">` : `<span class="mono">${esc(r.name[0])}</span>`}
          <span class="nm">${esc(r.name)}</span>
          <span class="chev">${ICON.chev}</span>
        </button>
        <div class="body">
          <div class="dl-all">
            <button class="btn sm" data-dl="${r.id}">${ICON.dl} تحميل التلاوات</button>
            ${r.auto ? `<span class="badge">محمّل تلقائيًا</span>` : ""}
          </div>
          <div class="suras" data-suras="${r.id}"><div class="hint">جارٍ التحميل...</div></div>
        </div>
      </div>`).join("") || `<div class="empty">لا يوجد قارئ بهذا الاسم</div>`;
    $$(".rec .hd").forEach((b) => (b.onclick = async () => {
      const card = b.parentElement, id = card.dataset.id;
      const open = card.classList.toggle("open");
      if (!open) return;
      const q = await load("index");
      const box = $(`[data-suras="${id}"]`, card);
      const flags = await Promise.all(q.surahs.map((s) => isDownloaded(id, s.n)));
      box.innerHTML = q.surahs.map((s, i) => `<button data-s="${s.n}"><span class="n">${AR(s.n)}</span><span class="t">${esc(s.name.replace(/^سورة\s*/, ""))}</span><span class="st ${flags[i] ? "ok" : ""}">${flags[i] ? "محمّلة" : ""}</span></button>`).join("");
      $$("button", box).forEach((bt) => (bt.onclick = () => { location.hash = `#/player/${id}/${bt.dataset.s}`; }));
    }));
    $$("[data-dl]").forEach((bt) => (bt.onclick = async (e) => { e.stopPropagation(); bt.disabled = true; await downloadAll(bt.dataset.dl, bt); bt.disabled = false; }));
  };
  paint("");
  $("#rs").oninput = (e) => paint(e.target.value);
}
async function reciterView(rid) {
  const rec = await load("reciters");
  const r = rec.find((x) => x.id === rid);
  if (!r) { location.hash = "#/reciters"; return; }
  location.hash = "#/player/" + rid + "/1";
}

/* ------------------------------ player ------------------------------ */
const A = new Audio();
A.preload = "metadata";
let cur = { rid: null, s: null, repeat: 0, loading: false };
let sleepAt = 0, sleepSurah = false, sleepIv = null;
function setSleep(v) {
  clearInterval(sleepIv); sleepIv = null; sleepAt = 0; sleepSurah = false;
  const lbl = $("#sleepLbl");
  if (v === "0") { if (lbl) lbl.textContent = ""; toast("تم إلغاء مؤقت النوم"); return; }
  if (v === "surah") { sleepSurah = true; if (lbl) lbl.textContent = "هيتوقف بعد نهاية السورة"; toast("هيتوقف بعد نهاية السورة"); return; }
  const min = parseInt(v, 10) || 30;
  sleepAt = Date.now() + min * 60000;
  const tick = () => {
    const left = Math.round((sleepAt - Date.now()) / 1000);
    const e = $("#sleepLbl");
    if (e) e.textContent = left > 0 ? "مؤقت النوم: باقي " + fmtClock(left) : "";
    if (left <= 0) { try { A.pause(); } catch (err) {} clearInterval(sleepIv); sleepIv = null; sleepAt = 0; if (e) e.textContent = ""; toast("تم إيقاف التشغيل بمؤقت النوم"); }
  };
  sleepIv = setInterval(tick, 1000); tick();
  toast("مؤقت النوم: " + AR(min) + " دقيقة");
}
async function playerView(rid, sn) {
  const q = await load("index");
  const rec = await load("reciters");
  cacheReciters = rec;
  const r = rec.find((x) => x.id === rid) || rec[0];
  const surah = q.surahs[sn - 1];
  const su = (await load("quran"))[sn - 1];
  const downloaded = await isDownloaded(rid, sn);
  cur = { rid, s: sn, repeat: cur.repeat, loading: true };
  S.player = { rid, surah: sn }; save("player");
  head("القرآن الكريم", true);
  navMark("player");
  view.innerHTML = `
  <div class="player">
    <div class="ph">${r.photo ? `<img src="${r.photo}" alt="${esc(r.name)}">` : `<div style="display:grid;place-items:center;height:100%;font-family:'ArefRuqaa';font-size:60px;color:var(--green-d)">${esc(r.name[0])}</div>`}</div>
    <div class="pn">الشيخ ${esc(r.name)}</div>
    <div class="pr">( حفص عن عاصم - مرتل )</div>
    <div class="ps">سُورَةُ ${esc(surah.name.replace(/^سورة\s*/, ""))}</div>
    <input class="range" id="prRange" type="range" min="0" max="1000" value="0" />
    <div class="times"><span id="prCur">00:00:00</span><span id="prDur">00:00:00</span></div>
    <div class="pctrl">
      <button id="cRep" class="${cur.repeat ? "on" : ""}" aria-label="تكرار">${ICON.repeat}</button>
      <button id="cPrev" class="sml" aria-label="السابق">${ICON.prev}</button>
      <button id="cB" class="sml" aria-label="خمس ثوان للخلف">−٥</button>
      <button id="cPlay" class="play" aria-label="تشغيل">${ICON.play}</button>
      <button id="cF" class="sml" aria-label="خمس ثوان للأمام">+٥</button>
      <button id="cNext" class="sml" aria-label="التالي">${ICON.next}</button>
      <button id="cVol" aria-label="الصوت">${ICON.vol}</button>
    </div>
    <div style="display:flex;gap:10px;margin-top:14px">
      <button class="btn ghost" id="cCont" style="flex:1">${S.cont === false ? "تشغيل متواصل: متوقف" : "تشغيل متواصل: مفعّل"}</button>
      <button class="btn ghost" id="cSleep" style="flex:1">${ICON.clock} مؤقت النوم</button>
    </div>
    <div class="hint" id="sleepLbl"></div>
    <div style="margin-top:10px">
      <button class="btn ghost" id="cDl">${ICON.dl} ${downloaded ? "التلاوة محمّلة" : "تحميل هذه السورة"}</button>
    </div>
    <div class="hint">${downloaded ? "تعمل بدون إنترنت" : "تحتاج إنترنت للاستماع، أو حمّلها لتسمعها بدون اتصال"}</div>
  </div>`;
  const src = downloaded ? await localSrc(rid, sn) : audioUrl(rid, sn);
  if (A.dataset.key !== rid + "/" + sn) { A.src = src; A.dataset.key = rid + "/" + sn; }
  const play = () => A.play().catch(() => toast("تعذّر التشغيل، جرّب مرة أخرى"));
  A.onloadedmetadata = () => { $("#prDur").textContent = fmtClock(A.duration); cur.loading = false; };
  A.ontimeupdate = () => {
    if (!$("#prRange")) return;
    $("#prCur").textContent = fmtClock(A.currentTime);
    if (A.duration) $("#prRange").value = Math.round((A.currentTime / A.duration) * 1000);
  };
  A.onended = () => {
    if (cur.repeat === 1) { A.currentTime = 0; play(); return; }
    if (sleepSurah) { sleepSurah = false; const l = $("#sleepLbl"); if (l) l.textContent = ""; toast("انتهت السورة، اتوقف التشغيل"); return; }
    if (S.cont === false) { paintPlay(); return; }
    nextSurah(1);
  };
  const paintPlay = () => { const b = $("#cPlay"); if (b) b.innerHTML = A.paused ? ICON.play : ICON.pause; };
  $("#cPlay").onclick = () => { A.paused ? play() : A.pause(); };
  A.onplay = paintPlay; A.onpause = paintPlay;
  $("#prRange").oninput = (e) => { if (A.duration) A.currentTime = (e.target.value / 1000) * A.duration; };
  $("#cB").onclick = () => { A.currentTime = Math.max(0, A.currentTime - 5); };
  $("#cF").onclick = () => { A.currentTime = Math.min(A.duration || 0, A.currentTime + 5); };
  $("#cPrev").onclick = () => nextSurah(-1);
  $("#cNext").onclick = () => nextSurah(1);
  $("#cRep").onclick = () => { cur.repeat = cur.repeat === 1 ? 0 : 1; $("#cRep").classList.toggle("on", !!cur.repeat); toast(cur.repeat ? "تكرار السورة" : "التكرار متوقف"); };
  $("#cVol").onclick = () => { A.muted = !A.muted; $("#cVol").innerHTML = A.muted ? ICON.mute : ICON.vol; };
  $("#cCont").onclick = () => { S.cont = S.cont === false; save("cont"); $("#cCont").textContent = S.cont === false ? "تشغيل متواصل: متوقف" : "تشغيل متواصل: مفعّل"; toast(S.cont === false ? "هيقف بعد كل سورة" : "هيكمّل للسورة اللي بعدها"); };
  $("#cSleep").onclick = () => {
    openSheet("مؤقت النوم", `<div class="list">
      ${[[15, "١٥ دقيقة"], [30, "٣٠ دقيقة"], [45, "٤٥ دقيقة"], [60, "ساعة"]].map(([m, l]) => `<button class="row" data-m="${m}"><span class="grow"><span class="t">${l}</span></span><span class="chev">${ICON.clock}</span></button>`).join("")}
      <button class="row" data-m="surah"><span class="grow"><span class="t">بعد نهاية السورة</span></span><span class="chev">${ICON.next}</span></button>
      <button class="row" data-m="0"><span class="grow"><span class="t">إلغاء المؤقت</span></span></button>
    </div>`);
    $$("#sheetBody [data-m]").forEach((b) => (b.onclick = () => { setSleep(b.dataset.m); closeSheet(); }));
  };
  $("#cDl").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = "جارٍ التحميل..."; const ok = await downloadOne(rid, sn); b.disabled = false; if (ok) { toast("تم التحميل"); route(); } else { b.textContent = "فشل التحميل"; } };
  play();
}
function nextSurah(dir) {
  const s = cur.s + dir;
  if (s < 1 || s > 114) { toast(dir > 0 ? "انتهى المصحف" : "بداية المصحف"); return; }
  A.pause();
  location.hash = `#/player/${cur.rid}/${s}`;
}
function stopAudio() { A.pause(); }
window.addEventListener("hashchange", () => { if (!location.hash.startsWith("#/player")) { stopAudio(); clearInterval(sleepIv); sleepIv = null; sleepAt = 0; sleepSurah = false; } });

/* ------------------------------ prayer view ------------------------------ */
const CITIES = [["الزقازيق، الشرقية", 30.5877, 31.502], ["القاهرة", 30.0444, 31.2357], ["الجيزة", 30.0131, 31.2089], ["الإسكندرية", 31.2001, 29.9187], ["المنصورة", 31.0409, 31.3785], ["طنطا", 30.7865, 31.0004], ["بنها", 30.466, 31.1848], ["دمنهور", 31.0341, 30.4682], ["كفر الشيخ", 31.1107, 30.9388], ["الفيوم", 29.3084, 30.8428], ["بني سويف", 29.0661, 31.0994], ["المنيا", 28.1099, 30.7503], ["أسيوط", 27.1809, 31.1837], ["سوهاج", 26.5569, 31.6948], ["قنا", 26.1551, 32.716], ["الأقصر", 25.6872, 32.6396], ["أسوان", 24.0889, 32.8998], ["بورسعيد", 31.2653, 32.3019], ["السويس", 29.9668, 32.5498], ["الإسماعيلية", 30.5965, 32.2715], ["دمياط", 31.4165, 31.8133], ["الغردقة", 27.2579, 33.8116], ["مكة المكرمة", 21.3891, 39.8579], ["المدينة المنورة", 24.4686, 39.6142], ["الرياض", 24.7136, 46.6753], ["جدة", 21.4858, 39.1925], ["دبي", 25.2048, 55.2708], ["الكويت", 29.3759, 47.9774], ["الدوحة", 25.2854, 51.531], ["عمّان", 31.9454, 35.9284], ["بغداد", 33.3152, 44.3661], ["إسطنبول", 41.0082, 28.9784], ["لندن", 51.5072, -0.1276]];
let hijriShift = 0;
async function prayerView() {
  head("مواقيت الصلاة", true);
  const t = await getTimes();
  const p = place();
  const render = () => {
    const np = nextPrayer(t), cp = currentPrayer(t);
    const d = new Date(); d.setDate(d.getDate() + hijriShift);
    view.innerHTML = `
    <div class="loc"><span class="pin">${ICON.pin}</span><span class="adr">موقعك : ${esc(p.name || "غير محدد")}</span><button id="chLoc">تغيير الموقع</button></div>
    <div class="pnext">
      <div class="art"><svg viewBox="0 0 160 160" fill="none"><path d="M28 60a52 52 0 1 0 84 52A56 56 0 0 1 28 60z" fill="#F2D06B"/><rect x="62" y="86" width="44" height="34" rx="4" fill="#F6E3A8"/><path d="M84 66c8 6 12 11 12 16a12 12 0 0 1-24 0c0-5 4-10 12-16z" fill="#FFF6D8"/><rect x="52" y="76" width="6" height="44" rx="3" fill="#F6E3A8"/><rect x="110" y="76" width="6" height="44" rx="3" fill="#F6E3A8"/><ellipse cx="56" cy="74" rx="10" ry="7" fill="#EAF3EE"/><ellipse cx="112" cy="74" rx="10" ry="7" fill="#EAF3EE"/></svg></div>
      <div class="l1">الصلاة القادمة هي</div>
      <div class="l2">صلاة ${np ? np.ar : "—"}</div>
      <div class="l3">متبقي علي الصلاة</div>
      <div class="cd" id="cd">${np ? durText(np.in) : "—"}</div>
    </div>
    <div class="hijri"><button id="hPrev">${ICON.right}</button><span>${esc(hijri(d))}</span><button id="hNext">${ICON.left}</button></div>
    ${PRAYERS.map(([k, ar, ic]) => `<div class="ptime ${k === (np ? np.k : cp) ? "on" : ""}">${ICON[ic]}<span class="nm">${ar}</span><span class="vl">${t ? hm12(t.times[k]) : "--"}</span></div>`).join("")}
    <div class="card" style="margin-top:14px">
      <div class="row" style="box-shadow:none;border:0;padding:0 0 12px"><span class="grow"><span class="t">تشغيل الأذان وقت الصلاة</span><span class="s">${N ? "يعمل والتطبيق مغلق" : "يعمل والتطبيق مفتوح"}</span></span><button class="switch ${S.adhan.on ? "on" : ""}" id="adOn"><i></i></button></div>
      <label class="field" style="margin:0 0 10px"><span class="s" style="color:var(--mut);font-size:12.5px">صوت المؤذن</span>
        <select id="adVoice" style="width:100%;border:1px solid var(--line);background:var(--bg);border-radius:12px;padding:12px;margin-top:6px">
          ${[["emadi", "أذان أحمد العمادي"], ["qatami", "أذان ناصر القطامي"], ["fajr", "أذان الفجر (مشاري العفاسي)"]].map(([v, n]) => `<option value="${v}" ${S.adhan.voice === v ? "selected" : ""}>${n}</option>`).join("")}
        </select></label>
      <div class="row" style="box-shadow:none;border:0;padding:0"><span class="grow"><span class="t">تنبيه قبل الصلاة</span><span class="s">قبل الأذان بعشر دقائق</span></span><button class="switch ${S.adhan.remind ? "on" : ""}" id="adRem"><i></i></button></div>
    </div>
    <button class="btn ghost" id="adTest" style="margin-bottom:10px">${ICON.bell} جرّب الأذان الآن</button>
    ${N ? `<button class="btn ghost" id="adPerm">صلاحيات الأذان والتنبيهات</button>` : ""}
    <div class="hint">${t ? "المواقيت محسوبة بطريقة " + METHODS[5] : "لا يوجد اتصال — سيتم الحساب عند توفر الإنترنت"}</div>`;
    $("#hPrev").onclick = () => { hijriShift--; render(); };
    $("#hNext").onclick = () => { hijriShift++; render(); };
    $("#adOn").onclick = () => { S.adhan.on = !S.adhan.on; save("adhan"); syncNative(); render(); };
    $("#adRem").onclick = () => { S.adhan.remind = !S.adhan.remind; save("adhan"); syncNative(); render(); };
    $("#adVoice").onchange = (e) => { S.adhan.voice = e.target.value; save("adhan"); syncNative(); };
    $("#adTest").onclick = () => { if (N && N.testAdhan) N.testAdhan(); else toast("التجربة متاحة داخل التطبيق على أندرويد"); };
    $("#adPerm") && ($("#adPerm").onclick = () => { try { N.requestPerms(); } catch {} });
    $("#chLoc").onclick = citySheet;
    clearInterval(window.__tick);
    if (np) window.__tick = setInterval(() => {
      const n2 = nextPrayer(t); const el = $("#cd");
      if (el && n2) el.textContent = durText(n2.in);
    }, 30000);
  };
  render();
  syncNative();
}
function citySheet() {
  openSheet("تغيير الموقع", `
  <button class="btn" id="useGps" style="margin-bottom:14px">${ICON.pin} استخدم موقعي الحالي</button>
  <div class="search" style="margin-bottom:10px"><input id="cs" placeholder="ابحث عن مدينة" /></div>
  <div id="clist" style="max-height:46vh;overflow:auto">${CITIES.map(([n, la, lo]) => `<button class="row" data-la="${la}" data-lo="${lo}" data-n="${esc(n)}"><span class="grow"><span class="t">${esc(n)}</span></span></button>`).join("")}</div>`);
  $$("#clist .row").forEach((b) => (b.onclick = () => {
    S.city = { name: b.dataset.n, lat: +b.dataset.la, lon: +b.dataset.lo }; S.gps = null; save("city"); save("gps");
    timesCache = null; lsSet("times", null); closeSheet(); syncNative(); toast("تم تغيير الموقع"); route();
  }));
  $("#useGps").onclick = () => locate(true);
  $("#cs").oninput = (e) => {
    const nf = norm(e.target.value);
    $$("#clist .row").forEach((r) => (r.style.display = !nf || norm(r.dataset.n).includes(nf) ? "" : "none"));
  };
}
function locate(force) {
  if (!navigator.geolocation) { toast("الجهاز لا يدعم تحديد الموقع"); return; }
  toast("جارٍ تحديد موقعك...");
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const { latitude: lat, longitude: lon } = pos.coords;
    let name = "موقعي الحالي";
    try {
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ar`);
      const j = await r.json();
      name = [j.city || j.locality, j.principalSubdivision].filter(Boolean).join("، ") || name;
    } catch {}
    S.gps = { name, lat, lon }; save("gps");
    timesCache = null; lsSet("times", null);
    syncNative(); closeSheet(); toast("تم تحديد الموقع: " + name); route();
  }, (e) => toast("تعذّر تحديد الموقع، اختر مدينتك من القائمة"), { enableHighAccuracy: true, timeout: 12000, maximumAge: 600000 });
}

/* ------------------------------ adhkar ------------------------------ */
async function adhkarView() {
  head("الأذكار والأدعية", true);
  const list = await load("adhkar");
  view.innerHTML = `<div class="mecards">
      <a class="mecard" href="#/adhkar/me/sabah"><span class="ic">${ICON.sunrise}</span><span class="grow"><b>أذكار الصباح</b><small>من الفجر إلى الضحى · بالأجر والمصدر</small></span><span class="chev">${ICON.left}</span></a>
      <a class="mecard" href="#/adhkar/me/masaa"><span class="ic">${ICON.sunset}</span><span class="grow"><b>أذكار المساء</b><small>من العصر إلى المغرب · بالأجر والمصدر</small></span><span class="chev">${ICON.left}</span></a>
    </div>
    <div class="search"><input id="as" placeholder="ادخل اسم الذكر" /><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg></div><div id="alist"></div>`;
  const paint = (f) => {
    const nf = norm(f);
    $("#alist").innerHTML = list.filter((a) => !nf || norm(a.title).includes(nf)).map((a) => `
      <a class="row" href="${a.id === 27 ? "#/adhkar/me" : "#/adhkar/" + a.id}"><span class="grow"><span class="t">${esc(a.title)}</span><span class="s">${a.id === 27 ? "قسمان: الصباح والمساء" : AR(a.items.length) + " ذكرًا"}</span></span><span class="chev">${ICON.left}</span></a>`).join("") || `<div class="empty">لا يوجد ذكر بهذا الاسم</div>`;
  };
  paint("");
  $("#as").oninput = (e) => paint(e.target.value);
}

/* -------------------- أذكار الصباح والمساء -------------------- */
async function adhkarMe(which) {
  const data = await load("adhkar_me");
  const isMasaa = which === "masaa";
  const list = data[isMasaa ? "evening" : "morning"];
  const key = "me." + (isMasaa ? "masaa" : "sabah");
  const today = todayStr();
  let st = ls(key, null);
  if (!st || st.d !== today) st = { d: today, c: {} };
  lsSet(key, st);
  head("أذكار الصباح والمساء", true);
  const doneN = () => list.filter((it, i) => (st.c[i] || 0) >= it.c).length;
  view.innerHTML = `
  <div class="metabs">
    <a class="metab ${isMasaa ? "" : "on"}" href="#/adhkar/me/sabah">أذكار الصباح</a>
    <a class="metab ${isMasaa ? "on" : ""}" href="#/adhkar/me/masaa">أذكار المساء</a>
  </div>
  <div class="mebar"><span id="meProg">خلصت ${AR(doneN())} من ${AR(list.length)}</span><button id="meReset">تصفير عدّ اليوم</button></div>
  <div class="hint" style="margin:0 0 12px">اضغط الدايرة بعد كل مرة. العدّ بيبدأ من جديد كل يوم.</div>
  <div id="meList">${list.map((it, i) => {
    const cur = Math.min(it.c, st.c[i] || 0);
    const done = cur >= it.c;
    return `<div class="me-card">
      <div class="me-n">${AR(i + 1)}</div>
      <div class="me-t">${esc(it.t)}</div>
      ${it.f ? `<div class="me-f"><b>الأجر:</b> ${esc(it.f)}</div>` : ""}
      ${it.s ? `<div class="me-s">المصدر: ${esc(it.s)}</div>` : ""}
      <div class="me-cwrap">
        <button class="me-c ${done ? "done" : ""}" data-tap="${i}">${done ? "✓ " : ""}${AR(cur)}/${AR(it.c)}</button>
        ${it.c >= 10 ? `<button class="me-ten" data-ten="${i}">+١٠</button>` : ""}
      </div>
    </div>`;
  }).join("")}</div>
  <div style="height:20px"></div>`;
  const paint = (i) => {
    const it = list[i], cur = Math.min(it.c, st.c[i] || 0), done = cur >= it.c;
    const b = $('[data-tap="' + i + '"]');
    if (b) { b.textContent = (done ? "✓ " : "") + AR(cur) + "/" + AR(it.c); b.classList.toggle("done", done); }
    const pr = $("#meProg"); if (pr) pr.textContent = "خلصت " + AR(doneN()) + " من " + AR(list.length);
  };
  const add = (i, n) => {
    const it = list[i];
    const before = st.c[i] || 0;
    st.c[i] = Math.min(it.c, before + n);
    lsSet(key, st); paint(i);
    if (N && N.vibrate) try { N.vibrate(12); } catch (e) {}
    if (st.c[i] >= it.c && before < it.c) toast("تم بحمد الله");
  };
  $$("[data-tap]").forEach((b) => (b.onclick = () => add(+b.dataset.tap, 1)));
  $$("[data-ten]").forEach((b) => (b.onclick = () => add(+b.dataset.ten, 10)));
  $("#meReset").onclick = () => { st = { d: today, c: {} }; lsSet(key, st); route(); toast("تم تصفير عدّ اليوم"); };
}

async function adhkarItem(id) {
  const list = await load("adhkar");
  const sec = list.find((a) => a.id === id);
  if (!sec) { location.hash = "#/adhkar"; return; }
  head(sec.title, true);
  const key = "adk." + id, st = ls(key, {});
  view.innerHTML = sec.items.map((it, i) => `
    <div class="card" data-i="${i}" style="cursor:pointer">
      <div class="ayah" style="font-size:22px">${esc(it.t)}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px">
        <span class="badge">${it.r > 1 ? "تُقال " + AR(it.r) + " مرات" : "تُقال مرة"}</span>
        <span class="s" style="color:var(--green);font-weight:700" id="c${i}">${AR(st[i] || 0)} / ${AR(it.r)}</span>
      </div>
    </div>`).join("") + `<div class="hint">اضغط على الذكر لعدّه</div>`;
  $$(".card[data-i]").forEach((c) => (c.onclick = () => {
    const i = +c.dataset.i; const it = sec.items[i];
    st[i] = Math.min(it.r, (st[i] || 0) + 1);
    lsSet(key, st);
    $(`#c${i}`, c).textContent = `${AR(st[i])} / ${AR(it.r)}`;
    if (st[i] === it.r) { toast("تم بحمد الله"); c.style.background = "var(--mint)"; }
    if (N && N.vibrate) try { N.vibrate(12); } catch {}
  }));
}

/* ------------------------------ tasbeeh ------------------------------ */
const TASBIH_DEFAULT = [
  { id: "t1", t: "سبحان الله", r: "لها ثواب عظيم عند الله", n: 33 },
  { id: "t2", t: "الحمد لله", r: "لك أجر عظيم عند الله وذلك لأنك حمدته على نعمه", n: 33 },
  { id: "t3", t: "الله أكبر", r: "لا يعلم أجرها إلا الله", n: 100 },
  { id: "t4", t: "لا إله إلا الله", r: "لها فضل عظيم لا يعلمه إلا الله", n: 33 },
  { id: "t5", t: "لا حول ولا قوة إلا بالله", r: "لك عليها كل تسبيحة شجرة بالجنة", n: 33 },
  { id: "t6", t: "اللهم صل على سيدنا محمد", r: "يرد عليك الرسول صلى الله عليه وسلم السلام", n: 100 },
];
function tasbeehList() { if (!S.tasbih) { S.tasbih = TASBIH_DEFAULT.map((x) => ({ ...x })); save("tasbih"); } return S.tasbih; }
function tasbeehView() {
  head("الأذكار", true);
  const list = tasbeehList();
  view.innerHTML = `<div style="padding-bottom:80px">${list.map((d) => `
    <a class="row" href="#/tasbeeh/${d.id}">
      <span class="grow"><span class="t">${esc(d.t)}</span><span class="s">${esc(d.r || "")}</span></span>
      <span style="color:var(--ink);font-weight:600;font-size:13.5px">${AR(d.n)} مرة</span>
    </a>`).join("")}</div>
    <div style="position:fixed;bottom:calc(var(--nav-h) + 14px + env(safe-area-inset-bottom));left:14px;right:14px;max-width:532px;margin:0 auto">
      <button class="btn" id="addD">إضافة ذكر</button>
    </div>`;
  $("#addD").onclick = addDhikrSheet;
}
function addDhikrSheet() {
  openSheet("إضافة ذكر الي المسبحة", `
    <label class="field"><input id="fT" placeholder="أدخل الذكر" /></label>
    <label class="field"><input id="fR" placeholder="أدخل ثواب الذكر" /></label>
    <label class="field"><input id="fN" type="number" inputmode="numeric" placeholder="أدخل عدد حبات الذكر" value="33" /></label>
    <button class="btn" id="fSave">إضافة الذكر</button>`);
  $("#fSave").onclick = () => {
    const t = $("#fT").value.trim(), r = $("#fR").value.trim(), n = parseInt($("#fN").value, 10);
    if (!t) { toast("اكتب الذكر أولًا"); return; }
    const list = tasbeehList();
    list.push({ id: "u" + Date.now().toString(36), t, r, n: n > 0 ? n : 33 });
    save("tasbih"); closeSheet(); toast("تمت الإضافة"); route();
  };
}
function tasbeehRun(id) {
  const list = tasbeehList();
  const d = list.find((x) => x.id === id);
  if (!d) { location.hash = "#/tasbeeh"; return; }
  head("المسبحة", true);
  const key = "tb." + id + "." + today(), st = ls(key, { c: 0 });
  const paint = () => {
    view.innerHTML = `
    <div class="big-count">
      <div class="txt">${esc(d.t)}</div>
      ${d.r ? `<div class="hint">${esc(d.r)}</div>` : ""}
      <div class="tap-count" id="tap"><b>${AR(st.c)}</b></div>
      <div class="of">من ${AR(d.n)} — دورة ${AR(Math.floor(st.c / d.n) + 1)}</div>
      <div style="display:flex;gap:10px;margin-top:16px">
        <button class="btn ghost" id="reset">تصفير</button>
        <button class="btn" id="minus">−١</button>
      </div>
      <button class="btn ghost" id="del" style="margin-top:12px">${ICON.trash} حذف هذا الذكر</button>
    </div>`;
    $("#tap").onclick = () => {
      st.c++; lsSet(key, st);
      $("#tap b").textContent = AR(st.c);
      if (st.c % d.n === 0) { toast("أتممت " + AR(d.n) + " — تقبّل الله"); }
      if (N && N.vibrate) try { N.vibrate(10); } catch {}
    };
    $("#reset").onclick = () => { st.c = 0; lsSet(key, st); paint(); };
    $("#minus").onclick = () => { st.c = Math.max(0, st.c - 1); lsSet(key, st); paint(); };
    $("#del").onclick = () => {
      if (d.id.startsWith("t")) { toast("لا يمكن حذف الأذكار الأساسية"); return; }
      S.tasbih = list.filter((x) => x.id !== id); save("tasbih"); toast("تم الحذف"); location.hash = "#/tasbeeh";
    };
  };
  paint();
}

/* ------------------------------ qibla ------------------------------ */
const KAABA = { lat: 21.4225, lon: 39.8262 };
function bearing(lat, lon) {
  const toR = (d) => (d * Math.PI) / 180, toD = (r) => (r * 180) / Math.PI;
  const dLon = toR(KAABA.lon - lon), y = Math.sin(dLon) * Math.cos(toR(KAABA.lat));
  const x = Math.cos(toR(lat)) * Math.sin(toR(KAABA.lat)) - Math.sin(toR(lat)) * Math.cos(toR(KAABA.lat)) * Math.cos(dLon);
  return (toD(Math.atan2(y, x)) + 360) % 360;
}
async function qiblaView() {
  head("القبلة", true);
  const p = place();
  const b = bearing(p.lat, p.lon);
  view.innerHTML = `
  <div class="qibla-wrap">
    <div class="compass"><div class="needle" id="nd"><div class="kaaba"></div></div><div class="deg" id="dg">${AR(Math.round(b))}°</div></div>
  </div>
  <div class="card" style="text-align:center">
    <div class="t" style="font-weight:700">اتجاه القبلة من ${esc(p.name || "موقعك")}</div>
    <div class="s" style="color:var(--mut);font-size:13px;margin-top:4px">زاوية القبلة ${AR(Math.round(b))}° من الشمال</div>
    <button class="btn ghost" id="qLoc" style="margin-top:12px">${ICON.pin} تحديث الموقع</button>
  </div>
  <div class="hint">وجّه أعلى الهاتف إلى الشمال، ثم دُر حتى يشير الكعبة إلى الأعلى. تحتاج القبلة إلى إذن الموقع واتصال بالإنترنت.</div>`;
  $("#qLoc").onclick = () => locate(true);
  let heading = null;
  const onOrient = (e) => {
    let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.alpha != null ? 360 - e.alpha : null;
    if (h == null) return;
    heading = h;
    const nd = $("#nd"); if (!nd) return;
    nd.style.transform = `rotate(${b - heading}deg)`;
    const dg = $("#dg"); if (dg) dg.textContent = AR(Math.round(((b - heading) + 360) % 360)) + "°";
  };
  window.addEventListener("deviceorientationabsolute", onOrient, true);
  window.addEventListener("deviceorientation", onOrient, true);
  window.__qiblaOff = () => { window.removeEventListener("deviceorientationabsolute", onOrient, true); window.removeEventListener("deviceorientation", onOrient, true); };
}

/* ------------------------------ ruqyah ------------------------------ */
async function ruqyahView() {
  head("الرقية الشرعية", true);
  const q = await load("quran");
  const parts = [
    ["الفاتحة", q[0].ayahs.map((a) => a.t).join(" ")],
    ["أول سورة البقرة", q[1].ayahs.slice(0, 5).map((a) => a.t).join(" ")],
    ["آية الكرسي", q[1].ayahs[254].t],
    ["آخر سورة البقرة", q[1].ayahs.slice(284).map((a) => a.t).join(" ")],
    ["سورة الإخلاص", q[111].ayahs.map((a) => a.t).join(" ")],
    ["سورة الفلق", q[112].ayahs.map((a) => a.t).join(" ")],
    ["سورة الناس", q[113].ayahs.map((a) => a.t).join(" ")],
  ];
  const duas = ["أَسْأَلُ اللَّهَ الْعَظِيمَ رَبَّ الْعَرْشِ الْعَظِيمِ أَنْ يَشْفِيَكَ", "بِسْمِ اللَّهِ أَرْقِيكَ مِنْ كُلِّ شَيْءٍ يُؤْذِيكَ، وَمِنْ شَرِّ كُلِّ نَفْسٍ أَوْ عَيْنِ حَاسِدٍ، اللَّهُ يَشْفِيكَ، بِسْمِ اللَّهِ أَرْقِيكَ", "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ"];
  const dl = ls("ruqyahDl", false);
  view.innerHTML = `
  <div class="card">
    <div class="t" style="font-weight:700;margin-bottom:6px">الاستماع للرقية</div>
    <div class="s" style="color:var(--mut);font-size:13px">${dl ? "الصوت محمّل وجاهز للاستماع بدون إنترنت" : "الملف الصوتي يحتاج تنزيلًا أول مرة"}</div>
    <button class="btn" id="rDl" style="margin-top:10px">${ICON.dl} ${dl ? "تشغيل الرقية" : "تنزيل الرقية الصوتية"}</button>
  </div>
  ${parts.map(([t, tx]) => `<div class="card"><div class="badge" style="margin-bottom:8px">${t}</div><div class="ayah" style="font-size:22px">${esc(tx)}</div></div>`).join("")}
  <div class="card"><div class="badge" style="margin-bottom:8px">من الأدعية المأثورة</div>${duas.map((d) => `<div class="ayah" style="font-size:21px;margin-bottom:10px">${esc(d)}</div>`).join("")}</div>
  <div class="hint">تُقرأ على المريض أو على الماء والزيت، ويرفع بها الله البلاء بإذنه.</div>`;
  $("#rDl").onclick = async (e) => {
    const b = e.currentTarget;
    if (dl) { const u = (N && N.localUrl) ? (N.localUrl("ruqyah.mp3") || "audio/ruqyah.mp3") : "audio/ruqyah.mp3"; A.src = u; A.play().catch(() => toast("تعذّر التشغيل")); return; }
    b.disabled = true; b.textContent = "جارٍ التنزيل...";
    const ok = await downloadFile("audio/ruqyah.mp3", "ruqyah.mp3");
    b.disabled = false;
    if (ok) { lsSet("ruqyahDl", true); toast("تم التنزيل"); route(); } else { b.textContent = "فشل التنزيل، تحقق من الاتصال"; }
  };
}

/* ------------------------------ khatma ------------------------------ */
function khatmaView() {
  head("الختمة", true);
  const k = S.khatma;
  const done = Object.keys(k.parts || {}).filter((x) => k.parts[x]).length;
  view.innerHTML = `
  <div class="card" style="text-align:center">
    <div style="font-size:15px;font-weight:700">ختمة القرآن الكريم</div>
    <div style="font-size:34px;font-weight:700;color:var(--green);margin:8px 0">${AR(Math.round((done / 30) * 100))}%</div>
    <div class="s" style="color:var(--mut);font-size:13px">أتممت ${AR(done)} من ${AR(30)} جزءًا — الدورة ${AR(k.round || 1)}</div>
    <div style="display:flex;gap:10px;margin-top:14px">
      <button class="btn ghost" id="kShare">${ICON.share} مشاركة</button>
      <button class="btn ghost" id="kReset">بدء ختمة جديدة</button>
    </div>
  </div>
  <div class="khatma-grid">${Array.from({ length: 30 }, (_, i) => `<button data-j="${i + 1}" class="${k.parts && k.parts[i + 1] ? "done" : ""}">${AR(i + 1)}</button>`).join("")}</div>
  <div class="hint">اضغط على الجزء بعد قراءته ليُسجَّل لك.</div>
  ${wardCardHtml()}`;
  $$(".khatma-grid button").forEach((b) => (b.onclick = () => {
    const j = b.dataset.j;
    S.khatma.parts = S.khatma.parts || {};
    S.khatma.parts[j] = !S.khatma.parts[j];
    save("khatma"); b.classList.toggle("done", !!S.khatma.parts[j]);
    if (Object.values(S.khatma.parts).filter(Boolean).length === 30) toast("تمت الختمة، تقبّل الله منك");
    route();
  }));
  $("#kShare").onclick = () => share(`أنا في ختمة القرآن الكريم: أتممت ${AR(done)} من ${AR(30)} جزءًا.\nشاركني الأجر من تطبيق دليل الخير.`);
  $("#kReset").onclick = () => { S.khatma = { parts: {}, round: (S.khatma.round || 1) + 1 }; save("khatma"); toast("بدأت ختمة جديدة"); route(); };
  wardBind();
}


const WARD_TIMES = (() => { const a = []; for (let h = 4; h <= 23; h++) { a.push(String(h).padStart(2, "0") + ":00"); a.push(String(h).padStart(2, "0") + ":30"); } return a; })();
function arTime(hhmm) {
  const p = String(hhmm || "20:00").split(":");
  const h = parseInt(p[0], 10) || 0, m = parseInt(p[1], 10) || 0;
  const suf = h < 12 ? "صباحًا" : h < 18 ? "عصرًا" : "مساءً";
  let h12 = h % 12; if (h12 === 0) h12 = 12;
  return AR(h12) + ":" + String(m).padStart(2, "0") + " " + suf;
}
function wardCardHtml() {
  const w = S.ward || {};
  const info = wardInfo();
  const doneToday = !!(w.done || {})[todayStr()];
  const pct = Math.round((Math.min(info.idx + (doneToday ? 1 : 0), info.days) / info.days) * 100);
  return `<div class="card" style="margin-top:12px">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
      <div class="t" style="font-weight:700">وِردي اليومي</div>
      <div style="font-size:13px;color:var(--green);font-weight:700">${AR(Math.max(0, pct))}%</div>
    </div>
    <div class="wbar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>
    ${info.finished
      ? `<div class="s" style="color:var(--mut);font-size:13px;margin-top:8px">خلصت خطة ${AR(info.days)} يوم. ابدأ خطة جديدة من تحت.</div>`
      : `<div style="font-size:14.5px;color:var(--ink-2);line-height:1.9;margin-top:8px">ورد اليوم ${AR(info.idx + 1)} من ${AR(info.days)}: من صفحة <b>${AR(info.from)}</b> إلى صفحة <b>${AR(info.to)}</b> (${AR(info.pages)} صفحة)</div>`}
    <div style="display:flex;gap:10px;margin-top:12px">
      ${info.finished ? "" : `<button class="btn" id="wRead" style="flex:1">${ICON.mushaf} اقرأ وردي</button>`}
      ${info.finished ? "" : `<button class="btn ghost" id="wDone" style="flex:1">${doneToday ? "تم اليوم ✓" : "خلصت وردي"}</button>`}
    </div>
    <div class="row" style="box-shadow:none;border:0;padding:12px 0 0"><span class="grow"><span class="t">تذكير بالورد</span><span class="s">${w.on ? "كل يوم الساعة " + arTime(w.at) : "متوقف"}</span></span><button class="switch ${w.on ? "on" : ""}" id="wOn"><i></i></button></div>
    <div style="display:flex;gap:10px;margin-top:10px;align-items:center">
      <span class="s" style="color:var(--mut);font-size:13px">ميعاد التذكير</span>
      <select id="wAt" style="flex:1;padding:9px 10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-family:inherit;font-size:13.5px">
        ${WARD_TIMES.map((t) => `<option value="${t}" ${t === (w.at || "20:00") ? "selected" : ""}>${arTime(t)}</option>`).join("")}
      </select>
    </div>
    <div class="s" style="color:var(--mut);font-size:12.5px;margin-top:12px">خطة الختم: اختر عدد الأيام</div>
    <div class="chips">${[30, 60, 90, 180, 365].map((d) => `<button class="chip ${info.days === d ? "on" : ""}" data-d="${d}">${AR(d)} يوم</button>`).join("")}</div>
  </div>`;
}
function wardBind() {
  const w = S.ward = S.ward || { days: 60, start: todayStr(), done: {}, on: false, at: "20:00" };
  const info = wardInfo();
  const rd = $("#wRead"); if (rd) rd.onclick = () => { location.hash = "#/quran/p/" + info.from; };
  const dn = $("#wDone"); if (dn) dn.onclick = () => {
    w.done = w.done || {};
    const k = todayStr();
    if (w.done[k]) delete w.done[k]; else w.done[k] = 1;
    save("ward"); toast(w.done[k] ? "تم تسجيل ورد اليوم" : "اتشال تسجيل اليوم"); route();
  };
  const on = $("#wOn"); if (on) on.onclick = () => { w.on = !w.on; if (!w.start) w.start = todayStr(); save("ward"); syncNative(); route(); };
  const at = $("#wAt"); if (at) at.onchange = () => { w.at = at.value || "20:00"; save("ward"); syncNative(); toast("ميعاد التذكير: " + arTime(w.at)); route(); };
  $$(".chips .chip").forEach((b) => (b.onclick = () => {
    w.days = +b.dataset.d; w.start = todayStr(); w.done = {}; save("ward"); syncNative(); toast("خطة جديدة: " + AR(w.days) + " يوم"); route();
  }));
}

/* ------------------------------ library ------------------------------ */
const FZ = (n) => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${n}.json`;
const BOOKS = [
  { id: "bukhari", name: "صحيح البخاري", n: 7008, url: FZ("bukhari") },
  { id: "nawawi", name: "الأربعون النووية", n: 42, url: FZ("nawawi") },
  { id: "ahmad", name: "أحمد ابن حنبل", n: 27647, url: "https://abdelrhmanbilal6001-creator.github.io/wathakkir/data/musnad-ahmad.json" },
  { id: "malik", name: "الإمام مالك", n: 1594, url: FZ("malik") },
  { id: "abudawud", name: "سنن أبي داود", n: 4590, url: FZ("abudawud") },
  { id: "darimi", name: "سنن الدارمي", n: 3367, url: "https://raw.githubusercontent.com/AhmedBaset/hadith-json/v1.2.0/db/by_book/the_9_books/darimi.json", alt: true },
  { id: "ibnmajah", name: "سنن ابن ماجه", n: 4332, url: FZ("ibnmajah") },
  { id: "muslim", name: "صحيح مسلم", n: 5362, url: FZ("muslim") },
  { id: "nasai", name: "سنن النسائي", n: 5758, url: FZ("nasai") },
  { id: "tirmidhi", name: "جامع الترمذي", n: 3962, url: FZ("tirmidhi") },
];
const BOOK_CACHE = "dk-books";
async function bookCached(b) {
  if (N && N.dlState) { try { const st = JSON.parse(N.dlState("book_" + b.id + ".json")); return st && st.state === "done"; } catch { return false; } }
  try { const c = await caches.open(BOOK_CACHE); return !!(await c.match(b.url)); } catch { return false; }
}
async function bookGet(b) {
  if (b.local) { const r = await fetch(b.url); return r.json(); }
  if (N && N.localUrl) {
    const u = N.localUrl("book_" + b.id + ".json");
    if (u) { try { const r = await fetch(u); if (r.ok) return r.json(); } catch {} }
  }
  try { const c = await caches.open(BOOK_CACHE); const m = await c.match(b.url); if (m) return m.json(); } catch {}
  const r = await fetch(b.url); const j = await r.json();
  try { const c = await caches.open(BOOK_CACHE); await c.put(b.url, new Response(JSON.stringify(j), { headers: { "content-type": "application/json" } })); } catch {}
  return j;
}
async function libraryView() {
  head("المكتبة الإسلامية", true);
  view.innerHTML = `<div id="blist"><div class="hint">جارٍ التحميل...</div></div>`;
  const flags = await Promise.all(BOOKS.map(bookCached));
  $("#blist").innerHTML = BOOKS.map((b, i) => `
    <a class="row" href="#/library/${b.id}">
      <span class="chev" style="color:var(--green)">${flags[i] ? ICON.bookmark : ICON.dl}</span>
      <span class="grow"><span class="t">${esc(b.name)}</span><span class="s">${AR(b.n)} حديث${flags[i] ? " · محمّل" : ""}</span></span>
      <span class="chev">${ICON.left}</span>
    </a>`).join("") + `<div class="hint">اضغط على أي كتاب لفتحه أو تحميله للقراءة بدون إنترنت</div>`;
}
async function bookView(id) {
  const b = BOOKS.find((x) => x.id === id);
  if (!b) { location.hash = "#/library"; return; }
  head(b.name, true);
  const cached = await bookCached(b);
  view.innerHTML = `<div id="bbody"><div class="empty">جارٍ فتح الكتاب...</div></div>`;
  let limit = 40;
  const paint = (items) => {
    $("#bbody").innerHTML = items.slice(0, limit).map((h) => `<div class="card">
      <div class="badge" style="margin-bottom:8px">حديث ${AR(h.n)}</div>
      <div style="font-size:15.5px;line-height:1.95;color:var(--ink-2)">${esc(h.t)}</div>
      ${h.g ? `<div class="s" style="color:var(--mut);font-size:12px;margin-top:8px">${esc(h.g)}</div>` : ""}
    </div>`).join("") + (limit < items.length ? `<button class="btn ghost" id="more">عرض المزيد</button>` : `<div class="hint">انتهى الكتاب</div>`);
    $("#more") && ($("#more").onclick = () => { limit += 40; paint(items); });
  };
  try {
    if (!cached) {
      view.innerHTML = `<div class="card" style="text-align:center"><div class="t" style="font-weight:700">${esc(b.name)}</div>
        <div class="s" style="color:var(--mut);margin:6px 0 12px">${AR(b.n)} حديث — يحتاج تنزيلًا أول مرة (${b.local ? "~٤٣" : "~٩"} ميجابايت)</div>
        <button class="btn" id="bDl">${ICON.dl} تنزيل الكتاب</button></div>`;
      $("#bDl").onclick = async (e) => {
        const btn = e.currentTarget; btn.disabled = true; btn.textContent = "جارٍ التنزيل...";
        const ok = await downloadFile(b.url, "book_" + b.id + ".json");
        if (ok) { toast("تم تنزيل الكتاب"); route(); } else { btn.disabled = false; btn.textContent = "فشل التنزيل"; }
      };
      return;
    }
    let j = await bookGet(b);
    let items = [];
    if (b.local) items = j.map((h) => ({ n: h.n, t: h.t, g: (h.f || "").slice(0, 260) }));
    else if (b.alt) items = (j.hadiths || []).map((h) => ({ n: h.idInBook || h.id, t: h.arabic, g: "" }));
    else items = (j.hadiths || []).map((h) => ({ n: h.hadithnumber || h.arabicnumber, t: h.text, g: (h.grades || []).map((g) => g.grade).join(" · ") }));
    items = items.filter((h) => h.t && String(h.t).trim());
    j = null; // نحرّر المصفوفة الخام (كتب كبيرة زي المسند بتاخد ذاكرة ضخمة)
    window.__bookRelease = () => { items = null; };
    paint(items);
  } catch (e) { view.innerHTML = `<div class="empty">تعذّر فتح الكتاب، حاول مرة أخرى</div>`; }
}

/* ------------------------------ stories ------------------------------ */
async function storiesView() {
  head("القصص", true);
  const st = await load("stories");
  view.innerHTML = st.map((s) => `<a class="story-card" href="#/stories/${s.id}">
    <h4>${esc(s.title)}</h4><p>${esc(s.excerpt || s.body[0])}</p>
    <div class="badge" style="margin-top:8px">قراءة فقط</div></a>`).join("");
}
async function storyView(id) {
  const st = await load("stories");
  const s = st.find((x) => x.id === id);
  if (!s) { location.hash = "#/stories"; return; }
  head(s.title, true);
  view.innerHTML = `<div class="card"><div class="story-body">${s.body.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    ${s.source ? `<div class="s" style="color:var(--mut);font-size:12.5px;margin-top:10px">المصدر: ${esc(s.source)}</div>` : ""}</div>
    <button class="btn ghost" id="sShare">${ICON.share} مشاركة القصة</button>`;
  $("#sShare").onclick = () => share(s.title + "\n\n" + s.body.join("\n\n") + "\n\nمن تطبيق دليل الخير");
}

/* ------------------------------ menu & pages ------------------------------ */
function menuView() {
  head("القائمة", false);
  const appUrl = "https://abdelrhmanbilal6001-creator.github.io/wathakkir/";
  view.innerHTML = `
  <a class="row" href="#/bookmark"><span class="grow"><span class="t">الانتقال إلى العلامة</span><span class="s">${S.bookmarks.length ? esc(S.bookmarks[0].name || "") : "لا توجد علامة"}</span></span><span class="chev">${ICON.bookmark}</span></a>
  <div class="row"><span class="grow"><span class="t">الوضع الليلي</span></span><button class="switch ${S.night ? "on" : ""}" id="mNight"><i></i></button></div>
  <a class="row" href="#/prophets"><span class="grow"><span class="t">قصص الأنبياء</span><span class="s">مطوّلة وموثّقة من القرآن</span></span><span class="chev">${ICON.left}</span></a>
  <a class="row" href="#/stories"><span class="grow"><span class="t">القصص النبوية والدينية</span><span class="s">قراءة فقط</span></span><span class="chev">${ICON.left}</span></a>
  <a class="row" href="#/updates"><span class="grow"><span class="t">التحديثات</span><span class="s">كل نسخة وما تغيّر فيها</span>${S.seenUpdates !== VN ? '<span class="newdot"><i class="pd"></i>جديد</span>' : ""}</span><span class="chev">${ICON.left}</span></a>
  <a class="row" href="#/dev"><span class="grow"><span class="t">عن المطورين</span></span><span class="chev">${ICON.left}</span></a>
  <a class="row" href="#/contact"><span class="grow"><span class="t">تواصل معنا</span></span><span class="chev">${ICON.left}</span></a>
  <button class="row" id="mShare"><span class="grow"><span class="t">شارك تؤجر</span><span class="s">شارك رابط التطبيق مع من تحب</span></span><span class="chev">${ICON.share}</span></button>
  <button class="row" id="mBackup"><span class="grow"><span class="t">نسخة احتياطية للعلامات</span><span class="s">صدّر علاماتك وآخر صفحة وخطة وردك</span></span><span class="chev">${ICON.share}</span></button>
  <button class="row" id="mRestore"><span class="grow"><span class="t">استرجاع نسخة</span><span class="s">الصق النص في جهاز جديد</span></span><span class="chev">${ICON.dl}</span></button>
  <a class="row" href="#/feedback"><span class="grow"><span class="t">تقييم التطبيق</span><span class="s">اكتب رأيك وإضافاتك وأرسلها</span></span><span class="chev">${ICON.left}</span></a>
  <div class="hint">دليل الخير — الإصدار ${VN}</div>
  <div id="updBox"></div>`;
  $("#mNight").onclick = () => { S.night = !S.night; save("night"); applyNight(); route(); };
  $("#mBackup").onclick = () => share("نسخة دليل الخير (احتفظ بها):\n" + exportBackup());
  $("#mRestore").onclick = () => {
    openSheet("استرجاع نسخة", `<div class="hint" style="margin:0 0 10px">الصق النص اللي طلع من «نسخة احتياطية للعلامات».</div>
      <textarea id="rsTxt" rows="5" placeholder="DK1...." style="width:100%;border-radius:12px;border:1px solid var(--line);padding:10px;background:var(--card);color:var(--ink);font-family:inherit;font-size:12px"></textarea>
      <button class="btn" id="rsGo" style="margin-top:10px">استرجاع</button>`);
    $("#rsGo").onclick = () => {
      try { const d = importBackup($("#rsTxt").value); closeSheet(); toast("تم الاسترجاع"); route(); }
      catch (e) { toast("النص غير صحيح"); }
    };
  };
  $("#mShare").onclick = () => share(`تطبيق دليل الخير: المصحف والأذكار ومواقيت الصلاة والقبلة والمكتبة الإسلامية في تطبيق واحد.\n${appUrl}`);
  fetch("version.json?t=" + Date.now(), { cache: "no-store" }).then((r) => r.json()).then((v) => {
    if (v && +v.code > APP_VER) $("#updBox").innerHTML = `<a class="btn" href="${esc(v.url)}">يتوفر تحديث جديد (${esc(v.name)}) — حمّل الآن</a>`;
  }).catch(() => {});
}
function applyNight() { document.body.classList.toggle("night", !!S.night); }
function devView() {
  head("عن المطورين", true);
  view.innerHTML = `<div class="card" style="text-align:center">
    <div style="font-family:'ArefRuqaa';font-size:30px;color:var(--green-d);margin:6px 0">دليل الخير</div>
    <div class="s" style="color:var(--mut);font-size:13px">تطبيق إسلامي مجاني، لا يحتوي على إعلانات ولا يطلب أي مقابل.</div>
  </div>
  <div class="card">
    <div class="t" style="font-weight:700;margin-bottom:6px">الإصدار</div>
    <div style="color:var(--ink-2);font-size:14.5px;line-height:1.9">أنت الآن على الإصدار <b>${esc(VN)}</b> من دليل الخير.</div>
    <a class="upd-dl" href="#/updates" style="margin-top:10px">${ICON.dl}<span>سجل التحديثات وتحميل آخر نسخة</span></a>
  </div>
  <div class="card">
    <div class="t" style="font-weight:700;margin-bottom:6px">المطوّر</div>
    <div style="color:var(--ink-2);font-size:14.5px;line-height:1.9">عبد الرحمن بلال — مبرمج ومطوّر مواقع وتطبيقات.<br/>يعمل على تطبيقات نافعة للمسلم في يومه: القرآن، الذكر، والصلاة.</div>
  </div>
  <div class="card">
    <div class="t" style="font-weight:700;margin-bottom:6px">مصادر المحتوى</div>
    <div class="s" style="color:var(--mut);font-size:13px;line-height:1.9">نص المصحف: مجمع الملك فهد لطباعة المصحف الشريف (رواية حفص عن عاصم).<br/>الأذكار: حصن المسلم للشيخ سعيد بن علي بن وهف القحطاني.<br/>التلاوات: mp3quran.net.<br/>صور بعض القراء: ويكيميديا كومنز (CC BY-SA 4.0) وبعضها مقصوص من واجهة التطبيق القديم. المواقيت: حساب فلكي بطريقة الهيئة المصرية العامة للمساحة.</div>
  </div>`;
}
function contactView() {
  head("تواصل معنا", true);
  view.innerHTML = `<div class="card">
    <div class="t" style="font-weight:700;margin-bottom:10px">يسعدنا تواصلك</div>
    <a class="row" href="mailto:abdelrhmanbilal601@gmail.com" style="box-shadow:none"><span class="grow"><span class="t">البريد الإلكتروني</span><span class="s">abdelrhmanbilal601@gmail.com</span></span></a>
    <a class="row" href="https://wa.me/201279876571" style="box-shadow:none"><span class="grow"><span class="t">واتساب</span><span class="s">+20 127 987 6571</span></span></a>
  </div>
  <div class="hint">للاقتراحات والشكاوى استخدم أيضًا خانة «تقييم التطبيق».</div>`;
}

/* ------------------------------ download helper ------------------------------ */
async function downloadFile(url, name) {
  if (N && N.dlStart) {
    N.dlStart(url, name);
    for (let i = 0; i < 1800; i++) {
      await new Promise((r) => setTimeout(r, 500));
      let st; try { st = JSON.parse(N.dlState(name)); } catch { st = null; }
      if (!st) continue;
      if (st.state === "done") return true;
      if (st.state === "err") return false;
    }
    return false;
  }
  try { const c = await caches.open(BOOK_CACHE); const r = await fetch(url); if (!r.ok) return false; await c.put(url, r.clone()); return true; } catch { return false; }
}

/* ------------------------------ feedback ------------------------------ */
async function hash(s) {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch { return "p" + s.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7); }
}
function devId() { let d = ls("devId", null); if (!d) { d = Math.random().toString(36).slice(2, 10); lsSet("devId", d); } return d; }
async function ntfyReviews() {
  const r = await fetch(NT + "/json?poll=1&since=all");
  const txt = await r.text();
  const out = [];
  for (const line of txt.split("\n")) {
    if (!line) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    if (!e || e.event !== "message" || !e.message) continue;
    const m = e.message.match(/\n#d:([a-z0-9]+)\s*$/);
    const dev = m ? m[1] : "";
    const body = m ? e.message.slice(0, m.index) : e.message;
    const lines = body.split("\n");
    if (!/^تقييم/.test(lines[0] || "")) continue;
    out.push({ id: e.id, t: e.time, head: lines[0] || "", when: lines[1] || "", text: lines.slice(2).join("\n").trim(), mine: !!(dev && dev === devId()) });
  }
  out.sort((a, b) => b.t - a.t);
  return out;
}
function feedbackView() {
  head("تقييم التطبيق", true);
  view.innerHTML = `<div class="card">
    <div class="t" style="font-weight:700;margin-bottom:4px">رأيك يهمّنا</div>
    <div class="s" style="color:var(--mut);font-size:13px;margin-bottom:12px">اكتب رأيك في التطبيق وأي إضافات تحب أن تراها. رسالتك تظهر في القائمة تحت، ويقرأها كل من يفتح هذه الخانة.</div>
    <label class="field"><input id="fbName" placeholder="اسمك (اختياري)" /></label>
    <label class="field"><textarea id="fbText" placeholder="اكتب رأيك وإضافاتك هنا..."></textarea></label>
    <button class="btn" id="fbSend">إرسال</button>
  </div>
  <div class="sec-row"><h2>تقييمات الزوار</h2><button class="btn sm ghost" id="fbRef">تحديث</button></div>
  <div id="fbBoard"><div class="hint">جارٍ تحميل التقييمات...</div></div>
  <div class="hint">التقييمات في سجل عام: أي حد يقدر يقراها، ومحدش يقدر يعدّل أو يمسح رسالة غيره.</div>`;
  const paintBoard = async () => {
    const box = $("#fbBoard");
    if (!box) return;
    let rows = [];
    try { rows = await ntfyReviews(); } catch { box.innerHTML = `<div class="empty">تعذّر تحميل التقييمات الآن</div>`; return; }
    if (!box.isConnected) return;
    box.innerHTML = rows.length ? rows.map((r) => `<div class="log-item">
        <div class="m">${esc(r.text)}</div>
        <div class="d">${esc(r.head.replace(/^تقييم\s*—\s*/, ""))} · ${esc(r.when)}${r.mine ? " · رسالتك" : ""}</div>
      </div>`).join("") : `<div class="empty">لا توجد تقييمات بعد — كن أول من يكتب</div>`;
  };
  paintBoard();
  $("#fbRef").onclick = () => paintBoard();
  $("#fbSend").onclick = async () => {
    const name = $("#fbName").value.trim(), text = $("#fbText").value.trim();
    if (text.length < 3) { toast("اكتب رسالتك أولًا"); return; }
    const btn = $("#fbSend"); btn.disabled = true; btn.textContent = "جارٍ الإرسال...";
    const when = new Date().toLocaleString("ar-EG-u-ca-gregory");
    const body = `تقييم — ${name || "بدون اسم"}\n${when}\n${text}\n#d:${devId()}`;
    let ok = false;
    try {
      const r = await fetch(NT, { method: "POST", body, headers: { Title: "DalilAlKhair", Tags: "star" } });
      ok = r.ok;
    } catch {}
    S.feedback.unshift({ text, when, name, sent: ok }); S.feedback = S.feedback.slice(0, 50); save("feedback");
    btn.disabled = false; btn.textContent = "إرسال";
    $("#fbText").value = "";
    toast(ok ? "تم إرسال تقييمك، شكرًا لك" : "حُفظت الرسالة على جهازك، وسيُعاد الإرسال عند توفر اتصال");
    if (ok) setTimeout(paintBoard, 800);
  };
}



/* ------------------------------ بطاقة التحديث ------------------------------ */
let updDone = false;
async function updateCard() {
  const box = $("#updBox");
  if (!box || updDone || sessionStorage.getItem("dk.updShown") === "1") return;
  let j = null;
  try {
    const r = await fetch(VURL + "?t=" + Date.now(), { cache: "no-store" });
    j = await r.json();
  } catch { return; }
  const box2 = $("#updBox");
  if (!box2) return;
  if (!j || !j.code || !j.url || !(parseInt(j.code, 10) > APP_VER)) return;
  updDone = true;
  sessionStorage.setItem("dk.updShown", "1");
  box2.className = "card upd";
  box2.innerHTML = `<div class="upd-h"><b>تحديث جديد متاح</b><button class="upd-x" id="updX" aria-label="إغلاق">✕</button></div>
    <div class="upd-s">الإصدار ${esc(j.name || j.code)} جاهز. حدّث التطبيق لتحصل على آخر الإضافات والإصلاحات.</div>
    <button class="btn" id="updGo">تحديث الآن</button>
    <div class="upd-n">سيفتح المتصفح لتحميل النسخة الجديدة، ثم وافق على التثبيت فوق النسخة الحالية.</div>`;
  $("#updX").onclick = () => { box2.remove(); };
  $("#updGo").onclick = () => {
    const u = j.url;
    if (N && N.openUrl) { try { N.openUrl(u); return; } catch {} }
    window.open(u, "_blank");
  };
}

/* ------------------------------ عداد المستخدمين (بدون أي تسجيل دخول) ------------------------------ */
const CNT = "https://abacus.jasoncameron.dev";
const CNT_NS = "dalilalkhair-app";
const CNT_KEY = "installs";
async function countHitOnce() {
  if (ls("counted", false)) return;
  try {
    const r = await fetch(CNT + "/hit/" + CNT_NS + "/" + CNT_KEY, { cache: "no-store" });
    if (r.ok) { const j = await r.json(); if (j && j.value >= 0) { lsSet("counted", true); lsSet("count", { n: j.value, t: Date.now() }); } }
  } catch {}
}
async function countRead() {
  try {
    const r = await fetch(CNT + "/get/" + CNT_NS + "/" + CNT_KEY + "?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    if (j && j.value >= 0) { lsSet("count", { n: j.value, t: Date.now() }); return j.value; }
  } catch {}
  return null;
}
function regCard(n, msg, loading) {
  const cached = ls("count", null);
  const v = (n != null) ? n : (cached ? cached.n : null);
  const t = (n != null) ? Date.now() : (cached ? cached.t : null);
  const when = t ? new Date(t).toLocaleString("ar-EG-u-ca-gregory", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  return `<div class="card" style="text-align:center">
    <div class="t" style="font-weight:700">عدد المستخدمين</div>
    ${v != null ? `<b style="color:var(--green-d);font-size:42px;display:block;line-height:1.2;margin-top:4px">${AR(v)}</b>
      <div class="s" style="color:var(--mut);font-size:12.5px">مستخدم · آخر تحديث ${esc(when)}</div>`
      : `<div class="s" style="color:var(--mut);font-size:12.5px;margin-top:6px">${loading ? "جارٍ القراءة..." : "تعذّر قراءة العدد الآن"}</div>`}
    ${msg ? `<div class="hint" style="margin-top:10px">${esc(msg)}</div>` : ""}
    <button class="btn ghost" id="cntRef" style="margin-top:12px">تحديث العدد</button>
  </div>`;
}
async function paintReg() {
  const box = $("#regBox");
  if (!box) return;
  const cached = ls("count", null);
  box.innerHTML = regCard(null, "", !cached);
  const bind = () => { const b = $("#cntRef"); if (b) b.onclick = () => paintReg(); };
  bind();
  try { await countHitOnce(); } catch {}
  const n = await countRead();
  if (!box.isConnected) return;
  box.innerHTML = regCard(n, n == null && !cached ? "تحتاج اتصالًا بالإنترنت لقراءة العدد" : "", false);
  bind();
}

/* ------------------------------ admin inbox ------------------------------ */
function adminLocked(title, msg, label, fn) {
  view.innerHTML = `<div class="card" style="text-align:center">
    <div class="t" style="font-weight:700">${esc(title)}</div>
    <div class="s" style="color:var(--mut);font-size:13px;margin-top:6px">${esc(msg)}</div>
    <button class="btn" id="lkGo" style="margin-top:12px">${esc(label)}</button>
  </div>`;
  const b = $("#lkGo");
  if (b) b.onclick = fn;
}
async function adminView() {
  try { head("المشرف", true); } catch {}
  let code = null;
  try { code = (typeof S.adminCode === "string" && S.adminCode.length >= 32) ? S.adminCode : null; } catch { code = null; }
  if (!code) {
    adminLocked("خانة المشرف مقفولة", "لم يُعيَّن كود للمشرف على هذا الجهاز بعد.", "تعيين كود المشرف", () => { try { adminSetup(); } catch { location.hash = "#/"; } });
    return;
  }
  let sess = null;
  try { sess = sessionStorage.getItem("dk.admin"); } catch { sess = null; }
  if (sess !== "1") {
    adminLocked("خانة المشرف مقفولة", "أدخل كود المشرف للدخول.", "إدخال الكود", () => { try { adminLogin(); } catch { location.hash = "#/"; } });
    return;
  }
  try { await adminInbox(); }
  catch (e) {
    try { adminLocked("خانة المشرف مقفولة", "حدث خطأ غير متوقع.", "إعادة المحاولة", () => { try { sessionStorage.removeItem("dk.admin"); } catch {} location.hash = "#/"; route(); }); } catch {}
  }
}
function adminSetup() {
  view.innerHTML = `<div class="card">
    <div class="t" style="font-weight:700;margin-bottom:4px">إنشاء رمز المشرف</div>
    <div class="s" style="color:var(--mut);font-size:13px;margin-bottom:12px">تُفتح مرة واحدة على هذا الجهاز. اختر رمزًا سريًا واحفظه — لا توجد طريقة لإعادة تعيينه بعد الحفظ.</div>
    <label class="field"><input id="ac1" type="password" inputmode="numeric" placeholder="رمز من ٤ أرقام على الأقل" /></label>
    <label class="field"><input id="ac2" type="password" inputmode="numeric" placeholder="أعد كتابة الرمز" /></label>
    <button class="btn" id="acSave">حفظ الرمز</button>
  </div>`;
  $("#acSave").onclick = async () => {
    const a = $("#ac1").value.trim(), b = $("#ac2").value.trim();
    if (a.length < 4) { toast("الرمز قصير جدًا"); return; }
    if (a !== b) { toast("الرمزان غير متطابقين"); return; }
    S.adminCode = await hash(a); save("adminCode");
    sessionStorage.setItem("dk.admin", "1");
    toast("تم إنشاء الرمز"); route();
  };
}
function adminLogin() {
  view.innerHTML = `<div class="card" style="text-align:center">
    <div class="t" style="font-weight:700;margin-bottom:10px">خانة المشرف</div>
    <label class="field"><input id="acIn" type="password" inputmode="numeric" placeholder="أدخل رمز المشرف" /></label>
    <button class="btn" id="acGo">دخول</button>
  </div>`;
  $("#acGo").onclick = async () => {
    const v = $("#acIn").value.trim();
    let fails = 0, until = 0;
    try { fails = parseInt(sessionStorage.getItem("dk.fails") || "0", 10) || 0; until = parseInt(sessionStorage.getItem("dk.failsUntil") || "0", 10) || 0; } catch {}
    if (until && Date.now() < until) { toast("محاولات كثيرة، انتظر قليلًا"); return; }
    let ok = false;
    try { ok = (await hash(v)) === S.adminCode; } catch { ok = false; }
    if (ok) { try { sessionStorage.setItem("dk.admin", "1"); sessionStorage.removeItem("dk.fails"); sessionStorage.removeItem("dk.failsUntil"); } catch {} route(); return; }
    fails++;
    try {
      sessionStorage.setItem("dk.fails", String(fails));
      if (fails >= 5) { sessionStorage.setItem("dk.failsUntil", String(Date.now() + 60000)); sessionStorage.setItem("dk.fails", "0"); toast("محاولات كثيرة، انتظر دقيقة"); }
      else toast("رمز غير صحيح");
    } catch { toast("رمز غير صحيح"); }
  };
}
async function adminInbox() {
  view.innerHTML = `<div id="regBox"><div class="card" style="text-align:center"><div class="hint">جارٍ جلب عدد المسجلين...</div></div></div><div id="inboxBox"><div class="hint">جارٍ جلب الرسائل...</div></div>`;
  paintReg();
  let msgs = [];
  try {
    const r = await fetch(NT + "/json?poll=1&since=all");
    const txt = await r.text();
    msgs = txt.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .filter((e) => e && e.event === "message" && e.message).map((e) => ({ text: e.message.replace(/\n#d:[a-z0-9]+\s*$/, ""), t: e.time }));
  } catch {}
  msgs.sort((a, b) => b.t - a.t);
  const ib = $("#inboxBox") || view;
  ib.innerHTML = `
  <div class="card" style="text-align:center">
    <div class="t" style="font-weight:700">صندوق المشرف</div>
    <div class="s" style="color:var(--mut);font-size:12.5px;margin-top:4px">الرسائل الواردة من التطبيق. يحتفظ الخادم المجاني بالرسائل نحو ١٢ ساعة، وما ترسله من هذا الجهاز محفوظ هنا دائمًا.</div>
    <button class="btn ghost" id="adRef" style="margin-top:12px">تحديث</button>
  </div>
  ${msgs.length ? msgs.map((m) => `<div class="log-item"><div class="m">${esc(m.text)}</div><div class="d">${new Date(m.t * 1000).toLocaleString("ar-EG-u-ca-gregory")}</div></div>`).join("") : `<div class="empty">لا توجد رسائل جديدة الآن</div>`}
  ${S.feedback.length ? `<div class="sec-row"><h2>رسائل هذا الجهاز</h2></div>` + S.feedback.map((f) => `<div class="log-item"><div class="m">${esc(f.text)}</div><div class="d">${esc(f.when)}${f.sent ? " · أُرسلت" : " · لم تُرسل"}</div></div>`).join("") : ""}
  <button class="btn ghost" id="adOut" style="margin-top:8px">خروج من المشرف</button>`;
  $("#adRef").onclick = () => route();
  $("#adOut").onclick = () => { sessionStorage.removeItem("dk.admin"); toast("تم الخروج"); location.hash = "#/menu"; };
}

/* ------------------------------ auto download banner ------------------------------ */
let autoRun = false;
async function autoBanner() {
  const rec = await load("reciters").catch(() => []);
  cacheReciters = rec;
  const auto = rec.filter((r) => r.auto);
  if (!auto.length) return;
  const pending = [];
  for (const r of auto) if (!S.downloads["full_" + r.id]) pending.push(r);
  if (!pending.length || (location.hash || "#/") !== "#/") return;
  const r = pending[0];
  const box = document.createElement("div");
  box.className = "card"; box.id = "autoBox"; box.style.marginTop = "14px";
  box.innerHTML = `<div style="display:flex;align-items:center;gap:10px">
    <div class="grow" style="flex:1;text-align:right"><div class="t" style="font-weight:700;font-size:14px">تلاوات ${esc(r.name)}</div>
    <div class="s" style="color:var(--mut);font-size:12px" id="autoMsg">جاهزة للتحميل التلقائي على الواي فاي</div></div>
    <button class="btn sm" id="autoGo">تحميل</button></div>`;
  $(".view").appendChild(box);
  $("#autoGo").onclick = async (e) => {
    if (autoRun) { autoRun = false; e.target.textContent = "تحميل"; $("#autoMsg").textContent = "تم الإيقاف المؤقت"; return; }
    autoRun = true; e.target.textContent = "إيقاف";
    const q = await load("index");
    let i = 0;
    for (const s of q.surahs) {
      if (!autoRun) return;
      i++;
      $("#autoMsg") && ($("#autoMsg").textContent = `جارٍ التحميل ${AR(i)} من ${AR(114)}`);
      if (await isDownloaded(r.id, s.n)) continue;
      await downloadOne(r.id, s.n);
    }
    S.downloads["full_" + r.id] = true; save("downloads"); autoRun = false;
    $("#autoMsg") && ($("#autoMsg").textContent = "تم تحميل التلاوات كاملة");
    toast("تم تحميل تلاوات " + r.name);
  };
}

/* ------------------------------ boot ------------------------------ */
applyNight();
function showFatalJs(e) {
  try {
    const v = document.getElementById("view");
    if (!v || v.children.length) return;
    v.innerHTML = '<div class="card"><b>تعذّر فتح الشاشة</b><div style="font-size:12px;direction:ltr;text-align:left;margin-top:8px;word-break:break-all">' + esc(String((e && (e.stack || e.message)) || e)) + '</div></div>';
  } catch (_) {}
}
window.addEventListener("error", (ev) => { try { showFatalJs(ev.error || ev.message); } catch (_) {} });
window.addEventListener("unhandledrejection", (ev) => { try { showFatalJs(ev.reason); } catch (_) {} });
(async () => {
  try { cacheReciters = await load("reciters"); } catch {}
  try { route(); } catch (e) { showFatalJs(e); }
  try { countHitOnce(); } catch {}
  syncNative();
  setTimeout(() => { if ((location.hash || "#/") === "#/") autoBanner().catch(() => {}); }, 1200);
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  if (!N && "Notification" in window && Notification.permission === "default") setTimeout(() => Notification.requestPermission().catch(() => {}), 4000);
})();
window.addEventListener("online", () => { syncNative(); });

let pageIdx = null;
function buildPageIdx(q) {
  if (pageIdx) return pageIdx;
  pageIdx = {};
  for (const s of q) for (const a of s.ayahs) { (pageIdx[a.p] = pageIdx[a.p] || []).push({ s, a }); }
  return pageIdx;
}
let tafData = null;
let flipDir = 0;
async function tafOf(sn) {
  if (!tafData) tafData = await load("tafsir").catch(() => []);
  return (tafData[sn - 1] || []);
}
function ayahMark(n) { return `<span class="num">${AR(n)}</span>`; }
async function pageView(p, mode) {
  const q = await load("quran");
  const idx = buildPageIdx(q);
  p = Math.max(1, Math.min(604, p || 1));
  const items = idx[p] || [];
  if (!items.length) { location.hash = "#/quran"; return; }
  mode = mode || S.pmode || "mushaf";
  S.pmode = mode; save("pmode");
  S.lastPage = p; save("lastPage");
  const firstS = items[0].s, lastS = items[items.length - 1].s;
  head(firstS.name === lastS.name ? firstS.name : firstS.name + " — " + lastS.name, true);
  navMark("reader");
  const bodyHtml = items.map(({ s, a }) => {
    const head1 = a.n === 1 ? `<div class="sur-head">سُورَةُ ${esc(s.name)}</div>` + (s.n !== 1 && s.n !== 9 ? '<div class="bism">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>' : "") : "";
    return head1 + `<span class="ayah" data-s="${s.n}" data-a="${a.n}" id="a${a.n}">${esc(a.t.replace(/^\ufeff/, ""))}${ayahMark(a.n)}</span> `;
  }).join("");
  view.innerHTML = `
  <div class="ptabs">
    <button class="ptab ${mode === "mushaf" ? "on" : ""}" data-m="mushaf">المصحف</button>
    <button class="ptab ${mode === "tafsir" ? "on" : ""}" data-m="tafsir">التفسير</button>
    <span class="grow"></span>
    <button class="pfs" id="pfPlus" aria-label="تكبير">A+</button>
    <button class="pfs" id="pfMinus" aria-label="تصغير">A−</button>
  </div>
  ${mode === "tafsir" || S.flipHint ? "" : `<div class="flip-hint" id="flipHint"><b>تقليب الصفحات:</b> اسحب الصفحة يمينًا أو يسارًا، أو اضغط على طرفها.<button id="fhX">فهمت</button></div>`}
  <div class="mushaf book ${mode === "tafsir" ? "tf" : ""} ${flipDir > 0 ? "flip-r" : flipDir < 0 ? "flip-l" : ""}" id="mushaf">
    <div class="mushaf-head"><span>${esc(firstS.name)}</span><span>${AR(p)}</span></div>
    <div class="mushaf-body" id="mb">${mode === "tafsir" ? '<div class="hint">جارٍ تحميل التفسير...</div>' : bodyHtml}</div>
    <div class="mushaf-foot">
      <button id="pgPrev" aria-label="السابق">›</button>
      <span>صفحة ${AR(p)} من ${AR(604)}</span>
      <button id="pgNext" aria-label="التالي">‹</button>
    </div>
  </div>`;
  $$(".ptab").forEach((b) => (b.onclick = () => { location.hash = "#/quran/p/" + p + (b.dataset.m === "tafsir" ? "/tafsir" : ""); }));
  const go = (d) => { flipDir = d; const n = p + d; if (n < 1 || n > 604) { toast(n < 1 ? "أول صفحة" : "آخر صفحة"); return; } location.hash = "#/quran/p/" + n + (mode === "tafsir" ? "/tafsir" : ""); };
  $("#pgPrev").onclick = () => go(-1);
  $("#pgNext").onclick = () => go(1);
  const setFont = (d) => { S.mfont = Math.max(-3, Math.min(6, (S.mfont || 0) + d)); save("mfont"); applyPFont(); };
  $("#pfPlus").onclick = () => setFont(1);
  $("#pfMinus").onclick = () => setFont(-1);
  const fh = $("#fhX"); if (fh) fh.onclick = () => { S.flipHint = 1; save("flipHint"); const e = $("#flipHint"); if (e) e.remove(); };
  function applyPFont() {
    const ff = S.mfont || 0;
    $$(".mushaf-body .ayah").forEach((e) => (e.style.fontSize = (20 + ff * 2.5) + "px"));
    $$(".mushaf-body .tf-ayah").forEach((e) => (e.style.fontSize = (21 + ff * 2) + "px"));
    $$(".mushaf-body .tf-body").forEach((e) => (e.style.fontSize = (16 + ff * 1.5) + "px"));
  }
  if (mode === "tafsir") {
    const parts = [];
    for (const { s, a } of items) {
      const tf = await tafOf(s.n);
      const t = tf[a.n - 1] || "";
      parts.push(`<div class="tf-item"><div class="tf-ayah">${esc(a.t.replace(/^\ufeff/, ""))} ${ayahMark(a.n)}<span class="tf-ref">${esc(s.name)}: ${AR(a.n)}</span></div><div class="tf-body">${esc(t || "لا يتوفر تفسير لهذه الآية.")}</div></div>`);
    }
    const mb = $("#mb");
    if (mb) { mb.innerHTML = parts.join(""); applyPFont(); }
  } else {
    applyPFont();
    const mb = $("#mb");
    if (mb) {
      const zNext = document.createElement("div"); zNext.className = "pgz next";
      const zPrev = document.createElement("div"); zPrev.className = "pgz prev";
      zNext.onclick = () => go(1); zPrev.onclick = () => go(-1);
      mb.appendChild(zNext); mb.appendChild(zPrev);
      let sx = 0, sy = 0, moved = false;
      mb.addEventListener("touchstart", (e) => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; moved = false; }, { passive: true });
      mb.addEventListener("touchmove", () => { moved = true; }, { passive: true });
      mb.addEventListener("touchend", (e) => {
        const t = e.changedTouches[0];
        const dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx < 0) go(1); else go(-1); }
        else if (!moved && Math.abs(dx) < 12) { const r = mb.getBoundingClientRect(); const x = t.clientX - r.left; if (x < r.width * 0.33) go(1); else if (x > r.width * 0.67) go(-1); }
      }, { passive: true });
    }
  }
}

/* ------------------------------ قصص الأنبياء ------------------------------ */
async function prophetsView() {
  head("قصص الأنبياء", true);
  const list = await load("prophets");
  view.innerHTML = `<div class="hint" style="margin-bottom:12px">قصص مطوّلة لكل نبي، بأحداثها وآياتها بنصّها ودروسها، مستندة إلى القرآن الكريم.</div>
  <div class="list">${list.map((p, i) => `<a class="row" href="#/prophets/${p.id}">
    <span class="chev">${ICON.left}</span>
    <span class="grow"><span class="t">${esc(p.name)}</span><span class="s">${esc(p.title)}${p.place ? " · " + esc(p.place) : ""}</span></span>
    <span class="pnum">${AR(i + 1)}</span></a>`).join("")}</div>`;
}
async function prophetView(id) {
  const list = await load("prophets");
  const p = list.find((x) => x.id === id);
  if (!p) { location.hash = "#/prophets"; return; }
  head(p.name, true);
  const secs = p.sections || [{ h: "", p: p.story || [], ay: [] }];
  view.innerHTML = `<div class="card" style="text-align:center">
      <div style="font-family:'ArefRuqaa',serif;font-size:30px;color:var(--green-d);line-height:1.6">${esc(p.name)}</div>
      <div class="s" style="color:var(--mut);font-size:13px">${esc(p.title)}</div>
      ${p.place ? `<div class="s" style="color:var(--mut);font-size:12px;margin-top:2px">${esc(p.place)} · ${esc(p.era)}</div>` : ""}
    </div>
    ${secs.map((s) => `<div class="psec">${s.h ? `<div class="psec-h">${esc(s.h)}</div>` : ""}
      ${(s.p || []).map((x) => `<p class="story-p">${esc(x)}</p>`).join("")}
      ${(s.ay || []).map((a) => `<div class="ayah-b"><div class="ayah-t">${esc(a.t)}</div><div class="ayah-r">${esc(a.r)}</div></div>`).join("")}
    </div>`).join("")}
    <div class="card"><div class="t" style="font-weight:700;margin-bottom:8px">من دروس القصة</div>
      ${p.lessons.map((l) => `<div class="lesson">• ${esc(l)}</div>`).join("")}</div>
    <div class="card"><div class="t" style="font-weight:700;margin-bottom:6px">المراجع</div>
      <div class="s" style="color:var(--ink-2);font-size:13.5px;line-height:2">${p.refs.map((r) => esc(r)).join(" · ")}</div></div>
    <div style="height:20px"></div>`;
}

/* ------------------------------ التحديثات ------------------------------ */
async function updatesView() {
  head("التحديثات", true);
  const list = await load("updates");
  S.seenUpdates = VN; save("seenUpdates");
  const base = "https://abdelrhmanbilal6001-creator.github.io/wathakkir/";
  view.innerHTML = `<div class="hint" style="margin-bottom:12px">أنت الآن على الإصدار <b>${esc(VN)}</b>. كل نسخة جديدة تُسجَّل هنا: رقمها وتاريخها وما تغيّر فيها، ويمكنك تحميل أي نسخة من زر التحميل.</div>
  ${list.map((u, i) => {
    const url = base + "dalil-alkhair-" + encodeURIComponent(u.v) + ".apk";
    return `<div class="card upd-item">
    <div class="upd-top"><a class="upd-v" href="${url}" data-apk="1"><b>الإصدار ${esc(u.v)}</b></a><span>${esc(u.d)}</span>${i === 0 ? '<span class="newdot"><i class="pd"></i>جديد</span>' : ""}</div>
    ${u.items.map((x) => `<div class="upd-li">• ${esc(x)}</div>`).join("")}
    <a class="upd-dl" href="${url}" data-apk="1">${ICON.dl}<span>تحميل نسخة ${esc(u.v)} (APK)</span></a>
  </div>`;
  }).join("")}`;
  $$('[data-apk]').forEach((a) => (a.onclick = (e) => {
    const u = a.getAttribute("href");
    if (window.DalilNative && DalilNative.openUrl) { e.preventDefault(); DalilNative.openUrl(u); }
  }));
}

