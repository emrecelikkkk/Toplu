/* Çevrimdışı önbellek. Sayfalar ve dosyalar telefonda saklanır; veri istekleri (Supabase) her zaman ağdan geçer. */
const V = "hidrometri-v27";
const KABUK = ["./", "index.html", "serbest.html", "havza.html", "limnigraf.html", "harita.html", "store.js", "config.js",
               "adcp/", "adcp/index.html", "adcp/app.css", "adcp/core.js", "adcp/xlsx.js", "adcp/site.js", "adcp/app.js", "adcp/web.js",
               "pwa.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(KABUK.map(function (y) { return new Request(y, { cache: "no-cache" }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* Çekim zayıfsa ağ dakikalarca yanıt vermeyebilir: 3 saniyede gelmezse telefondaki kopya açılır. */
function agdan(istek) {
  return new Promise(function (coz, hata) {
    var t = setTimeout(function () { hata(new Error("yavaş")); }, 3000);
    /* GitHub dosyaları 10 dakika eski gösterebilir: no-cache ile her açılışta en yeni sürüm sorulur. */
    fetch(istek, { cache: "no-cache" }).then(function (r) { clearTimeout(t); coz(r); }, function (x) { clearTimeout(t); hata(x); });
  });
}
function kopya(istek) {
  return caches.match(istek, { ignoreSearch: true }).then(function (m) { return m || fetch(istek); });
}
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin || /\.apk$/.test(u.pathname)) return;
  e.respondWith(agdan(e.request).then(function (r) {
    if (r.ok) { var k = r.clone(); e.waitUntil(caches.open(V).then(function (c) { return c.put(u.search ? u.origin + u.pathname : e.request, k); })); }
    return r;
  }).catch(function () {
    return kopya(e.request).catch(function (x) { if (e.request.mode === "navigate") return caches.match("index.html"); throw x; });
  }));
});
