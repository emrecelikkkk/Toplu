/* Hidrometri Paneli (Toplu) baglantisi: giris, istasyon listesi, ADCP kaydi gonderme. */
(function () {
'use strict';
var BASE = 'https://fqubozngrdsmwsvjjptc.supabase.co', KEY = 'sb_publishable_SLhexyF9-C3K5ARVhG2uyw_LGVDDYsR', N, ses = null, list = [], yer = [], seq = 0, wait = {};
window.onHttp = function (id, st, txt) { var w = wait[id]; delete wait[id]; if (w) w({ s: +st, t: txt }); };
function http(method, path, body, head, bin) { // {s:durum, t:metin}; s=0 baglanti yok
  var h = { apikey: KEY, 'Content-Type': bin ? 'image/jpeg' : 'application/json' }; if (ses && ses.a) h.Authorization = 'Bearer ' + ses.a; for (var k in head || {}) h[k] = head[k];
  var data = body === undefined || body === null ? null : bin ? body : JSON.stringify(body);
  if (N.http) return new Promise(function (ok) { var id = 'h' + (++seq); wait[id] = ok; N.http(id, method, BASE + path, JSON.stringify(h), data || '', !!bin); });
  var b = data; if (bin) { var s = atob(data); b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); }
  var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 25000);
  return fetch(BASE + path, { method: method, headers: h, body: b, signal: ac.signal }).then(function (r) { return r.text().then(function (t) { clearTimeout(tm); return { s: r.status, t: t }; }); }).catch(function () { clearTimeout(tm); return { s: 0, t: '' }; });
}
function J(t) { try { return JSON.parse(t); } catch (e) { return null; } }
function saveSes() { N.writeText('oturum.json', ses ? JSON.stringify(ses) : ''); }
function setSes(j) { ses = { a: j.access_token, r: j.refresh_token, x: Date.now() / 1000 + (j.expires_in || 3600), e: (j.user && j.user.email) || (ses && ses.e) || '' }; saveSes(); }
function err(r) { if (r.s === 0) return new Error('net'); var j = J(r.t) || {}; return new Error(r.s === 401 || r.s === 403 ? 'auth' : 'Sunucu ' + r.s + ': ' + String(j.message || j.msg || r.t).slice(0, 120)); }
var refreshing = null;
function fresh() {
  if (N.panel) ses = J(N.readText('oturum.json'));
  if (!ses || !ses.r) return Promise.reject(new Error('auth')); if (ses.x - 90 > Date.now() / 1000) return Promise.resolve();
  if (!refreshing) refreshing = http('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: ses.r }, { Authorization: 'Bearer ' + KEY }).then(function (r) { refreshing = null; var j = J(r.t); if (r.s === 200 && j && j.access_token) return setSes(j); if (r.s >= 400 && r.s < 500 && r.s !== 429) { ses = null; saveSes(); throw new Error('auth'); } throw err(r); });
  return refreshing;
}
function login(e, p) { return http('POST', '/auth/v1/token?grant_type=password', { email: e, password: p }, { Authorization: 'Bearer ' + KEY }).then(function (r) { var j = J(r.t); if (r.s === 200 && j && j.access_token) { setSes(j); return; } if (r.s === 0) throw new Error('net'); throw new Error(r.s === 400 ? 'E-posta veya parola hatalı' : 'Giriş yapılamadı (sunucu ' + r.s + ')'); }); }
function stations() {
  return fresh().then(function () { return http('GET', '/rest/v1/istasyonlar?select=kod,tur:veri->>tur,ad:veri->>ad,ark:veri->>ark,konum:veri->konum&order=kod'); }).then(function (r) {
    var j = J(r.t); if (r.s !== 200 || !Array.isArray(j)) throw err(r);
    var hep = j.map(function (s) { var k = s.konum || {}; return { k: String(s.kod), free: s.tur === 'serbest', ad: s.ad || '', ark: s.ark || '', lat: isFinite(k.lat) && k.lat !== null ? +k.lat : null, lng: isFinite(k.lng) && k.lng !== null ? +k.lng : null }; }); list = hep.filter(function (x) { return !x.free; }); yer = hep.filter(function (x) { return x.free; }); N.writeText('yerler.json', JSON.stringify(yer)); N.writeText('istasyonlar.json', JSON.stringify(list)); return list;
  });
}
/* Kaydi istasyonun adcp listesine ekler; ayni id varsa yeniler. Baskasi ayni anda yazdiysa bastan okur. */
function putRec(kod, rec, n, yeni) {
  n = n || 0; var q = '/rest/v1/istasyonlar?kod=eq.' + encodeURIComponent(kod);
  return fresh().then(function () { return http('GET', q + '&select=veri,guncellendi'); }).then(function (r) {
    var j = J(r.t); if (r.s !== 200 || !j) throw err(r); if (!j.length) {
      if (!yeni) throw new Error('İstasyon sitede bulunamadı: ' + kod); rec.kaydeden = ses.e || null;
      return http('POST', '/rest/v1/istasyonlar', [{ kod: kod, veri: Object.assign({}, yeni, { adcp: [rec] }), guncellendi: new Date().toISOString() }], { Prefer: 'return=minimal' }).then(function (w) { if (w.s === 409 && n < 4) return putRec(kod, rec, n + 1, yeni); if (w.s < 200 || w.s > 299) throw err(w); });
    }
    var v = j[0].veri || {}, old = j[0].guncellendi; if (!Array.isArray(v.adcp)) v.adcp = []; rec.kaydeden = ses.e || null;
    var i = v.adcp.findIndex(function (x) { return x && String(x.id) === String(rec.id); }); if (i < 0) v.adcp.push(rec); else v.adcp[i] = Object.assign({}, v.adcp[i], rec);
    return http('PATCH', q + '&guncellendi=eq.' + encodeURIComponent(old), { veri: v, guncellendi: new Date().toISOString() }, { Prefer: 'return=representation' }).then(function (w) {
      var a = J(w.t); if (w.s !== 200) throw err(w); if (a && a.length) return; if (n < 4) return putRec(kod, rec, n + 1, yeni); throw new Error('Kayıt başkası tarafından değiştiriliyor, tekrar deneyin');
    });
  });
}
function hex(s) { return Array.from(new TextEncoder().encode(s)).map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
function photo(kod, recId, date, b64) {
  var id = crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); }), f = hex(kod) + '/' + id + '.jpg';
  return fresh().then(function () { return http('POST', '/storage/v1/object/istasyon-foto/' + f, b64, { 'x-upsert': 'true' }, true); }).then(function (r) { if (r.s !== 200) throw err(r); return http('POST', '/rest/v1/olcum_fotolari', { id: id, kod: kod, dosya: f, tur: 'adcp', olcum_id: String(recId), olcum_tarihi: date, not_metni: null, yukleyen: ses.e }, { Prefer: 'return=minimal' }); }).then(function (r) { if (r.s >= 300 || !r.s) throw err(r); });
}
window.Site = {
  init: function (n) { N = n; ses = J(N.readText('oturum.json')) || null; list = J(N.readText('istasyonlar.json')) || []; yer = J(N.readText('yerler.json')) || []; }, places: function () { return yer; }, user: function () { if (N.panel) ses = J(N.readText('oturum.json')); return ses ? ses.e || 'giriş yapıldı' : ''; }, list: function () { return list; },
  login: login, logout: function () { if (ses) http('POST', '/auth/v1/logout?scope=local', {}); ses = null; saveSes(); }, stations: stations, putRec: putRec, photo: photo
};
})();
