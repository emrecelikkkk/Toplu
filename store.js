/* Paylaşılan veri ve giriş.
   config.js içinde Supabase bilgileri varsa:
     - Giriş ekranı çıkar (e-posta ve parola). Hesapları yalnızca siz Supabase'den açarsınız.
     - İstasyonlar ve ölçüm fotoğrafları/notları sunucuda tutulur; yalnızca giriş yapmış kullanıcılar görür.
     - Her değişiklik önce telefona yazılır, sonra sunucuya gönderilir. Bağlantı yoksa kuyrukta bekler,
       bağlantı gelince kendiliğinden gönderilir.
     - Aynı istasyonu iki kişi değiştirirse kayıtlar birleştirilir; kimsenin ölçümü ezilmez.
   Bilgiler boşsa her şey yalnızca bu tarayıcıda kalır ve giriş istenmez. */
(function () {
  var C = window.HDO_CONFIG || {};
  var BASE = (C.supabaseUrl || "").replace(/\/+$/, "");
  var KEY = C.supabaseKey || "";
  var UZAK = !!(BASE && KEY);
  var TABLO = BASE + "/rest/v1/istasyonlar";
  var OLCUM = BASE + "/rest/v1/olcum_fotolari";
  var FOTO = "istasyon-foto";
  var YEREL = "hdo_yerel";
  var OTURUM = "hdo_oturum";
  var BEKLEYEN = "hdo_bekleyen";
  var onbellek = {};        // güncel görünüm (sunucu + bekleyen değişiklikler)
  var sayfa = {};           // sayfanın elindeki son sürüm; değişiklik farkı buna göre bulunur
  var token = null;
  var girisBekleyen = null, yenileme = null;
  var durum = { bekleyen: 0, cevrimdisi: false, hata: "", calisiyor: false };

  function kopya(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function lsOku(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function lsYaz(k, v) {
    try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { return false; }
  }
  function oturumOku() { return lsOku(OTURUM); }
  function oturumYaz(s) { lsYaz(OTURUM, s); }
  function yerelOku() { return lsOku(YEREL) || {}; }
  function yerelYaz() { lsYaz(YEREL, onbellek); }
  function klasor(kod) {
    var b = new TextEncoder().encode(kod), s = "";
    for (var i = 0; i < b.length; i++) s += ("0" + b[i].toString(16)).slice(-2);
    return s;
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }
  function bildir(ad) { window.dispatchEvent(new CustomEvent(ad)); }
  var BULUT = "Bu özellik için Supabase bağlantısı gerekir.";

  /* ---- birleştirme ---- */
  function esit(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
    var x = Object.keys(a), y = Object.keys(b);
    return x.length === y.length && x.every(function (k) { return Object.prototype.hasOwnProperty.call(b, k) && esit(a[k], b[k]); });
  }
  // Kimliği olan dizi (ölçüm: id, günlük maksimum: d, yıllık maksimum: y) için {anahtar: öğe}; değilse null
  function dizin(d) {
    var o = new Map();
    for (var i = 0; i < d.length; i++) {
      var e = d[i];
      if (!e || typeof e !== "object" || Array.isArray(e)) return null;
      var k = e.id != null ? "i" + e.id : e.d != null ? "d" + e.d : e.y != null ? "y" + e.y : null;
      if (k === null || o.has(k)) return null;
      o.set(k, e);
    }
    return o;
  }
  // Üç yönlü birleştirme: t = ortak eski sürüm, b = bizimki, s = diğeri. Aynı alan iki yerde değiştiyse bizimki kalır.
  function birlestir(t, b, s) {
    if (esit(b, s) || esit(t, s)) return b;
    if (esit(t, b)) return s;
    if (!b || !s || typeof b !== "object" || typeof s !== "object") return b;
    if (Array.isArray(b) && Array.isArray(s)) {
      var B = dizin(b), D = dizin(s), T = dizin(Array.isArray(t) ? t : []);
      if (!B || !D || !T) return b;
      var sonuc = [];
      B.forEach(function (_, k) { ekle(k); });
      D.forEach(function (_, k) { if (!B.has(k)) ekle(k); });
      return sonuc;
    }
    if (Array.isArray(b) || Array.isArray(s)) return b;
    var o = {}, eski = t && typeof t === "object" && !Array.isArray(t) ? t : {};
    Object.keys(b).concat(Object.keys(s)).forEach(function (k) {
      if (k in o) return;
      var v = birlestir(eski[k], b[k], s[k]);
      if (v !== undefined) o[k] = v;
    });
    return o;
    function ekle(k) { var v = birlestir(T.get(k), B.get(k), D.get(k)); if (v !== undefined) sonuc.push(v); }
  }

  /* ---- ağ ---- */
  function agHatasi(m) { var e = new Error(m || "bağlantı yok"); e.ag = true; return e; }
  function cek_(url, o, ms) {
    var ac = new AbortController(), z = setTimeout(function () { ac.abort(); }, ms || 20000);
    o = Object.assign({}, o, { signal: ac.signal });
    // Gövde de süre sınırı içinde okunur; yarıda kalan yanıt sonsuza dek bekletmez.
    return fetch(url, o).then(function (r) {
      return r.blob().then(function (b) { return { ok: r.ok, status: r.status, blob: b }; });
    }).then(function (r) { clearTimeout(z); return r; }, function () { clearTimeout(z); throw agHatasi(); });
  }
  function json(r) { return r.blob.text().then(function (t) { return JSON.parse(t); }).catch(function () { throw agHatasi("sunucu yanıtı okunamadı"); }); }
  function hata(r) {
    return r.blob.text().then(function (t) {
      try { t = JSON.parse(t).message || t; } catch (x) {}
      var e = new Error("sunucu " + r.status + (t ? ": " + t.slice(0, 140) : ""));
      e.status = r.status;
      e.ag = r.status >= 500 || r.status === 429 || r.status === 408;
      throw e;
    });
  }
  function baslik(ek) {
    return Object.assign({ apikey: KEY, Authorization: "Bearer " + (token || KEY), "Content-Type": "application/json" }, ek);
  }
  // Oturumu tazeler, 401'de bir kez yeniler; oturum gerçekten bittiyse formu bozmadan giriş ister.
  function istek(url, o, ms) {
    o = o || {};
    function gonder() { return cek_(url, { method: o.method || "GET", headers: baslik(o.headers), body: o.body }, ms); }
    return oturumHazirla().catch(girisIste).then(gonder).then(function (r) {
      if (r.status !== 401) return r;
      return oturumHazirla(token).catch(girisIste).then(gonder);
    }).then(function (r) { return r.ok ? r : hata(r); });
  }
  function girisIste(e) { if (e && e.ag) throw e; return girisEkrani(); }

  /* ---- giriş ---- */
  function tokenKaydet(s) {
    s.expires_at = Math.floor(Date.now() / 1000) + (s.expires_in || 3600);
    token = s.access_token; oturumYaz(s); return s;
  }
  function istekJson(yol, govde) {
    return cek_(BASE + yol, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(govde) })
      .then(function (r) {
        if (r.status >= 500 || r.status === 429) throw agHatasi("sunucu şu anda yanıt vermiyor");
        return json(r).then(function (j) {
          if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "Giriş başarısız");
          return j;
        });
      });
  }
  function girisYap(eposta, sifre) {
    return istekJson("/auth/v1/token?grant_type=password", { email: eposta, password: sifre }).then(tokenKaydet);
  }
  // reddedilen: sunucunun kabul etmediği jeton (varsa süresi dolmamış görünse de yenilenir)
  function oturumHazirla(reddedilen) {
    var s = oturumOku();
    if (!s || !s.refresh_token) return Promise.reject(new Error("giris"));
    if (s.access_token !== reddedilen && s.expires_at && s.expires_at - 60 > Date.now() / 1000) { token = s.access_token; return Promise.resolve(s); }
    if (!yenileme) {
      yenileme = istekJson("/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token }).then(tokenKaydet).catch(function (e) {
        if (e.ag) throw e;
        var y = oturumOku(); // başka bir sekme bu arada yenilemiş olabilir
        if (y && y.refresh_token !== s.refresh_token) { token = y.access_token; return y; }
        oturumYaz(null); token = null; throw e;
      });
      var bitti = function () { yenileme = null; };
      yenileme.then(bitti, bitti);
    }
    return yenileme;
  }
  function girisEkrani() {
    if (girisBekleyen) return girisBekleyen;
    girisBekleyen = new Promise(function (coz) {
      function kur() {
        var stil = document.createElement("style");
        stil.id = "hdoGirisStil";
        stil.textContent =
          "@media (prefers-reduced-motion:reduce){#hdoOverlay .hdo-wave{animation:none!important}}@keyframes hdoWave{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}" +
          "#hdoOverlay{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;overflow:hidden;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;" +
          "background:radial-gradient(circle at 20% 20%,rgba(14,165,233,0.22),transparent 45%),radial-gradient(circle at 80% 80%,rgba(6,182,212,0.18),transparent 45%),linear-gradient(145deg,#040d1a 0%,#07192f 50%,#0b2d48 100%)}" +
          "#hdoOverlay .hdo-wave{position:absolute;bottom:0;left:0;width:200%;height:180px;opacity:0.18;pointer-events:none;animation:hdoWave 14s linear infinite}" +
          "#hdoGiris{position:relative;z-index:2;width:100%;max-width:390px;padding:34px 26px 26px;border-radius:22px;background:rgba(10,25,47,0.72);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(56,189,248,0.26);box-shadow:0 24px 60px rgba(0,0,0,0.55),inset 0 1px 0 rgba(255,255,255,0.1);color:#f1f5f9;box-sizing:border-box}" +
          "#hdoGiris *{box-sizing:border-box}" +
          "#hdoGiris .hdo-logo{width:54px;height:54px;margin:0 auto 14px;border-radius:16px;background:linear-gradient(135deg,#0284c7,#22d3ee);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(14,165,233,0.35)}" +
          "#hdoGiris h1{margin:0;text-align:center;font-size:21px;font-weight:700;letter-spacing:0.8px;color:#fff}" +
          "#hdoGiris .hdo-sub{margin:6px 0 22px;text-align:center;font-size:13px;color:#94a3b8}" +
          "#hdoGiris label{display:block;font-size:12.5px;font-weight:500;color:#cbd5e1;margin-bottom:14px}" +
          "#hdoGiris input[type=email],#hdoGiris input[type=password]{display:block;width:100%;margin-top:6px;padding:12px 14px;min-height:46px;border-radius:12px;border:1px solid rgba(148,163,184,0.25);background:rgba(15,23,42,0.7);color:#f8fafc;font:inherit;font-size:16px;outline:none;transition:border-color .2s,box-shadow .2s}" +
          "#hdoGiris input:focus{border-color:#38bdf8;box-shadow:0 0 0 3px rgba(56,189,248,0.2)}" +
          "#hdoGiris .hdo-btn{width:100%;min-height:48px;margin-top:6px;border:0;border-radius:12px;background:linear-gradient(90deg,#0284c7,#06b6d4);color:#fff;font:inherit;font-size:15px;font-weight:600;cursor:pointer;box-shadow:0 8px 20px rgba(6,182,212,0.3);transition:transform .15s,opacity .15s}" +
          "#hdoGiris .hdo-btn:hover{opacity:0.94;transform:translateY(-1px)}" +
          "#hdoGiris .hdo-btn:disabled{opacity:0.65;cursor:wait;transform:none}" +
          "#hdoH{min-height:20px;margin-top:12px;text-align:center;font-size:13px;color:#f87171}" +
          "#hdoGiris .hdo-foot{margin-top:16px;text-align:center;font-size:11px;color:#64748b;letter-spacing:0.3px}";
        document.head.appendChild(stil);

        var o = document.createElement("div");
        o.id = "hdoOverlay";
        o.innerHTML =
          '<svg class="hdo-wave" viewBox="0 0 1440 180" preserveAspectRatio="none">' +
            '<path fill="#38bdf8" d="M0,96L60,112C120,128,240,160,360,154.7C480,149,600,107,720,90.7C840,75,960,85,1080,106.7C1200,128,1320,160,1380,176L1440,192L1440,180L0,180Z"></path>' +
          '</svg>' +
          '<form id="hdoGiris">' +
            '<div class="hdo-logo">' +
              '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>' +
              '</svg>' +
            '</div>' +
            '<h1>HİDROMETRİ PANELİ</h1>' +
            '<p class="hdo-sub">Devam etmek için hesabınızla giriş yapın.</p>' +
            '<label>E-posta<input id="hdoE" type="email" placeholder="ekip@hidrometri.com" required autocomplete="username"></label>' +
            '<label>Parola<input id="hdoP" type="password" placeholder="••••••••" required autocomplete="current-password"></label>' +
            '<button id="hdoB" class="hdo-btn" type="submit">Giriş Yap</button>' +
            '<div id="hdoH" role="alert"></div>' +
            '<div class="hdo-foot">Hidrometri Telemetri ve Akış İzleme Sistemi • v3.2.0</div>' +
          '</form>';
        document.body.appendChild(o);
        var f = document.getElementById("hdoGiris");
        f.onsubmit = function (e) {
          e.preventDefault();
          var b = document.getElementById("hdoB");
          b.disabled = true; b.textContent = "Giriş yapılıyor…";
          document.getElementById("hdoH").textContent = "";
          girisYap(document.getElementById("hdoE").value.trim(), document.getElementById("hdoP").value).then(function () {
            o.remove(); if (stil.parentNode) stil.remove(); coz();
          }, function (err) {
            document.getElementById("hdoH").textContent = err.message === "Invalid login credentials" ? "E-posta veya parola hatalı." : err.ag ? "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin." : err.message;
            b.disabled = false; b.textContent = "Giriş Yap";
          });
        };
      }
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kur); else kur();
    }).then(function () { girisBekleyen = null; });
    return girisBekleyen;
  }

  /* ---- bekleyen istasyon değişiklikleri ---- */
  var bellekBek = null; // telefon hafızası doluysa kuyruk en azından bu sayfada yaşar
  function bekOku() { return bellekBek || lsOku(BEKLEYEN) || {}; }
  function bekYaz(b) { bellekBek = lsYaz(BEKLEYEN, Object.keys(b).length ? b : null) ? null : b; }
  function bindir(o) {
    var b = bekOku();
    Object.keys(b).forEach(function (k) {
      if (b[k].t === "sil") delete o[k];
      else o[k] = o[k] ? birlestir(b[k].taban, b[k].veri, o[k]) : b[k].veri;
    });
    return o;
  }
  function kuyrugaAl(kod, t, veri) {
    var b = bekOku(), e = b[kod];
    b[kod] = { t: t, taban: e ? e.taban : (onbellek[kod] || null), veri: veri, no: uuid() };
    bekYaz(b);
  }
  var sira = Promise.resolve();
  function siraya(is) { var p = sira.then(is); sira = p.catch(function () {}); return p; }
  function gonderTek(kod) {
    var e = bekOku()[kod], adres = TABLO + "?kod=eq." + encodeURIComponent(kod);
    if (!e) return Promise.resolve();
    if (e.t === "sil") return istek(adres, { method: "DELETE" }).then(function () { return bitir(kod, e, null); });
    return istek(adres + "&select=veri").then(json).then(function (r) {
      var sunucu = r[0] && r[0].veri, son = sunucu ? birlestir(e.taban, e.veri, sunucu) : e.veri;
      if (sunucu && esit(son, sunucu)) return son;
      return istek(TABLO, {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify([{ kod: kod, veri: son, guncellendi: new Date().toISOString() }])
      }).then(function () { return son; });
    }).then(function (son) { bitir(kod, e, son); });
  }
  function bitir(kod, e, son) {
    var b = bekOku(), y = b[kod];
    if (y && y.no !== e.no) { // gönderim sürerken yeniden değişti: yeni değişikliği sunucudaki sürüme taşı
      if (y.t === "yaz" && son) { y.veri = birlestir(e.veri, y.veri, son); onbellek[kod] = kopya(y.veri); }
      y.taban = son; bekYaz(b);
    } else {
      delete b[kod]; bekYaz(b);
      if (son) onbellek[kod] = kopya(son); else delete onbellek[kod];
    }
    yerelYaz();
    if (son && onbellek[kod] && !esit(onbellek[kod], sayfa[kod])) bildir("hdo:veri");
  }

  /* ---- bekleyen fotoğraflar (IndexedDB) ---- */
  function idb(kip, is) {
    return new Promise(function (coz, red) {
      if (!window.indexedDB) { red(new Error("IndexedDB yok")); return; }
      var a = indexedDB.open("hdo", 1);
      a.onupgradeneeded = function () { a.result.createObjectStore("foto", { keyPath: "id" }); };
      a.onerror = function () { red(a.error); };
      a.onsuccess = function () {
        var db = a.result, t = db.transaction("foto", kip), q = is(t.objectStore("foto"));
        t.oncomplete = function () { db.close(); coz(q.result); };
        t.onerror = t.onabort = function () { db.close(); red(t.error); };
      };
    });
  }
  function fotoBekleyen() { return UZAK ? idb("readonly", function (d) { return d.getAll(); }).catch(function () { return []; }) : Promise.resolve([]); }
  function fotoGonder(f) {
    var ilk = f.blob ? istek(BASE + "/storage/v1/object/" + FOTO + "/" + f.dosya, {
      method: "POST", headers: { "Content-Type": "image/jpeg", "x-upsert": "true" }, body: f.blob
    }, 90000) : Promise.resolve();
    return ilk.then(function () {
      return istek(OLCUM, {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ id: f.id, kod: f.kod, dosya: f.dosya, tur: f.tur, olcum_id: f.olcum_id, olcum_tarihi: f.olcum_tarihi, not_metni: f.not_metni, yukleyen: f.yukleyen })
      });
    }).catch(function (e) { if (e.status !== 409) throw e; }); // 409: önceki denemede zaten kaydedilmiş
  }

  /* ---- eşitleme ---- */
  function durumYaz(d) {
    Object.assign(durum, d);
    return fotoBekleyen().then(function (f) {
      durum.bekleyen = Object.keys(bekOku()).length + f.length;
      bildir("hdo:durum");
    });
  }
  function sonucYaz(e) { return durumYaz(e ? { cevrimdisi: !!e.ag, hata: e.ag ? "" : e.message } : { cevrimdisi: false, hata: "" }); }
  function gonder(kod) {
    return siraya(function () { return gonderTek(kod); }).then(function () {
      sonucYaz(); return { bekliyor: false };
    }, function (e) {
      sonucYaz(e);
      if (e.ag) return { bekliyor: true };
      throw e;
    });
  }
  function kuyrukBosalt() {
    var ilkHata = null;
    function tut(e) { if (e.ag) throw e; ilkHata = ilkHata || e; } // biri reddedilirse diğerleri yine gitsin
    return siraya(function () {
      var p = Promise.resolve();
      Object.keys(bekOku()).forEach(function (k) { p = p.then(function () { return gonderTek(k).catch(tut); }); });
      return p.then(fotoBekleyen).then(function (l) {
        var q = Promise.resolve(), ben = window.Store.yukleyen();
        l.filter(function (f) { return f.yukleyen === ben; }).forEach(function (f) {
          q = q.then(function () { return fotoGonder(f); }).then(function () {
            return idb("readwrite", function (d) { return d.delete(f.id); });
          }).catch(tut);
        });
        return q;
      });
    }).then(function () { if (ilkHata) throw ilkHata; });
  }
  function cek() {
    if (!UZAK) return Promise.resolve(yerelOku());
    return istek(TABLO + "?select=kod,veri", {}, Object.keys(yerelOku()).length ? 12000 : 30000).then(json).then(function (satirlar) {
      var o = {};
      satirlar.forEach(function (s) { o[s.kod] = s.veri && typeof s.veri === "object" ? s.veri : {}; });
      return o;
    });
  }
  var sonCekim = 0;
  function esitle() {
    if (!UZAK || durum.calisiyor) return Promise.resolve();
    durum.calisiyor = true; bildir("hdo:durum");
    return kuyrukBosalt().then(function () {
      return siraya(function () {
        return cek().then(function (o) {
          onbellek = bindir(o); sonCekim = Date.now(); yerelYaz();
          if (!esit(onbellek, sayfa)) bildir("hdo:veri");
        });
      });
    }).then(function () { return sonucYaz(); }, sonucYaz).then(function () { durum.calisiyor = false; bildir("hdo:durum"); });
  }

  // Eski tek tarayıcılı sürümden (hdo1) kalan veriyi bir kez taşır.
  function eskiVeri(o) {
    if (Object.keys(o).length) return null;
    try {
      if (localStorage.getItem("hdo_goc")) return null;
      var e = lsOku("hdo1");
      if (!e || !e.st || !Object.keys(e.st).length) return null;
      return e.st;
    } catch (x) { return null; }
  }

  // Oturum varsa ama ağ yoksa giriş istemeden telefondaki son kopya ile açılır.
  var giris = !UZAK ? Promise.resolve() : oturumHazirla().catch(girisIste);

  var hazir = giris.then(cek).then(function (o) {
    var goc = eskiVeri(o);
    if (goc) {
      Object.keys(goc).forEach(function (k) { if (UZAK) kuyrugaAl(k, "yaz", goc[k]); o[k] = goc[k]; });
      lsYaz("hdo_goc", 1);
    }
    onbellek = UZAK ? bindir(o) : o; sonCekim = Date.now(); yerelYaz();
    return null;
  }).catch(function (e) {
    onbellek = bindir(yerelOku());
    return e;
  }).then(function (e) {
    if (UZAK) {
      sonucYaz(e).then(function () { if (!e && durum.bekleyen) esitle(); });
      window.addEventListener("online", esitle);
      window.addEventListener("offline", function () { durumYaz({ cevrimdisi: true }); });
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden && (durum.bekleyen || durum.cevrimdisi || Date.now() - sonCekim > 300000)) esitle();
      });
      setInterval(function () { if (!document.hidden && (durum.bekleyen || durum.cevrimdisi)) esitle(); }, 60000);
    }
    return { mode: UZAK ? "sunucu" : "yerel", error: e ? (e.message || String(e)) : null, cevrimdisi: !!(e && e.ag) };
  });

  /* ---- üst çubuk: eşitleme durumu ve çıkış ---- */
  function ustCubuk() {
    var yer = document.getElementById("ustSag");
    if (!yer) return;
    var d = document.createElement("button");
    d.type = "button"; d.className = "es";
    d.onclick = esitle;
    yer.appendChild(d);
    function ciz() {
      var n = durum.bekleyen, t, s = "";
      if (!UZAK) { t = "Bu cihazda"; d.title = "Paylaşım kapalı; veriler yalnızca bu tarayıcıda"; }
      else if (durum.calisiyor) { t = "Eşitleniyor…"; }
      else if (durum.hata) { t = n ? n + " gönderilemedi" : "Sunucu hatası"; s = "hata"; d.title = durum.hata; }
      else if (durum.cevrimdisi) { t = "Çevrimdışı" + (n ? " · " + n + " bekliyor" : ""); s = "bekle"; d.title = "Değişiklikler telefonda saklanıyor; bağlantı gelince gönderilir"; }
      else if (n) { t = n + " bekliyor"; s = "bekle"; d.title = "Şimdi göndermek için dokunun"; }
      else { t = "Eşitlendi"; s = "tamam"; d.title = "Yenilemek için dokunun"; }
      d.textContent = t; d.className = "es " + s;
    }
    window.addEventListener("hdo:durum", ciz);
    ciz();
    if (!UZAK) return;
    var c = document.createElement("button");
    c.type = "button"; c.className = "cikis"; c.textContent = "Çıkış";
    c.onclick = function () {
      if (!confirm(durum.bekleyen ? "Henüz gönderilmemiş " + durum.bekleyen + " değişiklik var. Bu telefonda saklanır ve yeniden giriş yapınca gönderilir. Yine de çıkılsın mı?" : "Çıkış yapılsın mı?")) return;
      cek_(BASE + "/auth/v1/logout?scope=local", { method: "POST", headers: baslik() }, 4000).catch(function () {}).then(function () {
        oturumYaz(null); lsYaz(YEREL, null); location.reload();
      });
    };
    yer.appendChild(c);
  }
  hazir.then(function () { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ustCubuk); else ustCubuk(); });

  window.Store = {
    mode: UZAK ? "sunucu" : "yerel",
    ready: hazir,
    durum: function () { return Object.assign({}, durum); },
    cached: function () { sayfa = kopya(onbellek); return kopya(onbellek); },
    /* Sonuç: {bekliyor: true} ise kayıt telefonda, bağlantı bekleniyor. Yalnızca sunucu reddederse hata verir. */
    put: function (kod, veri) {
      veri = kopya(veri);
      if (!UZAK) { onbellek[kod] = veri; return lsYaz(YEREL, onbellek) ? Promise.resolve({}) : Promise.reject(new Error("telefon hafızası dolu")); }
      var b = bekOku()[kod], eski = b ? (b.t === "yaz" ? b.veri : null) : onbellek[kod];
      var yeni = eski ? birlestir(sayfa[kod], veri, eski) : veri;
      kuyrugaAl(kod, "yaz", yeni);
      onbellek[kod] = kopya(yeni); sayfa[kod] = veri; yerelYaz();
      return gonder(kod);
    },
    remove: function (kod) {
      if (UZAK) kuyrugaAl(kod, "sil", null);
      delete onbellek[kod]; delete sayfa[kod]; yerelYaz();
      return UZAK ? gonder(kod) : Promise.resolve({});
    },

    /* ---- ölçüm fotoğrafları ve notları ---- */
    yukleyen: function () {
      var s = oturumOku();
      if (!s || !s.access_token) return "";
      try {
        var p = s.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        while (p.length % 4) p += "=";
        return JSON.parse(atob(p)).email || "";
      } catch (e) { return ""; }
    },
    olcumKaydet: function (o) {
      // o: { kod, tur ("kayit" | "olcum" | "adcp"), olcum_id, tarih, not, blob (isteğe bağlı) }
      if (!UZAK) return Promise.reject(new Error(BULUT));
      var id = uuid();
      var f = { id: id, kod: o.kod, tur: o.tur || null, olcum_id: o.olcum_id || null, olcum_tarihi: o.tarih || null, not_metni: o.not || null,
        yukleyen: window.Store.yukleyen(), yuklenme: new Date().toISOString(), blob: o.blob || null, dosya: o.blob ? klasor(o.kod) + "/" + id + ".jpg" : null };
      return fotoGonder(f).then(function () { return { bekliyor: false }; }, function (e) {
        if (!e.ag) throw e;
        return idb("readwrite", function (d) { return d.put(f); }).then(function () { sonucYaz(e); return { bekliyor: true }; }, function () { throw e; });
      });
    },
    olcumListe: function (kod) {
      if (!UZAK) return Promise.reject(new Error(BULUT));
      return fotoBekleyen().then(function (l) {
        var y = l.filter(function (f) { return f.kod === kod; }).map(function (f) { return Object.assign({}, f, { blob: null, dosya: f.dosya && "yerel:" + f.id }); });
        return istek(OLCUM + "?kod=eq." + encodeURIComponent(kod) + "&select=*&order=yuklenme.desc").then(json).then(function (r) {
          return y.filter(function (f) { return !r.some(function (x) { return x.id === f.id; }); }).concat(r);
        }, function (e) { if (y.length) return y; throw e; });
      });
    },
    dosyaGetir: function (yol) {
      if (!UZAK) return Promise.reject(new Error(BULUT));
      if (yol.indexOf("yerel:") === 0) return idb("readonly", function (d) { return d.get(yol.slice(6)); }).then(function (f) { return URL.createObjectURL(f.blob); });
      return istek(BASE + "/storage/v1/object/authenticated/" + FOTO + "/" + yol, {}, 60000)
        .then(function (r) { return URL.createObjectURL(r.blob); });
    }
  };
})();
