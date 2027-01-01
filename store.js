/* Paylaşılan veri ve giriş.
   config.js içinde Supabase bilgileri varsa:
     - Giriş ekranı çıkar (e-posta ve parola). Hesapları yalnızca siz Supabase'den açarsınız.
     - İstasyonlar ve ölçüm fotoğrafları/notları sunucuda tutulur; yalnızca giriş yapmış kullanıcılar görür.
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
  var onbellek = {}, serbest = {}; // serbest: istasyon olmayan ölçüm yerleri (veri.tur === "serbest")
  var token = null;

  function kopya(x) { return JSON.parse(JSON.stringify(x)); }
  function oturumOku() { try { return JSON.parse(localStorage.getItem(OTURUM) || "null"); } catch (e) { return null; } }
  function oturumYaz(s) { try { if (s) localStorage.setItem(OTURUM, JSON.stringify(s)); else localStorage.removeItem(OTURUM); } catch (e) {} }
  function baslik(ek) {
    var h = { apikey: KEY, Authorization: "Bearer " + (token || KEY), "Content-Type": "application/json" };
    for (var k in ek) h[k] = ek[k];
    return h;
  }
  function agYok(e) { var x = new Error("İnternet yok. Kayıt bu cihazda bekliyor, bağlantı gelince kendiliğinden gönderilecek; yeniden kaydetmeyin."); x.bekliyor = true; x.ag = true; return x; }
  function agMi(e) { return !!(e && (e.ag || e.name === "TypeError" || e.name === "AbortError" || /failed to fetch|network|load failed/i.test(e.message || ""))); }
  function hata(r) {
    if (r.status === 401) { oturumYaz(null); location.reload(); return new Promise(function () {}); }
    return r.text().then(function (t) {
      throw new Error("sunucu " + r.status + (t ? " - " + t.slice(0, 140) : ""));
    });
  }
  function yerelOku() { try { return JSON.parse(localStorage.getItem(YEREL) || "{}") || {}; } catch (e) { return {}; } }
  function yerelYaz() { try { localStorage.setItem(YEREL, JSON.stringify(onbellek)); localStorage.setItem(YEREL + "_s", JSON.stringify(serbest)); } catch (e) {} }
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
  var BULUT = "Bu özellik için Supabase bağlantısı gerekir.";

  /* ---- giriş ---- */
  function tokenKaydet(s) {
    s.expires_at = Math.floor(Date.now() / 1000) + (s.expires_in || 3600);
    token = s.access_token; oturumYaz(s); return s;
  }
  function istekJson(yol, govde) {
    return fetch(BASE + yol, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(govde) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) { var x = new Error(j.error_description || j.msg || j.message || "Giriş başarısız"); x.ag = r.status >= 500 || r.status === 429; throw x; }
          return j;
        });
      });
  }
  function girisYap(eposta, sifre) {
    return istekJson("/auth/v1/token?grant_type=password", { email: eposta, password: sifre }).then(tokenKaydet);
  }
  var yenileme = null;
  function oturumHazirla() {
    var s = oturumOku();
    if (!s || !s.refresh_token) return Promise.reject(new Error("giris"));
    if (s.expires_at && s.expires_at - 60 > Date.now() / 1000) { token = s.access_token; return Promise.resolve(s); }
    if (!yenileme) yenileme = istekJson("/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token }).then(tokenKaydet).then(function (x) { yenileme = null; return x; }, function (e) { yenileme = null; throw e; });
    return yenileme;
  }
  function girisEkrani() {
    return new Promise(function (coz) {
      function kur() {
        var stil = document.createElement("style");
        stil.id = "hdoGirisStil";
        stil.textContent =
          "@keyframes hdoWave{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}" +
          "#hdoOverlay{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;overflow:hidden;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;" +
          "background:radial-gradient(circle at 20% 20%,rgba(14,165,233,0.22),transparent 45%),radial-gradient(circle at 80% 80%,rgba(6,182,212,0.18),transparent 45%),linear-gradient(145deg,#040d1a 0%,#07192f 50%,#0b2d48 100%)}" +
          "#hdoOverlay .hdo-wave{position:absolute;bottom:0;left:0;width:200%;height:180px;opacity:0.18;pointer-events:none;animation:hdoWave 14s linear infinite}" +
          "#hdoGiris{position:relative;z-index:2;width:100%;max-width:390px;padding:34px 26px 26px;border-radius:22px;background:rgba(10,25,47,0.72);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(56,189,248,0.26);box-shadow:0 24px 60px rgba(0,0,0,0.55),inset 0 1px 0 rgba(255,255,255,0.1);color:#f1f5f9;box-sizing:border-box}" +
          "#hdoGiris *{box-sizing:border-box}" +
          "#hdoGiris .hdo-logo{width:54px;height:54px;margin:0 auto 14px;border-radius:16px;background:linear-gradient(135deg,#0284c7,#22d3ee);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(14,165,233,0.35)}" +
          "#hdoGiris h1{margin:0;text-align:center;font-size:21px;font-weight:700;letter-spacing:0.8px;color:#fff}" +
          "#hdoGiris .hdo-sub{margin:6px 0 22px;text-align:center;font-size:13px;color:#94a3b8}" +
          "#hdoGiris label{display:block;font-size:12.5px;font-weight:500;color:#cbd5e1;margin-bottom:14px}" +
          "#hdoGiris input[type=email],#hdoGiris input[type=password]{display:block;width:100%;margin-top:6px;padding:12px 14px;min-height:46px;border-radius:12px;border:1px solid rgba(148,163,184,0.25);background:rgba(15,23,42,0.7);color:#f8fafc;font:inherit;font-size:14px;outline:none;transition:border-color .2s,box-shadow .2s}" +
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
            '<div id="hdoH"></div>' +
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
            document.getElementById("hdoH").textContent = err.message === "Invalid login credentials" ? "E-posta veya parola hatalı." : err.message;
            b.disabled = false; b.textContent = "Giriş Yap";
          });
        };
      }
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kur); else kur();
    });
  }
  function cikisDugmesi() {
    function kur() {
      var b = document.createElement("button");
      b.textContent = "Çıkış yap";
      b.setAttribute("style", "position:fixed;left:10px;bottom:10px;z-index:50;font:13px system-ui,sans-serif;padding:6px 10px;border-radius:8px;border:1px solid #8fa8b4;background:#fff;color:#12303d;opacity:.85;cursor:pointer");
      b.onclick = function () {
        fetch(BASE + "/auth/v1/logout", { method: "POST", headers: baslik() }).catch(function () {}).then(function () {
          oturumYaz(null); location.reload();
        });
      };
      document.body.appendChild(b);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", kur); else kur();
  }

  /* ---- istasyonlar ---- */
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
  /* Kayıt birleştirme: sayfa açıkken başka telefondan (veya ADCP uygulamasından) eklenen ölçümler silinmesin.
     taban = bu sayfanın sunucudan gördüğü son hâl, benim = sayfadaki hâl, sunucu = şu anki kayıt. */
  var taban = {}, sira = {}, BEKLEYEN = "hdo_bekleyen";
  // Sayfa kaydetme bitmeden kapanırsa değişiklik burada bekler, bir sonraki açılışta gönderilir.
  function bekleyenOku() { try { return JSON.parse(localStorage.getItem(BEKLEYEN) || "{}") || {}; } catch (e) { return {}; } }
  function bekleyenYaz(kod, x) {
    try { var b = bekleyenOku(); if (x) b[kod] = x; else delete b[kod]; localStorage.setItem(BEKLEYEN, JSON.stringify(b)); } catch (e) {}
  }
  function bekleyenGonder() {
    var b = bekleyenOku();
    return Promise.all(Object.keys(b).map(function (k) {
      return birlestirYaz(k, b[k].veri, b[k].taban, 0).then(function () {
        var s = bekleyenOku()[k]; if (s && ayni(s.veri, b[k].veri)) bekleyenYaz(k, null);
        taban[k] = b[k].veri;
      }, function () {});
    }));
  }
  function ayni(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function birlestir(t, benim, sunucu) {
    t = t || {}; sunucu = sunucu || {};
    var sonuc = {}, alan = {};
    [benim, sunucu].forEach(function (o) { Object.keys(o).forEach(function (k) { alan[k] = 1; }); });
    function anahtar(x) { return x && x.id != null ? "i" + x.id : "j" + JSON.stringify(x); }
    function harita(d) { var h = {}; (Array.isArray(d) ? d : []).forEach(function (x) { h[anahtar(x)] = x; }); return h; }
    Object.keys(alan).forEach(function (k) {
      if (k === "ol" || k === "adcp") {
        var ht = harita(t[k]), hb = harita(benim[k]), hs = harita(sunucu[k]);
        var liste = (Array.isArray(benim[k]) ? benim[k] : []).filter(function (x) {
          var a = anahtar(x); return !(a in ht) || a in hs || !ayni(x, ht[a]); // başkası sildiyse ve ben değiştirmediysem silinmiş kalsın
        }).map(function (x) { var a = anahtar(x); return a in ht && a in hs && ayni(x, ht[a]) ? hs[a] : x; });
        (Array.isArray(sunucu[k]) ? sunucu[k] : []).forEach(function (x) { var a = anahtar(x); if (!(a in hb) && !(a in ht)) liste.push(x); });
        sonuc[k] = liste;
      } else if (ayni(benim[k], t[k])) { if (k in sunucu) sonuc[k] = sunucu[k]; }
      else if (k in benim) sonuc[k] = benim[k];
    });
    return sonuc;
  }
  function ustuneYaz(kod, veri) {
    return fetch(TABLO, {
      method: "POST",
      headers: baslik({ Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify([{ kod: kod, veri: veri, guncellendi: new Date().toISOString() }])
    }).then(function (r) { if (!r.ok) return hata(r); });
  }
  function birlestirYaz(kod, veri, t, deneme) {
    var sorgu = TABLO + "?kod=eq." + encodeURIComponent(kod);
    return oturumHazirla().then(function () { return fetch(sorgu + "&select=veri,guncellendi", { headers: baslik(), cache: "no-store" }); }).then(function (r) {
      if (!r.ok) return hata(r);
      return r.json();
    }).then(function (s) {
      if (!s.length) return ustuneYaz(kod, veri);
      return fetch(sorgu + "&guncellendi=eq." + encodeURIComponent(s[0].guncellendi), {
        method: "PATCH", headers: baslik({ Prefer: "return=representation" }),
        body: JSON.stringify({ veri: birlestir(t, veri, s[0].veri), guncellendi: new Date().toISOString() })
      }).then(function (r) { if (!r.ok) return hata(r); return r.json(); }).then(function (y) {
        if (y.length) return;
        if (deneme >= 5) throw new Error("kayıt şu anda başkası tarafından değiştiriliyor, tekrar deneyin");
        return birlestirYaz(kod, veri, t, deneme + 1);
      });
    });
  }
  function yaz(kod, veri) {
    if (!UZAK) return Promise.resolve();
    veri = kopya(veri);
    var onceki = bekleyenOku()[kod];
    bekleyenYaz(kod, { veri: veri, taban: onceki ? onceki.taban : taban[kod] }); // gönderilememiş değişiklik varsa ilk tabanı koru
    var is = (sira[kod] || Promise.resolve()).catch(function () {}).then(function () {
      return birlestirYaz(kod, veri, taban[kod], 0).then(function () {
        taban[kod] = veri;
        var b = bekleyenOku()[kod];
        if (b && ayni(b.veri, veri)) bekleyenYaz(kod, null);
      });
    });
    sira[kod] = is;
    return is.catch(function (e) { throw agMi(e) ? agYok() : e; });
  }

  var giris = !UZAK ? Promise.resolve() :
    oturumHazirla().catch(function (e) {
      if (agMi(e) && oturumOku()) return; // internet yok: giriş isteme, telefondaki son listeyle aç
      return girisEkrani();
    });

  var hazir = giris.then(function () { return UZAK ? bekleyenGonder() : null; }).then(function () { return cek(); }).then(function (o) {
    var goc = eskiVeri(o);
    if (!goc) return o;
    Object.keys(goc).forEach(function (k) { o[k] = goc[k]; });
    return Promise.all(Object.keys(goc).map(function (k) { return yaz(k, goc[k]); })).then(function () {
      try { localStorage.setItem("hdo_goc", "1"); } catch (e) {}
      return o;
    });
  }).then(function (o) {
    taban = kopya(o);
    var kalan = bekleyenOku(); // hâlâ gönderilemeyen değişiklikler ekranda görünsün, sonraki kayıtta kaybolmasın
    Object.keys(kalan).forEach(function (k) { o[k] = birlestir(kalan[k].taban, kalan[k].veri, o[k]); });
    Object.keys(o).forEach(function (k) { if (o[k] && o[k].tur === "serbest") { serbest[k] = o[k]; delete o[k]; } });
    onbellek = o; konumTamamla(); yerelYaz();
    if (UZAK) cikisDugmesi();
    return { mode: UZAK ? "sunucu" : "yerel", error: null };
  }, function (e) {
    onbellek = yerelOku(); konumTamamla();
    try { serbest = JSON.parse(localStorage.getItem(YEREL + "_s") || "{}") || {}; } catch (x) { serbest = {}; }
    var b = bekleyenOku();
    taban = {};
    [onbellek, serbest].forEach(function (h) { Object.keys(h).forEach(function (k) { taban[k] = b[k] ? b[k].taban : kopya(h[k]); }); });
    return { mode: UZAK ? "sunucu" : "yerel", cevrimdisi: agMi(e), error: agMi(e) ? "internet yok; bu cihazdaki son liste gösteriliyor" : (e && e.message) || String(e) };
  });

  // Eski kayıtlarda konum enlem/boylam alanlarında olabilir; her sayfa aynı yerden (konum) okusun.
  function konumTamamla() {
    Object.keys(onbellek).forEach(function (k) {
      var s = onbellek[k]; if (!s || s.konum) return;
      var a = parseFloat(String(s.enlem == null ? "" : s.enlem).replace(",", ".")), b = parseFloat(String(s.boylam == null ? "" : s.boylam).replace(",", "."));
      if (isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a || b)) s.konum = { lat: a, lng: b };
    });
  }
  window.addEventListener("online", function () { if (UZAK && Object.keys(bekleyenOku()).length) bekleyenGonder(); });

  window.Store = {
    bekleyen: function () { return Object.keys(bekleyenOku()).length; },
    mode: UZAK ? "sunucu" : "yerel",
    ready: hazir,
    cached: function () { return kopya(onbellek); },
    /* ---- istasyon dışı ölçüm yerleri ---- */
    serbest: function () { return kopya(serbest); },
    serbestKaydet: function (kod, veri) {
      if (!UZAK) return Promise.reject(new Error(BULUT));
      veri.tur = "serbest"; veri.kod = kod;
      serbest[kod] = kopya(veri); yerelYaz();
      return yaz(kod, veri);
    },
    serbestSil: function (kod) {
      if (!UZAK) return Promise.reject(new Error(BULUT));
      return oturumHazirla().then(function () { return fetch(TABLO + "?kod=eq." + encodeURIComponent(kod), { method: "DELETE", headers: baslik() }); })
        .then(function (r) { if (!r.ok) return hata(r); delete serbest[kod]; delete taban[kod]; bekleyenYaz(kod, null); });
    },
    put: function (kod, veri) {
      onbellek[kod] = kopya(veri); yerelYaz();
      return yaz(kod, veri);
    },
    remove: function (kod) {
      delete onbellek[kod]; delete taban[kod]; bekleyenYaz(kod, null); yerelYaz();
      if (!UZAK) return Promise.resolve();
      return oturumHazirla().then(function () { return fetch(TABLO + "?kod=eq." + encodeURIComponent(kod), { method: "DELETE", headers: baslik() }); })
        .then(function (r) { if (!r.ok) return hata(r); });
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
      var id = uuid(), dosya = null, email = window.Store.yukleyen();
      var ilk = oturumHazirla();
      if (o.blob) {
        dosya = klasor(o.kod) + "/" + id + ".jpg";
        ilk = ilk.then(function () { return fetch(BASE + "/storage/v1/object/" + FOTO + "/" + dosya, {
          method: "POST",
          headers: baslik({ "Content-Type": "image/jpeg", "x-upsert": "true" }),
          body: o.blob
        }); }).then(function (r) { if (!r.ok) return hata(r); });
      }
      return ilk.then(function () {
        return fetch(OLCUM, {
          method: "POST",
          headers: baslik({ Prefer: "return=minimal" }),
          body: JSON.stringify({ id: id, kod: o.kod, dosya: dosya, tur: o.tur || null, olcum_id: o.olcum_id || null, olcum_tarihi: o.tarih || null, not_metni: o.not || null, yukleyen: email })
        });
      }).then(function (r) { if (!r.ok) return hata(r); });
    },
    olcumListe: function (kod) {
      if (!UZAK) return Promise.reject(new Error(BULUT));
      return oturumHazirla().then(function () { return fetch(OLCUM + "?kod=eq." + encodeURIComponent(kod) + "&select=*&order=yuklenme.desc", { headers: baslik() }); })
        .then(function (r) { if (!r.ok) return hata(r); return r.json(); });
    },
    dosyaGetir: function (yol) {
      if (!UZAK) return Promise.reject(new Error(BULUT));
      return oturumHazirla().then(function () { return fetch(BASE + "/storage/v1/object/authenticated/" + FOTO + "/" + yol, { headers: baslik() }); })
        .then(function (r) { if (!r.ok) return hata(r); return r.blob(); })
        .then(function (b) { return URL.createObjectURL(b); });
    }
  };
})();
