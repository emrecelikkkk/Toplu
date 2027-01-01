/* Çevrimdışı önbellek. Sayfalar ve dosyalar telefonda saklanır; veri istekleri (Supabase) her zaman ağdan geçer. */
const V = "hidrometri-v18";
const KABUK = ["./", "index.html", "serbest.html", "havza.html", "limnigraf.html", "harita.html", "store.js", "config.js",
               "adcp/", "adcp/index.html", "adcp/app.css", "adcp/core.js", "adcp/xlsx.js", "adcp/site.js", "adcp/app.js", "adcp/web.js",
               "pwa.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(KABUK); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin || /\.apk$/.test(u.pathname)) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(function (r) {
      var k = r.clone(); caches.open(V).then(function (c) { c.put(e.request, k); }); return r;
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true }).then(function (m) { return m || caches.match("index.html"); });
    }));
    return;
  }
  // Önce ağdan en güncel dosya, ağ yoksa önbellek (eski store.js takılmasın diye)
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var k = r.clone(); caches.open(V).then(function (c) { c.put(e.request, k); }); }
    return r;
  }).catch(function () { return caches.match(e.request); }));
});
