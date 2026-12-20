/* Paylaşılan istasyon deposu.
   config.js içinde Supabase bilgileri varsa veriler sunucuda tutulur ve herkes aynı listeyi görür.
   Yoksa her şey yalnızca bu tarayıcıda kalır. */
(function () {
  var C = window.HDO_CONFIG || {};
  var BASE = (C.supabaseUrl || "").replace(/\/+$/, "");
  var KEY = C.supabaseKey || "";
  var UZAK = !!(BASE && KEY);
  var TABLO = BASE + "/rest/v1/istasyonlar";
  var YEREL = "hdo_yerel";
  var onbellek = {};

  function kopya(x) { return JSON.parse(JSON.stringify(x)); }
  function baslik(ek) {
    var h = { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" };
    for (var k in ek) h[k] = ek[k];
    return h;
  }
  function hata(r) {
    return r.text().then(function (t) {
      throw new Error("sunucu " + r.status + (t ? " - " + t.slice(0, 140) : ""));
    });
  }
  function yerelOku() {
    try { return JSON.parse(localStorage.getItem(YEREL) || "{}") || {}; } catch (e) { return {}; }
  }
  function yerelYaz() {
    try { localStorage.setItem(YEREL, JSON.stringify(onbellek)); } catch (e) {}
  }
  function cek() {
    if (!UZAK) return Promise.resolve(yerelOku());
    return fetch(TABLO + "?select=kod,veri", { headers: baslik() }).then(function (r) {
      if (!r.ok) return hata(r);
      return r.json();
    }).then(function (satirlar) {
      var o = {};
      satirlar.forEach(function (s) { o[s.kod] = s.veri; });
      return o;
    });
  }
  // Eski tek tarayıcılı sürümden (hdo1) kalan veriyi bir kez taşır.
  function eskiVeri(o) {
    if (Object.keys(o).length) return null;
    try {
      if (localStorage.getItem("hdo_goc")) return null;
      var t = localStorage.getItem("hdo1");
      var e = t ? JSON.parse(t) : null;
      if (!e || !e.st || !Object.keys(e.st).length) return null;
      return e.st;
    } catch (x) { return null; }
  }
  function yaz(kod, veri) {
    if (!UZAK) return Promise.resolve();
    return fetch(TABLO, {
      method: "POST",
      headers: baslik({ Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify([{ kod: kod, veri: veri, guncellendi: new Date().toISOString() }])
    }).then(function (r) { if (!r.ok) return hata(r); });
  }

  var hazir = cek().then(function (o) {
    var goc = eskiVeri(o);
    if (!goc) return o;
    Object.keys(goc).forEach(function (k) { o[k] = goc[k]; });
    return Promise.all(Object.keys(goc).map(function (k) { return yaz(k, goc[k]); })).then(function () {
      try { localStorage.setItem("hdo_goc", "1"); } catch (e) {}
      return o;
    });
  }).then(function (o) {
    onbellek = o; yerelYaz();
    return { mode: UZAK ? "sunucu" : "yerel", error: null };
  }, function (e) {
    onbellek = yerelOku();
    return { mode: UZAK ? "sunucu" : "yerel", error: (e && e.message) || String(e) };
  });

  window.Store = {
    mode: UZAK ? "sunucu" : "yerel",
    ready: hazir,
    cached: function () { return kopya(onbellek); },
    put: function (kod, veri) {
      onbellek[kod] = kopya(veri); yerelYaz();
      return yaz(kod, veri);
    },
    remove: function (kod) {
      delete onbellek[kod]; yerelYaz();
      if (!UZAK) return Promise.resolve();
      return fetch(TABLO + "?kod=eq." + encodeURIComponent(kod), { method: "DELETE", headers: baslik() })
        .then(function (r) { if (!r.ok) return hata(r); });
    }
  };
})();
