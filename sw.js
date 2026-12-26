/* Çevrimdışı önbellek. Sayfalar ve dosyalar telefonda saklanır; veri istekleri (Supabase) her zaman ağdan geçer.
   Dosyalarda değişiklik yayınladığınızda V sürümünü yükseltin. */
const V = "hidrometri-v15";
const KABUK = ["index.html", "havza.html", "harita.html", "limnigraf.html", "ortak.css", "store.js", "config.js",
               "pwa.js", "manifest.webmanifest", "icon-192.png", "icon-512.png",
               "leaflet/leaflet.js", "leaflet/leaflet.css", "leaflet/images/marker-icon.png",
               "leaflet/images/marker-icon-2x.png", "leaflet/images/marker-shadow.png"];
const BEKLE = 4000; // zayıf bağlantıda bu süreden sonra telefondaki kopya açılır

self.addEventListener("install", function (e) {
  // Bir dosya eksik olsa bile diğerleri önbelleğe alınır.
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(KABUK.map(function (u) { return c.add(new Request(u, { cache: "reload" })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf("hidrometri-") === 0 && k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== self.location.origin) return;
  var sayfa = e.request.mode === "navigate";
  function kopya() {
    return caches.match(e.request, { ignoreSearch: true }).then(function (m) {
      return m || (sayfa ? caches.match("index.html") : undefined);
    });
  }
  // Önce ağdan en güncel dosya; ağ yoksa ya da çok yavaşsa önbellek.
  var ag = fetch(e.request).then(function (r) {
    if (r.ok && r.status === 200) { var k = r.clone(); e.waitUntil(caches.open(V).then(function (c) { return c.put(e.request, k); }).catch(function () {})); }
    return r;
  });
  var gec = new Promise(function (coz) { setTimeout(coz, BEKLE); }).then(kopya).then(function (m) { return m || ag; });
  e.respondWith(Promise.race([ag, gec]).catch(function (h) {
    return kopya().then(function (m) { if (m) return m; throw h; });
  }));
});
