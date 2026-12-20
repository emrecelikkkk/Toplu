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
  var onbellek = {};
  var token = null;

  function kopya(x) { return JSON.parse(JSON.stringify(x)); }
  function oturumOku() { try { return JSON.parse(localStorage.getItem(OTURUM) || "null"); } catch (e) { return null; } }
  function oturumYaz(s) { try { if (s) localStorage.setItem(OTURUM, JSON.stringify(s)); else localStorage.removeItem(OTURUM); } catch (e) {} }
  function baslik(ek) {
    var h = { apikey: KEY, Authorization: "Bearer " + (token || KEY), "Content-Type": "application/json" };
    for (var k in ek) h[k] = ek[k];
    return h;
  }
  function hata(r) {
    if (r.status === 401) { oturumYaz(null); location.reload(); return new Promise(function () {}); }
    return r.text().then(function (t) {
      throw new Error("sunucu " + r.status + (t ? " - " + t.slice(0, 140) : ""));
    });
  }
  function yerelOku() { try { return JSON.parse(localStorage.getItem(YEREL) || "{}") || {}; } catch (e) { return {}; } }
  function yerelYaz() { try { localStorage.setItem(YEREL, JSON.stringify(onbellek)); } catch (e) {} }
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
          if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "Giriş başarısız");
          return j;
        });
      });
  }
  function girisYap(eposta, sifre) {
    return istekJson("/auth/v1/token?grant_type=password", { email: eposta, password: sifre }).then(tokenKaydet);
  }
  function oturumHazirla() {
    var s = oturumOku();
    if (!s || !s.refresh_token) return Promise.reject(new Error("giris"));
    if (s.expires_at && s.expires_at - 60 > Date.now() / 1000) { token = s.access_token; return Promise.resolve(s); }
    return istekJson("/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token }).then(tokenKaydet);
  }
  function girisEkrani() {
    return new Promise(function (coz) {
      function kur() {
        var o = document.createElement("div");
        o.setAttribute("style", "position:fixed;inset:0;z-index:9999;background:#f4f7f9;display:flex;align-items:center;justify-content:center;padding:20px;font:15px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#12303d");
        o.innerHTML =
          '<form id="hdoGiris" style="width:100%;max-width:360px;background:#fff;border:1px solid #d5e0e6;border-radius:14px;padding:22px">' +
          '<h1 style="font-size:20px;margin:0 0 4px">Hidrometri Paneli</h1>' +
          '<p style="margin:0 0 16px;color:#5b7482;font-size:14px">Devam etmek için hesabınızla giriş yapın.</p>' +
          '<label style="display:block;font-size:13px;color:#5b7482;margin-bottom:10px">E-posta<input id="hdoE" type="email" required autocomplete="username" style="display:block;width:100%;margin-top:4px;padding:10px;border:1px solid #d5e0e6;border-radius:9px;font:inherit;min-height:44px"></label>' +
          '<label style="display:block;font-size:13px;color:#5b7482;margin-bottom:10px">Parola<input id="hdoP" type="password" required autocomplete="current-password" style="display:block;width:100%;margin-top:4px;padding:10px;border:1px solid #d5e0e6;border-radius:9px;font:inherit;min-height:44px"></label>' +
          '<button id="hdoB" type="submit" style="width:100%;min-height:46px;border-radius:9px;border:0;background:#0b7a9e;color:#fff;font:inherit;font-weight:600;cursor:pointer">Giriş yap</button>' +
          '<div id="hdoH" style="min-height:20px;margin-top:10px;font-size:13.5px;color:#b03a2e"></div>' +
          '</form>';
        document.body.appendChild(o);
        var f = document.getElementById("hdoGiris");
        f.onsubmit = function (e) {
          e.preventDefault();
          var b = document.getElementById("hdoB");
          b.disabled = true; b.textContent = "Giriş yapılıyor…";
          document.getElementById("hdoH").textContent = "";
          girisYap(document.getElementById("hdoE").value.trim(), document.getElementById("hdoP").value).then(function () {
            o.remove(); coz();
          }, function (err) {
            document.getElementById("hdoH").textContent = err.message === "Invalid login credentials" ? "E-posta veya parola hatalı." : err.message;
            b.disabled = false; b.textContent = "Giriş yap";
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
  function yaz(kod, veri) {
    if (!UZAK) return Promise.resolve();
    return fetch(TABLO, {
      method: "POST",
      headers: baslik({ Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify([{ kod: kod, veri: veri, guncellendi: new Date().toISOString() }])
    }).then(function (r) { if (!r.ok) return hata(r); });
  }

  var giris = !UZAK ? Promise.resolve() :
    oturumHazirla().catch(function () { return girisEkrani(); });

  var hazir = giris.then(function () { return cek(); }).then(function (o) {
    var goc = eskiVeri(o);
    if (!goc) return o;
    Object.keys(goc).forEach(function (k) { o[k] = goc[k]; });
    return Promise.all(Object.keys(goc).map(function (k) { return yaz(k, goc[k]); })).then(function () {
      try { localStorage.setItem("hdo_goc", "1"); } catch (e) {}
      return o;
    });
  }).then(function (o) {
    onbellek = o; yerelYaz();
    if (UZAK) cikisDugmesi();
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
      var ilk = Promise.resolve();
      if (o.blob) {
        dosya = klasor(o.kod) + "/" + id + ".jpg";
        ilk = fetch(BASE + "/storage/v1/object/" + FOTO + "/" + dosya, {
          method: "POST",
          headers: baslik({ "Content-Type": "image/jpeg", "x-upsert": "true" }),
          body: o.blob
        }).then(function (r) { if (!r.ok) return hata(r); });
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
      return fetch(OLCUM + "?kod=eq." + encodeURIComponent(kod) + "&select=*&order=yuklenme.desc", { headers: baslik() })
        .then(function (r) { if (!r.ok) return hata(r); return r.json(); });
    },
    dosyaGetir: function (yol) {
      if (!UZAK) return Promise.reject(new Error(BULUT));
      return fetch(BASE + "/storage/v1/object/authenticated/" + FOTO + "/" + yol, { headers: baslik() })
        .then(function (r) { if (!r.ok) return hata(r); return r.blob(); })
        .then(function (b) { return URL.createObjectURL(b); });
    }
  };
})();
