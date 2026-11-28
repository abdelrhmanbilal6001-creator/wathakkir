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
const NAMES = [
["الرَّحْمَنُ","ذو الرحمة الواسعة التي تعمّ جميع المخلوقات."],
["الرَّحِيمُ","الذي يوصل رحمته إلى عباده المؤمنين."],
["الْمَلِكُ","المالك لكل شيء، المتصرف في ملكه كيف يشاء."],
["الْقُدُّوسُ","المنزَّه عن كل نقص وعيب."],
["السَّلَامُ","السالم من كل عيب ونقص، ومنه السلامة لعباده."],
["الْمُؤْمِنُ","الذي يصدّق رسله بالآيات، ويؤمّن عباده من الظلم."],
["الْمُهَيْمِنُ","الرقيب الشاهد على كل شيء، الحافظ له."],
["الْعَزِيزُ","الغالب الذي لا يُغلب، القويّ الذي لا يُقهر."],
["الْجَبَّارُ","الذي يجبر الكسير، وله القهر والعلو."],
["الْمُتَكَبِّرُ","المتعالي عن صفات الخلق، ذو الكبرياء."],
["الْخَالِقُ","الذي أوجد الخلق من العدم وقدّرهم."],
["الْبَارِئُ","الذي خلق الخلق سليمًا من التفاوت والعيب."],
["الْمُصَوِّرُ","الذي صوّر المخلوقات على هيئات مختلفة."],
["الْغَفَّارُ","كثير المغفرة يستر الذنوب مرة بعد مرة."],
["الْقَهَّارُ","الغالب لكل شيء، الذي خضع له كل شيء."],
["الْوَهَّابُ","كثير العطاء، يعطي بلا مقابل."],
["الرَّزَّاقُ","الذي يرزق جميع المخلوقات ويكفيهم."],
["الْفَتَّاحُ","الذي يفتح أبواب الرزق والرحمة، ويحكم بين عباده."],
["الْعَلِيمُ","الذي أحاط علمه بكل شيء ظاهرًا وباطنًا."],
["الْقَابِضُ","الذي يقبض الرزق والأرواح بحكمته."],
["الْبَاسِطُ","الذي يبسط الرزق والرحمة لمن يشاء."],
["الْخَافِضُ","الذي يخفض من يشاء بعدله."],
["الرَّافِعُ","الذي يرفع من يشاء بفضله."],
["الْمُعِزُّ","الذي يعزّ من يشاء من عباده."],
["الْمُذِلُّ","الذي يُذلّ من يشاء بعدله وحكمته."],
["السَّمِيعُ","الذي يسمع كل صوت، سرًّا كان أو جهرًا."],
["الْبَصِيرُ","الذي يرى كل شيء، دقيقه وجليله."],
["الْحَكَمُ","الذي يحكم بين خلقه بالحق، وإليه الحكم."],
["الْعَدْلُ","المنزّه عن الظلم، يضع كل شيء في موضعه."],
["اللَّطِيفُ","الرفيق بعباده، العالم بدقائق الأمور."],
["الْخَبِيرُ","العالم ببواطن الأمور وخفاياها."],
["الْحَلِيمُ","الذي لا يعجل بالعقوبة، ويمهل عباده."],
["الْعَظِيمُ","الذي له العظمة والجلال في ذاته وصفاته."],
["الْغَفُورُ","الذي يستر الذنوب ويتجاوز عنها."],
["الشَّكُورُ","الذي يثيب على العمل القليل بالجزاء الكثير."],
["الْعَلِيُّ","الذي له العلو المطلق ذاتًا وقدرًا وقهرًا."],
["الْكَبِيرُ","الذي له الكبرياء، وكل شيء دونه."],
["الْحَفِيظُ","الذي يحفظ خلقه وأعمالهم، ولا يغيب عنه شيء."],
["الْمُقِيتُ","الذي يعطي كل مخلوق قوته وما يحتاج إليه."],
["الْحَسِيبُ","الكافي عباده، والمحاسب لهم على أعمالهم."],
["الْجَلِيلُ","ذو الجلال والعظمة وكمال الصفات."],
["الْكَرِيمُ","كثير الخير والعطاء، يعطي بلا حساب."],
["الرَّقِيبُ","الذي يراقب أعمال عباده، لا يغفل عنهم."],
["الْمُجِيبُ","الذي يجيب دعوة الداعي إذا دعاه."],
["الْوَاسِعُ","الذي وسع علمه ورحمته وفضله كل شيء."],
["الْحَكِيمُ","الذي يضع الأمور مواضعها، وله الحكمة البالغة."],
["الْوَدُودُ","الذي يحب أولياءه ويحبونه."],
["الْمَجِيدُ","ذو المجد والعظمة والكرم الواسع."],
["الْبَاعِثُ","الذي يبعث الخلق يوم القيامة، ويبعث الرسل."],
["الشَّهِيدُ","المطّلع على كل شيء، الشاهد على أعمال العباد."],
["الْحَقُّ","الثابت وجوده، وكل ما سواه زائل."],
["الْوَكِيلُ","الذي يتولى أمور عباده ويكفيهم، ومن توكل عليه كفاه."],
["الْقَوِيُّ","الذي له القوة الكاملة، لا يعجزه شيء."],
["الْمَتِينُ","شديد القوة الذي لا يلحقه ضعف."],
["الْوَلِيُّ","الناصر والمتولي لأمور المؤمنين."],
["الْحَمِيدُ","المحمود في ذاته وأفعاله وصفاته."],
["الْمُحْصِي","الذي أحصى كل شيء عددًا، فلا يخفى عليه شيء."],
["الْمُبْدِئُ","الذي بدأ خلق الأشياء وأوجدها ابتداءً."],
["الْمُعِيدُ","الذي يعيد الخلق بعد فنائهم."],
["الْمُحْيِي","الذي يهب الحياة للمخلوقات."],
["الْمُمِيتُ","الذي يُنهي حياة الخلق بأمره."],
["الْحَيُّ","الذي له الحياة الكاملة التي لا يلحقها فناء."],
["الْقَيُّومُ","القائم بنفسه، المقيم لغيره."],
["الْوَاجِدُ","الغني الذي لا يفقد شيئًا ولا يعجزه شيء."],
["الْمَاجِدُ","الواسع الكرم، العظيم الشأن."],
["الْوَاحِدُ","المتفرد بالكمال، لا شريك له."],
["الْأَحَدُ","الذي لا مثيل له ولا نظير."],
["الصَّمَدُ","الذي يقصده الخلق في حاجاتهم، وهو غني عنهم."],
["الْقَادِرُ","الذي لا يعجزه شيء، يفعل ما يشاء."],
["الْمُقْتَدِرُ","كامل القدرة، لا يمتنع عليه شيء."],
["الْمُقَدِّمُ","الذي يقدّم من يشاء بحكمته."],
["الْمُؤَخِّرُ","الذي يؤخّر من يشاء بحكمته."],
["الْأَوَّلُ","الذي ليس قبله شيء."],
["الْآخِرُ","الذي ليس بعده شيء."],
["الظَّاهِرُ","الذي ليس فوقه شيء، الظاهر بأدلته."],
["الْبَاطِنُ","الذي ليس دونه شيء، المحيط بالخفايا."],
["الْوَالِي","المتصرف في خلقه، المدبر لأمورهم."],
["الْمُتَعَالِي","المتنزّه عن كل نقص، العالي على خلقه."],
["الْبَرُّ","كثير الإحسان واللطف بعباده."],
["التَّوَّابُ","الذي يقبل توبة التائبين ويوفّق لها."],
["الْمُنْتَقِمُ","الذي يعاقب من يستحق العقاب بعدله."],
["الْعَفُوُّ","الذي يمحو الذنوب ويتجاوز عن العقوبة."],
["الرَّؤُوفُ","شديد الرحمة والرأفة بعباده."],
["مَالِكُ الْمُلْكِ","المتصرف في ملكه كيف يشاء، يؤتي الملك من يشاء."],
["ذُو الْجَلَالِ وَالْإِكْرَامِ","صاحب العظمة والكبرياء، وصاحب الفضل والإكرام."],
["الْمُقْسِطُ","العادل الذي ينصف المظلوم من الظالم."],
["الْجَامِعُ","الذي يجمع الخلق ليوم الحساب، ويجمع الكمال لنفسه."],
["الْغَنِيُّ","المستغني عن كل أحد، وكل أحد محتاج إليه."],
["الْمُغْنِي","الذي يغني من يشاء من عباده."],
["الْمَانِعُ","الذي يمنع عن عباده ما يضرّهم بحكمته."],
["الضَّارُّ","الذي يقدّر الضرر على من يشاء بحكمته."],
["النَّافِعُ","الذي يقدّر النفع والخير لمن يشاء."],
["النُّورُ","الذي نوّر السماوات والأرض، ومنه الهداية."],
["الْهَادِي","الذي يهدي عباده إلى الحق وإلى مصالحهم."],
["الْبَدِيعُ","الذي أبدع الخلق على غير مثال سابق."],
["الْبَاقِي","الذي لا يفنى، الدائم بلا انتهاء."],
["الْوَارِثُ","الذي يبقى بعد فناء الخلق، وترجع إليه الأملاك."],
["الرَّشِيدُ","الذي أرشد الخلق، وتصرفاته كلها سديدة."],
["الصَّبُورُ","الذي لا يعاجل العصاة بالعقوبة، بل يمهلهم."],
];
const ICONS = {
  quran: '<path d="M32 18c-6-4-14-5-22-3v30c8-2 16-1 22 3z" fill="url(#gGold)"/><path d="M32 18c6-4 14-5 22-3v30c-8-2-16-1-22 3z" fill="url(#gGold2)"/><path d="M32 18v30" stroke="#8a6a1f" stroke-width="2"/><path d="M14 22c5-1 10 0 14 2M14 30c5-1 10 0 14 2M50 22c-5-1-10 0-14 2M50 30c-5-1-10 0-14 2" stroke="#fff8" stroke-width="2" fill="none" stroke-linecap="round"/>',
  reciters: '<path d="M12 38V32a20 20 0 0 1 40 0v6" fill="none" stroke="url(#gGold)" stroke-width="5" stroke-linecap="round"/><rect x="8" y="36" width="12" height="18" rx="6" fill="url(#gBlue)"/><rect x="44" y="36" width="12" height="18" rx="6" fill="url(#gBlue)"/><ellipse cx="12" cy="41" rx="2.5" ry="4" fill="#fff6"/><ellipse cx="48" cy="41" rx="2.5" ry="4" fill="#fff6"/>',
  adhkar: '<path d="M42 8A24 24 0 1 0 42 56A18 18 0 1 1 42 8z" fill="url(#gGold)"/><path d="M47 22l2.4 5 5.4.6-4 3.7 1.1 5.4-4.9-2.7-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" fill="url(#gGold2)"/><path d="M16 26c2-6 7-10 12-12" stroke="#fff9" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  prayer: '<rect x="8" y="34" width="48" height="22" rx="3" fill="url(#gBlue)"/><path d="M14 34c0-12 9-18 18-18s18 6 18 18z" fill="url(#gGold)"/><path d="M32 8v8" stroke="#c9a95a" stroke-width="3"/><circle cx="32" cy="8" r="2.5" fill="#e6c97a"/><path d="M27 56V44a5 5 0 0 1 10 0v12z" fill="#0a1a33"/><path d="M20 26c3-5 7-7 12-7" stroke="#fff9" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="4" y="22" width="5" height="34" rx="2" fill="url(#gGold2)"/><rect x="55" y="22" width="5" height="34" rx="2" fill="url(#gGold2)"/>',
  qibla: '<circle cx="32" cy="32" r="24" fill="url(#gBlue)" stroke="url(#gGold)" stroke-width="4"/><path d="M32 12l7 20-7 20-7-20z" fill="url(#gGold)"/><path d="M32 12l7 20H25z" fill="#fff5"/><circle cx="32" cy="32" r="3.5" fill="#0a1a33"/>',
  tasbih: '<g fill="url(#gGold)"><circle cx="32" cy="10" r="5"/><circle cx="46" cy="16" r="5"/><circle cx="52" cy="30" r="5"/><circle cx="46" cy="44" r="5"/><circle cx="18" cy="44" r="5"/><circle cx="12" cy="30" r="5"/><circle cx="18" cy="16" r="5"/></g><circle cx="32" cy="50" r="5" fill="url(#gGold2)"/><path d="M32 55v7" stroke="#c9a95a" stroke-width="3" stroke-linecap="round"/><g fill="#fff7"><circle cx="30.5" cy="8.5" r="1.5"/><circle cx="44.5" cy="14.5" r="1.5"/><circle cx="16.5" cy="14.5" r="1.5"/></g>',
  bookmarks: '<path d="M16 8h32a3 3 0 0 1 3 3v46l-19-13-19 13V11a3 3 0 0 1 3-3z" fill="url(#gGold)"/><path d="M22 14h20" stroke="#fff8" stroke-width="3" stroke-linecap="round"/>',
  me: '<circle cx="32" cy="22" r="11" fill="url(#gGold)"/><path d="M10 56c2-14 12-20 22-20s20 6 22 20z" fill="url(#gBlue)"/><ellipse cx="28" cy="18" rx="4" ry="3" fill="#fff6"/>',
  plog: '<rect x="12" y="8" width="40" height="48" rx="5" fill="url(#gBlue)" stroke="url(#gGold)" stroke-width="3"/><path d="M20 22l4 4 7-8M20 36l4 4 7-8M20 50h24" fill="none" stroke="url(#gGold)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 24h10M36 38h10" stroke="#fff9" stroke-width="3" stroke-linecap="round"/>',
  names: '<path d="M32 4l7 11 13-2-2 13 11 7-11 7 2 13-13-2-7 11-7-11-13 2 2-13-11-7 11-7-2-13 13 2z" fill="url(#gGold)"/><circle cx="32" cy="32" r="12" fill="url(#gBlue)"/><path d="M26 34c3 4 9 4 12 0M32 24v6" stroke="url(#gGold)" stroke-width="3" fill="none" stroke-linecap="round"/>',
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
const READ = { "mq-abdulbasit": 53, "mq-sudais": 54, "mq-yasser": 92, "mq-minshawi": 112 };
const audio = new Audio();
let mp = null; // الحالة الحالية للتشغيل
function stopAudio() { audio.pause(); audio.removeAttribute("src"); mp = null; renderMini(); }
function renderMini() {
  const m = $("#mini"); if (!m) return;
  if (!mp) { m.hidden = true; document.body.classList.remove("has-mini"); return; }
  m.hidden = false; document.body.classList.add("has-mini");
  $("#miTitle").textContent = mp.name + " · " + reciterName(mp.id) + (mp.ay ? " · آية " + AR(mp.ay[mp.i].numberInSurah) : "");
  $("#miPlay").textContent = audio.paused ? "تشغيل" : "إيقاف";
  const pa = $("#pAyah"); if (pa && mp.ay) pa.textContent = mp.ay[mp.i].text;
}
async function playSurah(id, n, auto = true) {
  const key = id + "/" + n;
  if (mp && mp.key === key) { renderMini(); return; }
  audio.pause();
  const sl = await getSurahs(); const sd = sl.find((x) => x.number === n);
  const base = reciterBase(id);
  const st = { id, n, key, name: sd.name, ay: null, i: 0 };
  if (base) {
    mp = st; audio.src = `${base}${String(n).padStart(3, "0")}.mp3`;
    const rd = READ[id];
    if (rd) fetch(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${n}&read=${rd}`).then((r) => r.json()).then((j) => {
      if (mp === st && Array.isArray(j) && j.length) st.tm = j.map((x) => ({ a: +x.ayah, s: +x.start_time, page: x.page ? parseInt((String(x.page).match(/(\d+)\.svg/) || [])[1], 10) : null })).sort((u, v) => u.s - v.s);
    }).catch(() => {});
  }
  else {
    const d = await api(`https://api.alquran.cloud/v1/surah/${n}/${id}`);
    st.ay = d.ayahs; mp = st; audio.src = st.ay[0].audio;
  }
  renderMini();
  if (auto) audio.play().catch(() => toast("اضغط زر التشغيل"));
}
function miStep(dir) {
  if (!mp) return;
  const w = !audio.paused;
  if (mp.ay) { const j = mp.i + dir; if (j >= 0 && j < mp.ay.length) { mp.i = j; audio.src = mp.ay[j].audio; renderMini(); if (w) audio.play().catch(() => {}); } else if (dir > 0 && mp.n < 114) playSurah(mp.id, mp.n + 1); }
  else { const k = mp.n + dir; if (k >= 1 && k <= 114) playSurah(mp.id, k); }
}
audio.addEventListener("ended", () => {
  if (!mp) return;
  if (mp.ay) { if (mp.i < mp.ay.length - 1) { mp.i++; audio.src = mp.ay[mp.i].audio; renderMini(); audio.play().catch(() => {}); } else if (mp.n < 114) playSurah(mp.id, mp.n + 1); else renderMini(); }
  else if (mp.n < 114) playSurah(mp.id, mp.n + 1); else renderMini();
});
audio.addEventListener("play", renderMini); audio.addEventListener("pause", renderMini);
audio.addEventListener("timeupdate", () => { const s = $("#miSeek"); if (s && audio.duration && !mp?.ay) { s.value = Math.floor((audio.currentTime / audio.duration) * 1000); } else if (s && mp?.ay) { s.value = Math.floor(((mp.i + (audio.duration ? audio.currentTime / audio.duration : 0)) / mp.ay.length) * 1000); } });
$("#miPlay").onclick = () => { if (audio.paused) audio.play().catch(() => toast("تعذّر التشغيل")); else audio.pause(); };
$("#miNext").onclick = () => miStep(1);
$("#miPrev").onclick = () => miStep(-1);
$("#miClose").onclick = stopAudio;
$("#miSeek").oninput = (e) => { if (!mp || mp.ay || !audio.duration) return; audio.currentTime = (e.target.value / 1000) * audio.duration; };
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
      <a class="hero-btn" href="${lr ? (lr.p ? "#/page/" + lr.p : "#/surah/" + lr.n + "/" + (lr.a || 1)) : "#/quran"}">${lr ? "متابعة" : "ابدأ القراءة"}</a>
    </div>
    <div class="hero-art">${ic("quran", 96)}</div>
  </section>
  <a class="card name-mini" href="#/names"><span class="nh-l">اسم اليوم</span><b>${esc(nameOfDay().n[0])}</b><small>${esc(nameOfDay().n[1])}</small></a>
  <h3 class="sec">أنوار الإيمان بين يديك</h3>
  <div class="grid">
    <a class="tile" href="#/quran">${ic("quran")}<b>المصحف</b></a>
    <a class="tile" href="#/reciters">${ic("reciters")}<b>القرّاء</b></a>
    <a class="tile" href="#/adhkar">${ic("adhkar")}<b>الأذكار</b></a>
    <a class="tile" href="#/prayer">${ic("prayer")}<b>الصلاة</b></a>
    <a class="tile" href="#/qibla">${ic("qibla")}<b>القبلة</b></a>
    <a class="tile" href="#/plog">${ic("plog")}<b>سجل الصلاة</b></a>
    <a class="tile" href="#/names">${ic("names")}<b>أسماء الله الحسنى</b></a>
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
  head("المصحف", false);
  view.innerHTML = `<p class="center mut">اختر طريقة القراءة</p>
    <div class="modes">
      <a class="mode" href="#/qlist/read"><span class="mode-t">قراءة فقط</span><span class="mode-d">صفحات المصحف الشريف وحدها، بلا إضافات.</span></a>
      <a class="mode" href="#/qlist/tafsir"><span class="mode-t">قراءة مع توضيح المعاني والتفسير</span><span class="mode-d">صفحة المصحف وتحتها تفسير الصفحة. اضغط على أي آية لإظهار تفسيرها.</span></a>
    </div>`;
}
function qlist(mode) {
  data.mushafMode = mode === "tafsir" ? "tafsir" : "read"; save();
  const lr = data.lastRead;
  surahList((n) => "#/surah/" + n, data.mushafMode === "tafsir" ? "المصحف مع التفسير" : "المصحف (قراءة فقط)", lr ? `<a class="hero-btn wide" href="${lr.p ? "#/page/" + lr.p : "#/surah/" + lr.n + "/" + (lr.a || 1)}">أكمل من ${esc(lr.name)} آية ${AR(lr.a || 1)}</a>` : "");
}

const START = [1,2,50,77,106,128,151,177,187,208,221,235,249,255,262,267,282,293,305,312,322,332,342,350,359,367,377,385,396,404,411,415,418,428,434,440,446,453,458,467,477,483,489,496,499,502,507,511,515,518,520,523,526,528,531,534,537,542,545,549,551,553,554,556,558,560,562,564,566,568,570,572,574,575,577,578,580,582,583,585,586,587,587,589,590,591,591,592,593,594,595,595,596,596,597,597,598,598,599,599,600,600,601,601,601,602,602,602,603,603,603,604,604,604];
const pageCache = new Map();
async function getPage(p) {
  if (!pageCache.has(p)) pageCache.set(p, api(`https://api.alquran.cloud/v1/page/${p}/quran-uthmani`).catch((e) => { pageCache.delete(p); throw e; }));
  return pageCache.get(p);
}
let shownPage = null, followPage = null, flipDir = 0;
const MAXPX = [0, 17, 20, 24, 28];

async function surah(n, startAyah) {
  view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  let p = START[n - 1] || 1;
  if (startAyah > 1) { try { p = (await api(`https://api.alquran.cloud/v1/ayah/${n}:${startAyah}`)).page; } catch {} }
  history.replaceState(null, "", "#/page/" + p);
  pageView(p);
}

function curAyah() {
  if (!mp) return null;
  if (mp.ay) { const x = mp.ay[mp.i]; return { n: mp.n, a: x.numberInSurah, page: x.page }; }
  if (!mp.tm) return null;
  const t = audio.currentTime * 1000; let c = null;
  for (const x of mp.tm) { if (x.a > 0 && x.s <= t) c = x; else if (x.s > t) break; }
  return c ? { n: mp.n, a: c.a, page: c.page } : null;
}
let lastCurKey = "";
function syncCur() {
  const c = curAyah();
  document.querySelectorAll(".ay.cur").forEach((e) => e.classList.remove("cur"));
  if (!c) return;
  const el = document.getElementById(`y${c.n}_${c.a}`); if (el) el.classList.add("cur");
  const k = c.n + ":" + c.a;
  if (k !== lastCurKey) {
    lastCurKey = k;
    if (shownPage !== null && followPage === shownPage && c.page && c.page !== shownPage && location.hash.startsWith("#/page/")) { followPage = c.page; flipTo(c.page, c.page > shownPage ? 1 : -1, true); }
  }
}
audio.addEventListener("timeupdate", syncCur);
audio.addEventListener("play", syncCur);

function flipTo(p, dir, keepFollow) {
  p = Math.max(1, Math.min(604, p));
  history.replaceState(null, "", "#/page/" + p);
  flipDir = dir || 0;
  pageView(p);
}

async function pageView(p) {
  p = Math.max(1, Math.min(604, +p || 1));
  view.classList.add("rd");
  const mz = data.mushaf || { theme: "ivory", size: 2 };
  const THEMES = [["ivory", "العاجي"], ["sepia", "الرقّ"], ["green", "الزمرّد"], ["night", "الليل"], ["royal", "الأزرق الملكي"], ["rose", "الوردي"]];
  let ayahs;
  if (!view.querySelector("#mushaf")) view.innerHTML = '<p class="center mut">جاري التحميل…</p>';
  try { ayahs = (await getPage(p)).ayahs; } catch { view.innerHTML = '<p class="center">تعذر تحميل الصفحة، تأكد من اتصالك بالإنترنت.</p>'; return; }
  try { if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('20px "Amiri Quran"', "بسم الله"), document.fonts.load('20px "Amiri"', "بسم الله")]), new Promise((r) => setTimeout(r, 3500))]); } catch {}
  if (!location.hash.startsWith("#/page/")) return;
  shownPage = p;
  getPage(p + 1).catch(() => {}); if (p > 1) getPage(p - 1).catch(() => {});
  const first = ayahs[0];
  head(first.surah.name, true);
  const BSM = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
  const norm = (t) => t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/\u0671/g, "\u0627");
  const marked = new Set(data.bookmarks.map((b) => b.n + ":" + b.a));
  let body = "", open = false;
  const names = [];
  for (const a of ayahs) {
    const sn = a.surah.number;
    if (a.numberInSurah === 1) {
      if (open) { body += "</div>"; open = false; }
      body += `<div class="mhead"><span class="dm"></span><span class="mname">${esc(a.surah.name)}</span><span class="dm"></span></div>` + (sn !== 1 && sn !== 9 ? `<div class="bsm">${BSM}</div>` : "");
    }
    if (!open) { body += '<div class="mtext">'; open = true; }
    let t = a.text;
    if (a.numberInSurah === 1 && sn !== 1 && sn !== 9 && norm(t).startsWith("بسم")) t = t.split(" ").slice(4).join(" ");
    body += `<span class="ay" id="y${sn}_${a.numberInSurah}" data-n="${sn}" data-a="${a.numberInSurah}">${esc(t)}<span class="n ${marked.has(sn + ":" + a.numberInSurah) ? "mk" : ""}" data-n="${sn}" data-a="${a.numberInSurah}">${AR(a.numberInSurah)}</span></span> `;
    if (!names.includes(a.surah.name)) names.push(a.surah.name);
  }
  if (open) body += "</div>";
  const tmode = data.mushafMode === "tafsir";
  const sn0 = first.surah.number;
  const rec = data.reciter || "mq-abdulbasit";
  const anim = flipDir > 0 ? "fl-next" : flipDir < 0 ? "fl-prev" : "";
  flipDir = 0;
  view.innerHTML = `<div class="rdbar"><a class="btn small" href="#/listen/${esc(rec)}/${sn0}">استماع</a>
      <button class="icon txt" id="bkCur">الآية الحالية</button>
      <button class="icon txt" id="thBtn">السمات</button><button class="icon txt" id="fxBtn">تركيز</button><button class="icon txt" id="mdBtn">${tmode ? "قراءة فقط" : "التفسير"}</button>
      <button class="icon txt" id="szDn" aria-label="تصغير الخط">أ-</button><button class="icon txt" id="szUp" aria-label="تكبير الخط">أ+</button></div>
    <div class="themes" id="themes" hidden>${THEMES.map((t) => `<button class="tchip t-${t[0]} ${mz.theme === t[0] ? "on" : ""}" data-t="${t[0]}">${t[1]}</button>`).join("")}</div>
    <div class="mushaf t-${mz.theme} pg" id="mushaf"><div class="mframe ${anim}" id="mframe"><div class="mbody" id="mbody">${body}</div></div></div>
    ${tmode ? `<div class="tafs" id="tafs"><div class="tabs"><button class="tab on" data-e="ar.muyassar">التفسير الميسر</button><button class="tab" data-e="ar.jalalayn">تفسير الجلالين</button></div><div class="tbody" id="tbody"><p class="mut center">جاري تحميل التفسير…</p></div></div>` : ""}<button class="fx" id="fxOff">إنهاء وضع التركيز</button><div class="pgfoot"><button class="btn small ghost" id="pgPrev">السابقة</button>
      <div class="pgno"><b>${AR(p)}</b> / ${AR(604)}<br><small>الجزء ${AR(first.juz)} · ${esc(names.join("، "))}</small></div>
      <button class="btn small" id="pgNext">التالية</button></div>
    <div class="snav2"><a href="#/surah/${Math.max(1, sn0 - 1)}" class="mut">السورة السابقة</a><a href="#/surah/${Math.min(114, ayahs[ayahs.length - 1].surah.number + 1)}" class="mut">السورة التالية</a></div>`;
  view.classList.toggle("tm", tmode);
  $("#mdBtn").onclick = () => { data.mushafMode = tmode ? "read" : "tafsir"; save(); $("#mushaf"); pageView(p); };
  if (tmode) {
    let ed = "ar.muyassar", selA = null;
    const tcache = pageView.tc || (pageView.tc = new Map());
    const getT = (e) => { const k = e + p; if (!tcache.has(k)) tcache.set(k, api(`https://api.alquran.cloud/v1/page/${p}/${e}`).catch((x) => { tcache.delete(k); throw x; })); return tcache.get(k); };
    const showT = async () => {
      const tb = $("#tbody"); if (!tb) return;
      try {
        const d = await getT(ed);
        if (shownPage !== p) return;
        tb.innerHTML = d.ayahs.map((x) => `<div class="ti${selA === x.surah.number + "_" + x.numberInSurah ? " sel" : ""}" id="t${x.surah.number}_${x.numberInSurah}"><b>${esc(x.surah.name.replace(/^سُورَةُ\s*/, ""))} · ${AR(x.numberInSurah)}</b> ${esc(x.text)}</div>`).join("");
        if (selA) { const t = document.getElementById("t" + selA); if (t) t.scrollIntoView({ block: "nearest" }); }
      } catch { tb.innerHTML = '<p class="center">تعذّر تحميل التفسير، تأكد من اتصالك بالإنترنت.</p>'; }
    };
    view.querySelectorAll(".tab").forEach((b) => (b.onclick = () => { ed = b.dataset.e; view.querySelectorAll(".tab").forEach((x) => x.classList.toggle("on", x === b)); showT(); }));
    view.querySelectorAll(".ay").forEach((s) => (s.onclick = (e) => { if (e.target.closest(".n")) return; selA = s.dataset.n + "_" + s.dataset.a; view.querySelectorAll(".ay.pick").forEach((x) => x.classList.remove("pick")); s.classList.add("pick"); view.querySelectorAll(".ti.sel").forEach((x) => x.classList.remove("sel")); const t = document.getElementById("t" + selA); if (t) { t.classList.add("sel"); t.scrollIntoView({ block: "nearest" }); } }));
    showT();
  }
  const mb = $("#mbody"), fr = $("#mframe");
  const fit = () => {
    let px = MAXPX[mz.size]; mb.style.fontSize = px + "px";
    const avail = fr.clientHeight - 30;
    while (px > 10 && mb.getBoundingClientRect().height > avail) { px -= 0.5; mb.style.fontSize = px + "px"; }
  };
  fit(); requestAnimationFrame(fit); [150, 500, 1200].forEach((ms) => setTimeout(() => { if (shownPage === p) fit(); }, ms)); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('20px "Amiri Quran"', "بسم"), document.fonts.load('20px "Amiri"', "بسم")]).then(() => { if (shownPage === p) fit(); }).catch(() => {}); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); if (document.fonts) document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", fit);
  const shrink = () => { const av = fr.clientHeight - 30; let px = parseFloat(mb.style.fontSize) || MAXPX[mz.size]; while (px > 10 && mb.getBoundingClientRect().height > av) { px -= 0.5; mb.style.fontSize = px + "px"; } };
  let tries = 0; const iv = setInterval(() => { if (shownPage !== p || ++tries > 25) clearInterval(iv); else shrink(); }, 400);
  const apply = () => { $("#mushaf").className = `mushaf t-${mz.theme} pg`; view.querySelectorAll(".tchip").forEach((c) => c.classList.toggle("on", c.dataset.t === mz.theme)); data.mushaf = mz; save(); fit(); };
  view.querySelectorAll(".tchip").forEach((c) => (c.onclick = () => { mz.theme = c.dataset.t; apply(); }));
  $("#fxBtn").onclick = () => { setFocus(true); requestAnimationFrame(fit); setTimeout(fit, 200); };
  $("#fxOff").onclick = () => { setFocus(false); requestAnimationFrame(fit); setTimeout(fit, 200); };
  $("#thBtn").onclick = () => { const t = $("#themes"); t.hidden = !t.hidden; fit(); };
  $("#szUp").onclick = () => { if (mz.size < 4) { mz.size++; apply(); } };
  $("#szDn").onclick = () => { if (mz.size > 1) { mz.size--; apply(); } };
  $("#pgNext").onclick = () => flipTo(p + 1, 1);
  $("#pgPrev").onclick = () => flipTo(p - 1, -1);
  $("#bkCur").hidden = !mp;
  $("#bkCur").onclick = () => { const c = curAyah(); if (c && c.page) { followPage = c.page; flipTo(c.page, c.page >= p ? 1 : -1); } else toast("لا توجد آية قيد التلاوة"); };
  view.querySelectorAll(".n").forEach((el) => (el.onclick = () => {
    const n = +el.dataset.n, a = +el.dataset.a, k = n + ":" + a;
    const i = data.bookmarks.findIndex((b) => b.n + ":" + b.a === k);
    const ay = ayahs.find((x) => x.surah.number === n && x.numberInSurah === a);
    if (i >= 0) { data.bookmarks.splice(i, 1); el.classList.remove("mk"); toast("أُزيلت من المحفوظات"); }
    else { data.bookmarks.push({ n, a, name: ay.surah.name, text: ay.text }); el.classList.add("mk"); toast("تم الحفظ"); }
    save();
  }));
  // التمرير بالسحب: من اليسار إلى اليمين = الصفحة التالية (كالمصحف)
  const box = $("#mushaf"); let sx = 0, sy = 0;
  box.ontouchstart = (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
  box.ontouchend = (e) => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) flipTo(p + (dx > 0 ? 1 : -1), dx > 0 ? 1 : -1); };
  window.onkeydown = (e) => { if (!location.hash.startsWith("#/page/")) return; if (e.key === "ArrowLeft") flipTo(p + 1, 1); else if (e.key === "ArrowRight") flipTo(p - 1, -1); };
  // موضع التوقف حسب الصفحة
  if (!data.lastRead || data.lastRead.p !== p) { data.lastRead = { n: first.surah.number, name: first.surah.name, a: first.numberInSurah, p }; save(); }
  syncCur();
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
  data.reciter = id; save();
  try {
    await playSurah(id, n);
    const pg0 = mp.ay ? mp.ay[0].page : START[n - 1];
    followPage = pg0; history.replaceState(null, "", "#/page/" + pg0); pageView(pg0); return;
    const sd = mp.name;
    view.innerHTML = `<div class="player card orn"><div class="p-rec">${esc(reciterName(id))}</div><div class="p-sur">${esc(sd)}</div>
      ${mp.ay ? '<div class="p-ayah" id="pAyah">—</div>' : ""}
      <p class="mut">يستمر التشغيل من الشريط السفلي أثناء تصفح بقية الصفحات.</p>
      <div class="p-ctl"><a class="btn small" href="#/listen/${id}/${Math.max(1, n - 1)}">السورة السابقة</a> <a class="btn small" href="#/listen/${id}/${Math.min(114, n + 1)}">السورة التالية</a></div>
      <p><a class="link" href="#/surah/${n}">فتح السورة في المصحف</a> · <a class="link" href="#/reciters">تغيير القارئ</a></p></div>`;
    renderMini();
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

/* ---------- المرحلة الأولى: أسماء الله الحسنى، سجل الصلاة، وضع التركيز ---------- */
const dkey = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function nameOfDay() {
  const n = new Date(), a = new Date(n.getFullYear(), n.getMonth(), n.getDate()), b = new Date(n.getFullYear(), 0, 1);
  const i = Math.round((a - b) / 864e5) % 99;
  return { i, n: NAMES[i] };
}
function namesView() {
  head("أسماء الله الحسنى", true);
  const t = nameOfDay();
  view.innerHTML = `<div class="card orn name-hero"><div class="nh-l">اسم اليوم</div><div class="nh-n">${esc(t.n[0])}</div><div class="nh-m">${esc(t.n[1])}</div><div class="nh-i">${AR(t.i + 1)} من ${AR(99)}</div></div>
    <h3 class="sec">الأسماء التسعة والتسعون</h3>
    <div class="nlist">${NAMES.map((x, i) => `<button class="nrow" data-i="${i}"><span class="num">${AR(i + 1)}</span><span class="grow"><b>${esc(x[0])}</b><small class="nm" hidden>${esc(x[1])}</small></span></button>`).join("")}</div>`;
  view.querySelectorAll(".nrow").forEach((b) => (b.onclick = () => { const m = b.querySelector(".nm"); m.hidden = !m.hidden; b.classList.toggle("open", !m.hidden); }));
}
const SALAT = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
function plogView() {
  head("سجل الصلاة", true);
  data.plog = data.plog || {};
  const days = [];
  for (let k = 0; k < 7; k++) { const d = new Date(); d.setDate(d.getDate() - k); days.push(d); }
  const get = (d) => data.plog[dkey(d)] || [0, 0, 0, 0, 0];
  const cnt = (d) => get(d).reduce((s, v) => s + (v ? 1 : 0), 0);
  const label = (d, k) => (k === 0 ? "اليوم" : k === 1 ? "أمس" : d.toLocaleDateString("ar-EG", { weekday: "long" }));
  const tot = days.reduce((s, d) => s + cnt(d), 0);
  let streak = 0; for (let k = 0; k < 365; k++) { const d = new Date(); d.setDate(d.getDate() - k); const c = (data.plog[dkey(d)] || []).filter(Boolean).length; if (c === 5) streak++; else if (k === 0) continue; else break; }
  const pct = Math.round((tot / 35) * 100);
  view.innerHTML = `<div class="card plog-sum"><div class="ps"><b>${AR(cnt(days[0]))}</b> / ${AR(5)}<small>صلوات اليوم</small></div><div class="ps"><b>${AR(pct)}٪</b><small>نسبة الأسبوع</small></div><div class="ps"><b>${AR(streak)}</b><small>أيام متتالية كاملة</small></div></div>
    <div class="card"><div class="pl-h"><span></span>${SALAT.map((s) => `<span>${s}</span>`).join("")}</div>
    ${days.map((d, k) => `<div class="pl-r"><span class="pl-d">${label(d, k)}</span>${get(d).map((v, j) => `<button class="pl-c ${v ? "on" : ""}" data-k="${k}" data-j="${j}" aria-label="${SALAT[j]}" aria-pressed="${v ? "true" : "false"}"></button>`).join("")}</div>`).join("")}</div>
    <div class="card"><h3 class="sec" style="margin-top:0">إحصاء الأسبوع</h3>
    ${days.slice().reverse().map((d) => `<div class="bar-r"><span class="bl">${d.toLocaleDateString("ar-EG", { weekday: "short" })}</span><span class="bt"><i style="width:${cnt(d) * 20}%"></i></span><span class="bv">${AR(cnt(d))}</span></div>`).join("")}
    <p class="center mut">المجموع: ${AR(tot)} من ${AR(35)} صلاة</p></div>
    <p class="center mut">اضغط على الدائرة لتسجيل الصلاة، ويمكنك تعديل أيام الأسبوع الماضية.</p>`;
  view.querySelectorAll(".pl-c").forEach((b) => (b.onclick = () => {
    const d = days[+b.dataset.k], key = dkey(d), arr = (data.plog[key] || [0, 0, 0, 0, 0]).slice(), j = +b.dataset.j;
    arr[j] = arr[j] ? 0 : 1; data.plog[key] = arr;
    const cut = new Date(); cut.setDate(cut.getDate() - 120); const ck = dkey(cut);
    Object.keys(data.plog).forEach((x) => { if (x < ck) delete data.plog[x]; });
    save(); plogView();
  }));
}
function setFocus(on) {
  document.body.classList.toggle("focus", on);
}

/* ---------- Router ---------- */
function route() {
  if (!user) return;
  view.classList.remove("rd"); shownPage = null; window.onkeydown = null; setFocus(false);
  const h = location.hash.replace(/^#/, "") || "/";
  const [, r, id, id2] = h.split("/");
  document.querySelectorAll(".bar a").forEach((a) => a.classList.toggle("on", a.dataset.r === (r || "home") || (a.dataset.r === "quran" && (r === "surah" || r === "page" || r === "qlist")) || (a.dataset.r === "reciters" && (r === "reciter" || r === "listen"))));
  view.scrollTop = 0;
  if (!r) home();
  else if (r === "prayer") prayer();
  else if (r === "qibla") qibla();
  else if (r === "adhkar") adhkar();
  else if (r === "tasbih") tasbih();
  else if (r === "quran") quran();
  else if (r === "qlist") qlist(id);
  else if (r === "surah") surah(+id, +id2 || 1);
  else if (r === "page") pageView(+id);
  else if (r === "names") namesView();
  else if (r === "plog") plogView();
  else if (r === "reciters") reciters();
  else if (r === "reciter") reciterSurahs(id);
  else if (r === "listen") listen(id, +id2);
  else if (r === "bookmarks") bookmarks();
  else if (r === "me") me();
  else home();
}
window.addEventListener("hashchange", route);
setMode("login");
