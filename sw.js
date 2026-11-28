// وذكّر: تخزين الواجهة للعمل دون اتصال (الصوتيات المحمّلة تُدار من التطبيق نفسه)
const V = "wz-shell-v2";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(V).then((c) => c.addAll(["./", "index.html", "style.css", "app.js"])).catch(() => {}));
});
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("wz-shell-") && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  const u = new URL(r.url);
  if (/firestore|identitytoolkit|securetoken|firebaseinstallations/.test(u.host)) return;
  if (u.pathname.endsWith(".mp3")) return;
  e.respondWith(
    fetch(u.origin === location.origin ? new Request(r, { cache: "no-cache" }) : r).then((res) => {
      if (res.ok && (u.origin === location.origin || /gstatic\.com|fonts\.googleapis|fonts\.gstatic|api\.alquran\.cloud|api\.aladhan/.test(u.host))) {
        const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp));
      }
      return res;
    }).catch(() => caches.match(r))
  );
});
