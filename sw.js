// دليل الخير: تخزين هيكل التطبيق وبياناته للعمل دون اتصال
const V = "dk-shell-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "fonts/fonts.css", "version.json",
  "data/quran.json", "data/index.json", "data/adhkar.json", "data/names.json", "data/stories.json", "data/reciters.json", "img/icon.png"];
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("dk-shell-") && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  const u = new URL(r.url);
  if (/mp3$|ntfy|jsdelivr|githubusercontent|aladhan|bigdatacloud/.test(u.pathname + u.host)) return;
  e.respondWith(fetch(r).then((res) => {
    if (res.ok && u.origin === location.origin) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r)));
});
