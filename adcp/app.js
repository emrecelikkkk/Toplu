window.startApp = function () {
'use strict';
var $ = function (s, r) { return (r || document).querySelector(s); }, A = window.ADCP;
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function f(v, d) { return v === null || v === undefined || !isFinite(v) ? '–' : Number(v).toFixed(d === undefined ? 2 : d).replace('.', ','); }
function num(s) { var v = parseFloat(String(s).replace(',', '.')); return isFinite(v) ? v : NaN; }
function qd(v) { return Math.abs(v) >= 100 ? 1 : Math.abs(v) >= 10 ? 2 : 3; }
function p2(n) { return ('0' + n).slice(-2); }
function b64d(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
function b64e(a) { var s = ''; for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }
function today() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function trDate(s) { return String(s).split('-').reverse().join('.'); }
function clk(e) { return p2(e.clock[3]) + ':' + p2(e.clock[4]) + ':' + p2(e.clock[5]); }
function dur(s) { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + p2(s % 60); }

/* ---- telefon koprusu (tarayicida test icin yedek) ---- */
var N = window.Native, S = window.Site; S.init(N);
var DB = []; try { DB = JSON.parse(N.readText('olcumler.json') || '[]'); } catch (e) { DB = []; }
function persist() { if (!N.writeText('olcumler.json', JSON.stringify(DB))) toast('Kayıt yazılamadı. Telefonda boş yer var mı?'); }
var cache = {};
function load(t) { if (!cache[t.raw]) cache[t.raw] = A.parseAll(b64d(N.readB64(t.raw) || '')); return cache[t.raw]; }
function result(m, t) { var o = { draft: m.draft }; for (var k in t) o[k] = t[k]; return A.compute(load(t), o); }
function summarize(m, t) { var r = result(m, t); t.s = {}; ['n', 'total', 'top', 'mid', 'bot', 'left', 'right', 'width', 'area', 'meanV', 'boatV', 'waterV', 'maxDepth', 'dur', 'lostBt', 'lostDepth', 'lostW', 'goodN', 'measPct', 'tail', 'gap', 'spike', 'fill'].forEach(function (k) { t.s[k] = r[k]; }); return r; }

/* ---- ekran ---- */
var view = { n: 'home' }, M = null, L = null, tt;
function toast(s) { var t = $('#toast'); t.textContent = s; t.classList.add('s'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('s'); }, 3800); }
function banner(s, bad) { var b = $('#banner'); b.textContent = s || ''; b.className = s ? 's' + (bad ? ' bad' : '') : ''; }
function sheet(h) { var s = $('#sheet'); s.hidden = !h; s.innerHTML = h ? '<div role="dialog" aria-modal="true">' + h + '</div>' : ''; }
function go(v) { view = v; sheet(''); render(); $('#main').scrollTop = 0; }
function head(title, sub, back) { back = back || (N.panel && view.n === 'home'); $('#top').innerHTML = (back ? '<button class="ic" data-a="back" aria-label="Geri">‹</button>' : '') + '<h1>' + title + (sub ? '<small>' + sub + '</small>' : '') + '</h1><button class="conn' + (D.ready() ? ' on' : '') + '" data-a="conn">' + D.label() + '</button>'; }
function render() { if (view.n === 'home') home(); else if (view.n === 'm') meas(); else if (view.n === 'live') live(true); else if (view.n === 't') trans(); }
function agg(m) { return A.stats(m.t.filter(function (t) { return t.on; }).map(function (t) { return t.s.total; })); }
function simTag(m) { return m.sim ? ' <span class="sim">DENEME</span>' : ''; }

var wantK = '';
var DROID = /Android/i.test(navigator.userAgent);
function alt() { return N.panel && DROID ? '<p class="mut" style="margin-top:14px">Chrome’dan bağlanamazsanız telefon uygulamasını kullanın: <a href="../indir/ADCP-Debi.apk" download>indir</a> veya <a href="adcpdebi://olc' + (wantK ? '?kod=' + encodeURIComponent(wantK) : '') + '">aç</a></p>' : ''; }
/* siteden belli bir istasyonla acilis */
window.onOpen = function (k) { k = String(k || ''); if (!k || L) return; wantK = k; var a = S.list().concat(places()).filter(function (x) { return x.k === k; })[0]; if (k === 'yeni-yer') { wantK = ''; M = null; go({ n: 'home' }); freeSheet(); return; } if (a) { M = null; go({ n: 'home' }); newSheet(null, a); } else if (!S.user()) { render(); accSheet(); } };
function home() {
  head('ADCP Debi', '', false); $('#foot').innerHTML = '<button class="sec" data-a="free">Başka yerde ölç</button><button class="pri" data-a="new">İstasyonda ölç</button>';
  var u = S.user(), w = DB.filter(function (m) { return m.sync === 'wait'; }).length;
  $('#main').innerHTML = '<button class="item" data-a="acc"><span class="g"><b>' + (u ? 'Hidrometri Paneli: bağlı' : 'Hidrometri Paneli’ne giriş yapın') + '</b><span class="mut">' + (u ? esc(u) + ', ' + S.list().length + ' istasyon' + (w ? ', ' + w + ' ölçüm gönderilmeyi bekliyor' : '') : 'İstasyonlar hazır gelir, ölçümler siteye gider') + '</span></span><span class="q">›</span></button>' + (N.pickMany ? '<button class="item" data-a="mmt"><span class="g"><b>WinRiver II ölçümü aç</b><span class="mut">.mmt ve PD0 dosyalarını birlikte seçin</span></span><span class="q">›</span></button>' : '') + '<button class="item" data-a="ptev"><span class="g"><b>Ping testi</b><span class="mut">Cihaza bağlan, ping at, durdur</span></span><span class="q">›</span></button>' + (DB.length ? '<h2>Ölçümler</h2>' + DB.map(function (m, i) { var s = agg(m); return '<button class="item" data-a="open" data-i="' + i + '"><span class="g"><b>' + esc(m.station) + simTag(m) + '</b>' + (m.free ? '<span class="mut">İstasyon dışı · </span>' : '') + '<span class="mut">' + trDate(m.date) + ', ' + m.t.length + ' geçiş' + (m.sync === 'ok' ? ', sitede' : m.sync === 'wait' ? ', gönderilecek' : '') + '</span></span><span class="q">' + (s.mean ? f(s.mean, qd(s.mean)) + '<i>m³/s</i>' : '–') + '</span></button>'; }).join('')
    : '<div class="empty"><p>Henüz ölçüm yok.</p><p>StreamPro veya RiverRay ile ölçüm almak için <b>İstasyonda ölç</b>’e, istasyon olmayan bir yer için <b>Başka yerde ölç</b>’e basın. Cihaz yanınızda değilse <b>Cihaz bağla</b> içinden deneme modunu açabilirsiniz.</p>' + '</div>');
}
var loc = null;
function dist(a) { if (!loc || a.lat === null) return null; var r = Math.PI / 180, x = (a.lng - loc.lng) * r * Math.cos((a.lat + loc.lat) / 2 * r), y = (a.lat - loc.lat) * r; return 6371 * Math.hypot(x, y); }
function low(t) { return String(t).toLocaleLowerCase('tr'); }
function pickRows(q) {
  q = low(q || '').trim(); var l = S.list().map(function (a) { return { a: a, d: dist(a) }; }).filter(function (x) { return !q || low([x.a.k, x.a.ad, x.a.ark].join(' ')).indexOf(q) >= 0; });
  l.sort(function (x, y) { return (x.d === null ? 1e9 : x.d) - (y.d === null ? 1e9 : y.d) || x.a.k.localeCompare(y.a.k, 'tr'); });
  return l.length ? l.slice(0, 60).map(function (x) { return '<button class="item" data-a="st" data-k="' + esc(x.a.k) + '"><span class="g"><b>' + esc(x.a.ad || x.a.k) + '</b><span class="mut">' + esc([x.a.k, x.a.ark].filter(Boolean).join(', ')) + '</span></span><span class="mut">' + (x.d === null ? '' : x.d < 1 ? Math.round(x.d * 1000) + ' m' : f(x.d, x.d < 10 ? 1 : 0) + ' km') + '</span></button>'; }).join('') : '<p class="mut">Eşleşen istasyon yok.</p>';
}
function pickSheet() {
  if (!S.list().length) return S.user() ? (toast('İstasyon listesi alınıyor…'), S.stations().then(function (l) { if (l.length) pickSheet(); else newSheet(); }, function () { newSheet(); })) : sheet('<h3>Yeni ölçüm</h3><p>Siteye giriş yaparsanız istasyonlarınız hazır gelir, ölçüm de istasyonun kaydına gider.</p><div class="acts"><button class="sec" data-a="man">Elle yaz</button><button class="pri" data-a="acc">Giriş yap</button></div>');
  sheet('<h3>İstasyon seç</h3><label>Ara<input id="ara" autocomplete="off" placeholder="Ad, kod veya akarsu"></label><div id="stl">' + pickRows('') + '</div><div class="acts"><button class="sec" data-a="close">Vazgeç</button><button class="sec" data-a="free">İstasyon değil, başka yer</button></div>'); N.locate();
}
/* istasyon disi yerler */
function places() { var l = S.places().slice(), h = {}; l.forEach(function (x) { h[x.k] = 1; }); DB.forEach(function (m) { if (m.free && m.kod && !h[m.kod]) { h[m.kod] = 1; l.push({ k: m.kod, free: true, ad: m.station, ark: m.ark || '', lat: m.loc ? m.loc.lat : null, lng: m.loc ? m.loc.lng : null }); } }); return l; }
function freeRows() { return places().map(function (a) { return { a: a, d: dist(a) }; }).sort(function (x, y) { return (x.d === null ? 1e9 : x.d) - (y.d === null ? 1e9 : y.d); }).slice(0, 60).map(function (x) { return '<button class="item" data-a="yer" data-k="' + esc(x.a.k) + '"><span class="g"><b>' + esc(x.a.ad || x.a.k) + '</b><span class="mut">' + esc(x.a.ark || 'İstasyon dışı') + '</span></span><span class="mut">' + (x.d === null ? '' : x.d < 1 ? Math.round(x.d * 1000) + ' m' : f(x.d, x.d < 10 ? 1 : 0) + ' km') + '</span></button>'; }).join(''); }
function freeSheet() { N.locate(); if (!places().length) return newPlace(); sheet('<h3>Başka yerde ölç</h3><button class="pri" style="width:100%;margin-bottom:12px" data-a="yeniyer">Yeni yer</button><span class="mut">Daha önce ölçülen yerler</span><div id="frl" style="margin-top:8px">' + freeRows() + '</div><div class="acts"><button class="sec" data-a="close">Vazgeç</button></div>'); }
function newPlace() { newSheet(null, { k: 'NOKTA-' + Date.now().toString(36).toUpperCase(), free: true, yeni: true, ad: '', ark: '', lat: null, lng: null }); N.locate(); }
window.onLoc = function (a, b) { loc = { lat: +a, lng: +b }; if ($('#frl')) $('#frl').innerHTML = freeRows(); var kn = $('[name=konum]'); if (kn && !kn.value && !kn.dataset.el) kn.value = (+a).toFixed(6) + ', ' + (+b).toFixed(6); if ($('#stl')) $('#stl').innerHTML = pickRows($('#ara').value); };
document.addEventListener('input', function (e) { if (e.target.name === 'konum') e.target.dataset.el = '1'; if (e.target.id === 'ara') $('#stl').innerHTML = pickRows(e.target.value); });
var selK = null, selF = null;
function accSheet() {
  if (S.user()) return sheet('<h3>Hidrometri Paneli</h3><p>' + esc(S.user()) + '<br><span class="mut">' + S.list().length + ' istasyon</span></p><div class="acts"><button class="sec" data-a="out">Çıkış yap</button><button class="pri" data-a="ref">İstasyonları yenile</button></div><div class="acts"><button class="sec" data-a="close">Kapat</button></div>');
  sheet('<h3>Hidrometri Paneli girişi</h3><p class="mut">Sitede kullandığınız e-posta ve parolayla girin. Parola telefonda saklanmaz.</p><form data-f="login"><label>E-posta<input name="email" type="email" required autocomplete="username"></label><label>Parola<input name="pw" type="password" required autocomplete="current-password"></label><div class="acts"><button type="button" class="sec" data-a="close">Vazgeç</button><button class="pri">Giriş yap</button></div></form>');
}
/* siteye gonderilecek kayit */
function record(m) {
  var on = m.t.filter(function (t) { return t.on; }), s = agg(m), av = function (k) { return A.mean(on, function (t) { return t.s[k]; }); }, r = function (v, d) { return Math.round(v * Math.pow(10, d)) / Math.pow(10, d); }, h = num(m.stage);
  var warn = checks(m).filter(function (c) { return !c[0]; }).map(function (c) { return '- ' + c[1]; });
  return { id: m.siteId, t: m.date, Q: r(s.mean, 3), esel: isFinite(h) ? h : null, saat: String(on[0].time || '').slice(0, 5) || null, su: null, hava: null, sicaklik: null, ruzgar: null, ekip: m.team || null,
    not: 'ADCP Debi uygulaması' + (m.dev ? ', ' + m.dev : '') + '\n' + on.length + ' geçiş, sapma %' + f(s.cov, 2) + ', genişlik ' + f(av('width'), 1) + ' m, alan ' + f(av('area'), 2) + ' m², ort. hız ' + f(av('meanV'), 3) + ' m/s\nGeçişler: ' + on.map(function (t) { return f(t.s.total, 3); }).join(' / ') + '\nDeneme sürümü: sonuç WinRiver II ile doğrulanmalıdır.' + (warn.length ? '\nDikkat:\n' + warn.join('\n') : ''),
    kaynak: 'adcp-debi', A: r(av('area'), 2), V: r(av('meanV'), 3), B: r(av('width'), 2), sapma: r(s.cov, 2), gecis: on.length };
}
var busy = false;
function shots(m) { return m.t.filter(function (t) { return t.on; }).slice(0, 6).map(function (t) { var c = document.createElement('canvas'); Object.defineProperty(c, 'clientWidth', { value: 900 }); c._bg = true; contour(c, result(m, t), 320); return c.toDataURL('image/jpeg', 0.85).split(',')[1]; }); }
function soft() { if ($('#sheet').hidden && (view.n === 'home' || view.n === 'm')) { var y = $('#main').scrollTop; render(); $('#main').scrollTop = y; } }
function flush(loud) {
  var m = DB.filter(function (x) { return x.sync === 'wait'; })[0]; if (busy || !m) return; if (!S.user()) { if (loud) accSheet(); return; } busy = true;
  var rec = record(m), key = JSON.stringify(rec);
  S.putRec(m.kod, rec, 0, m.free ? { kod: m.kod, tur: 'serbest', ad: m.station, ark: m.ark || '', konum: m.loc || null, ol: [] } : null).then(function () {
    m.sync = 'ok'; m.sent = key; persist(); var ph = m.ph ? [] : shots(m), p = Promise.resolve(), bad = 0; m.ph = true; ph.forEach(function (b) { p = p.then(function () { return S.photo(m.kod, m.siteId, m.date, b).catch(function () { bad++; }); }); });
    return p.then(function () { persist(); toast(bad ? 'Ölçüm siteye kaydedildi, ' + bad + ' kesit resmi yüklenemedi' : 'Ölçüm siteye kaydedildi'); });
  }).then(function () { busy = false; soft(); flush(false); }, function (e) {
    busy = false; if (e.message === 'net') { if (loud) toast('İnternet yok. Bağlantı gelince kendiliğinden gönderilecek.'); } else if (e.message === 'auth') { if (loud) { toast('Site oturumu kapanmış, yeniden giriş yapın'); accSheet(); } } else { m.sync = ''; m.serr = e.message; persist(); if (loud) toast(e.message); } if (!(loud && e.message === 'auth')) soft();
  });
}
setInterval(function () { if (!L) flush(false); }, 45000); window.addEventListener('online', function () { if (!L) flush(false); });
function syncBox() {
  if (M.sim) return '<p class="mut">Deneme ölçümü siteye gönderilmez.</p>'; var ok = M.t.some(function (t) { return t.on; }); if (!ok) return '';
  if (!M.kod) return S.list().length ? '<button class="sec" style="width:100%" data-a="link">İstasyona bağla ve siteye gönder</button>' : '<button class="sec" style="width:100%" data-a="acc">Siteye göndermek için giriş yapın</button>';
  if (M.sync === 'wait') return '<div class="chk w">Gönderilmeyi bekliyor. İnternet gelince kendiliğinden gider.</div><button class="sec" style="width:100%" data-a="send">Şimdi dene</button>';
  if (M.sync === 'ok' && M.sent === JSON.stringify(Object.assign(record(M), { kaydeden: undefined }))) return '<div class="chk ok">✓ Sitede kayıtlı</div>';
  return (M.serr ? '<div class="chk w">' + esc(M.serr) + '</div>' : '') + '<button class="pri" style="width:100%" data-a="send">' + (M.sync === 'ok' ? 'Değişikliği siteye gönder' : 'Siteye gönder') + '</button>';
}
function newSheet(m, st) {
  selK = st ? st.k : m ? m.kod || null : null; selF = st && st.free ? st : m && m.free ? { free: true, yeni: !m.sent, ad: m.station, ark: m.ark, lat: m.loc ? m.loc.lat : null, lng: m.loc ? m.loc.lng : null } : null; var pv = m || (st && DB.filter(function (x) { return x.kod === st.k; })[0]), nm = m ? m.station : st && st.free ? st.ad : st ? (st.ad || st.k) + (st.ad ? ' (' + st.k + ')' : '') : '', ac = selF && selF.yeni;
  sheet('<h3>' + (m ? 'Ölçüm bilgileri' : selF ? 'İstasyon dışı ölçüm' : 'Yeni ölçüm') + '</h3><form data-f="' + (m ? 'edit' : 'new') + '"><label>' + (selF ? 'Yer adı' : 'İstasyon / yer') + '<input name="station" required maxlength="80" value="' + esc(nm) + '"' + (selK && !ac ? ' readonly' : '') + ' placeholder="' + (selF ? 'Örn. köy girişi menfez' : 'Battal Köprüsü') + '"></label>' + (ac ? '<div class="two"><label>Akarsu<input name="ark" maxlength="60" value="' + esc(selF.ark || '') + '"></label><label>Konum (otomatik)<input name="konum" placeholder="alınıyor…" value="' + (selF.lat !== null ? selF.lat + ', ' + selF.lng : loc && !m ? loc.lat.toFixed(6) + ', ' + loc.lng.toFixed(6) : '') + '"></label></div>' : '') + '<div class="two"><label>Tarih<input name="date" type="date" required value="' + (m ? m.date : today()) + '"></label><label>Seviye (eşel, m)<input name="stage" inputmode="decimal" value="' + esc(m ? m.stage : '') + '"></label><label>Cihazın suya batma derinliği (cm)<input name="draft" inputmode="decimal" required value="' + (pv ? f(pv.draft * 100, 1).replace(',0', '') : '') + '"></label><label>Tahmini en büyük derinlik (m)<input name="maxd" inputmode="decimal" required value="' + (pv ? f(pv.maxd, 1) : '2') + '"></label></div><label>Ölçümü yapan<input name="team" maxlength="80" value="' + esc(m ? m.team : DB[0] ? DB[0].team : '') + '"></label><div class="acts"><button type="button" class="sec" data-a="close">Vazgeç</button><button class="pri">Kaydet</button></div></form>');
}
function checks(m) {
  var t = m.t.filter(function (x) { return x.on; }), c = [], s = agg(m), tot = 0;
  if (!t.length) return c;
  t.forEach(function (x) { tot += x.s.dur; });
  var l = t.filter(function (x) { return x.start === 'L'; }).length;
  c.push(l && l === t.length - l ? [1, 'Gidiş ve dönüş geçişleri eşit (' + l + ' + ' + (t.length - l) + ')'] : [0, 'Gidiş ve dönüş sayısı eşit değil: soldan ' + l + ', sağdan ' + (t.length - l)]);
  c.push(tot >= 720 ? [1, 'Toplam ölçüm süresi ' + dur(tot)] : [0, 'Toplam ölçüm süresi ' + dur(tot) + '; önerilen en az 12:00']);
  if (t.length > 1) { var w = t.reduce(function (a, x) { return Math.max(a, Math.abs(100 * (x.s.total - s.mean) / s.mean)); }, 0); c.push(w <= 5 ? [1, 'Geçişler ortalamadan en çok %' + f(w, 1) + ' sapıyor'] : [0, 'Bir geçiş ortalamadan %' + f(w, 1) + ' sapıyor; %5 üstünde yeni geçiş alın']); }
  t.forEach(function (x) { var lost = 100 * (1 - x.s.goodN / Math.max(1, x.s.n)); if (lost > 10) c.push([0, 'Geçiş ' + x.no + ': verinin %' + f(lost, 0) + '’i kullanılamadı']); if (x.s.total < 0) c.push([0, 'Geçiş ' + x.no + ': debi eksi çıktı. Başlangıç kıyısı ters seçilmiş olabilir']); if (x.s.spike > 0.05 * x.s.n) c.push([0, 'Geçiş ' + x.no + ': taban takibi gürültülü (' + x.s.spike + ' sıçrama). Debi güvenilir olmayabilir, geçişi tekrarlayın']); if (x.s.gap > 8) c.push([0, 'Geçiş ' + x.no + ': arada ' + f(x.s.gap, 0) + ' saniyelik veri boşluğu var, debi yanlış olabilir. Geçişi tekrarlayın']); if (x.s.tail > 3) c.push([0, 'Geçiş ' + x.no + ': sonundaki ' + x.s.tail + ' örnek geçersiz, karşı kıyı eksik kalmış olabilir']); });
  if (!m.mb) c.push([0, 'Hareketli taban testi yapılmadı']);
  else if (!m.mb.ok) c.push([0, 'Hareketli taban testi sonuç vermedi, tekrarlayın']);
  else if (m.mb.moving) c.push([0, 'Taban hareketli (' + f(m.mb.mb, 3) + ' m/s, %' + f(m.mb.pct, 1) + '). Hesaplanan debi gerçekten düşük olabilir; bu sürüm düzeltme yapmaz']);
  else c.push([m.mb.short ? 0 : 1, 'Hareketli taban görülmedi' + (m.mb.short ? ', ama test ' + dur(m.mb.dur) + ' sürdü; önerilen 5:00' : '')]);
  return c;
}
var COLS = [['Başl. kıyı', function (t) { return t.start === 'L' ? 'Sol' : 'Sağ'; }], ['Örnek', 'n', 0], ['Saat', function (t) { return t.time; }], ['Toplam', 'total', 3], ['Fark %', 0, 2], ['Üst', 'top', 3], ['Ölçülen', 'mid', 3], ['Alt', 'bot', 3], ['Sol kıyı', 'left', 3], ['Sağ kıyı', 'right', 3], ['Genişlik', 'width', 2], ['Alan', 'area', 2], ['Ort. hız', 'meanV', 3]];
function table(m, act) {
  var on = m.t.filter(function (t) { return t.on; }), s = agg(m), h = '<table><thead><tr><th>Geçiş</th>' + COLS.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>';
  m.t.forEach(function (t) { h += '<tr class="' + (t.on ? '' : 'off') + '"><td>' + t.no + '</td>' + COLS.map(function (c) { return '<td>' + (typeof c[1] === 'function' ? c[1](t) : c[1] === 0 ? (t.on && s.mean ? f(100 * (t.s.total - s.mean) / s.mean, 2) : '–') : f(t.s[c[1]], c[2])) + '</td>'; }).join('') + '</tr>'; });
  [['Ortalama', 'mean'], ['Std. sapma', 'sd'], ['Sapma/Ort. %', 'cov']].forEach(function (r) { h += '<tr class="sum"><td>' + r[0] + '</td>' + COLS.map(function (c) { if (typeof c[1] !== 'string') return '<td></td>'; var st = A.stats(on.map(function (t) { return t.s[c[1]]; })); return '<td>' + (on.length ? f(st[r[1]], r[1] === 'cov' ? 2 : c[2]) : '–') + '</td>'; }).join('') + '</tr>'; });
  return h + '</tbody></table>';
}
function meas() {
  head(esc(M.station), trDate(M.date), true); var s = agg(M), on = M.t.filter(function (t) { return t.on; }).length, h = '';
  var wr = M.t.filter(function (t) { return t.wr > 0; }), cmp = '';
  if (wr.length) { var wa = A.mean(wr, function (t) { return t.wr; }), ba = A.mean(wr, function (t) { return t.s.total; }); cmp = '<h2>WinRiver II ile karşılaştırma (m³/s)</h2><section class="card"><div class="tw"><table><thead><tr><th>Geçiş</th><th>WinRiver II</th><th>Uygulama</th><th>Fark %</th></tr></thead><tbody>' + wr.map(function (t) { return '<tr><td>' + t.no + '</td><td>' + f(t.wr, 3) + '</td><td>' + f(t.s.total, 3) + '</td><td>' + f(100 * (t.s.total / t.wr - 1), 2) + '</td></tr>'; }).join('') + '<tr class="sum"><td>Ortalama</td><td>' + f(wa, 3) + '</td><td>' + f(ba, 3) + '</td><td>' + f(100 * (ba / wa - 1), 2) + '</td></tr></tbody></table></div></section>'; }
  h += '<section class="card"><div class="row"><div class="g"><span class="mut">Ortalama debi' + simTag(M) + '</span><div class="big">' + (on ? f(s.mean, qd(s.mean)) + '<i>m³/s</i>' : '–') + '</div><span class="mut">' + (on > 1 ? on + ' geçiş, sapma %' + f(s.cov, 2) : on ? '1 geçiş' : 'Geçiş alınmadı') + '</span></div><button class="ic" data-a="edit" aria-label="Ölçüm bilgilerini düzenle">✎</button></div></section>';
  if (M.cur && !L) h += '<section class="card"><b>Yarım kalan kayıt var</b><p class="mut">Ölçüm sürerken sayfa kapanmış. O ana kadar alınan veri duruyor.</p><div class="row"><button class="sec" data-a="kursil">Sil</button>' + (M.cur.mbt ? '' : '<button class="pri" data-a="kurtar">Veriyi aç</button>') + '</div></section>';
  M.t.forEach(function (t, i) { var d = s.mean && t.on ? 100 * (t.s.total - s.mean) / s.mean : null; h += '<button class="item" data-a="trans" data-i="' + i + '"><span class="g"><b>Geçiş ' + t.no + (t.on ? '' : ' (hesap dışı)') + '</b><span class="mut">' + (t.start === 'L' ? 'Sol → Sağ' : 'Sağ → Sol') + ', ' + t.time + ', ' + t.s.n + ' örnek</span></span><span style="text-align:right"><span class="q">' + f(t.s.total, 3) + '</span><br><span class="mut">' + (d === null ? '' : (d > 0 ? '+' : '') + f(d, 2) + '%') + '</span></span></button>'; });
  h += cmp;
  if (M.t.length) h += '<h2>Debi özeti (m³/s)</h2><section class="card"><div class="tw">' + table(M) + '</div></section><h2>Kontroller</h2>' + checks(M).map(function (c) { return '<div class="chk ' + (c[0] ? 'ok' : 'w') + '">' + (c[0] ? '✓ ' : '! ') + esc(c[1]) + '</div>'; }).join('') + '<h2>Site</h2>' + syncBox() + '<h2>Dışarı aktar</h2><div class="row">' + '<button class="sec" data-a="pdf">PDF</button>' + '<button class="sec" data-a="xls">Excel</button>' + '<button class="sec" data-a="rawall">PD0 dosyaları</button>' + '</div>';
  h += '<h2>Diğer</h2><div class="row"><button class="sec" data-a="mbt">Hareketli taban testi</button><button class="sec" data-a="pick">PD0 dosyası aç</button></div><p style="text-align:center"><button data-a="delm" style="color:#9c2a19">Ölçümü sil</button></p>';
  $('#main').innerHTML = h; $('#foot').innerHTML = '<button class="go" data-a="start">' + (M.t.length ? 'Yeni geçiş' : 'İlk geçişe başla') + '</button>';
}
/* kiyi formu */
var SH = [['tri', 'Üçgen (eğimli)'], ['rect', 'Dik duvar']];
function lastEdge(b) { for (var i = M.t.length - 1; i >= 0; i--) { var t = M.t[i]; if (t.start === b) return { d: t.startDist, s: t.startShape }; return { d: t.endDist, s: t.endShape }; } if (M.kod) for (var j = 0; j < DB.length; j++) { var o = DB[j]; if (o !== M && o.kod === M.kod && o.t.length) { var q = o.t[o.t.length - 1]; return q.start === b ? { d: q.startDist, s: q.startShape } : { d: q.endDist, s: q.endShape }; } } return { d: '', s: 'tri' }; }
function seg(n, v, o) { return '<div class="seg" data-seg="' + n + '">' + o.map(function (x) { return '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (x[0] === v) + '">' + x[1] + '</button>'; }).join('') + '<input type="hidden" name="' + n + '" value="' + v + '"></div>'; }
function startSheet() { var last = M.t[M.t.length - 1], b = last ? (last.start === 'L' ? 'R' : 'L') : 'L', e = lastEdge(b); sheet('<h3>Başlangıç kıyısı</h3><form data-f="start">' + '<span class="mut">Akış yönüne bakarken hangi kıyıdasınız?</span>' + seg('start', b, [['L', 'Sol kıyı'], ['R', 'Sağ kıyı']]) + '<label>Cihazın kıyıya uzaklığı (m)<input name="dist" inputmode="decimal" required value="' + (e.d === '' ? '' : f(e.d, 2)) + '"></label><span class="mut">Kıyı şekli</span>' + seg('shape', e.s, SH) + '<div class="acts"><button type="button" class="sec" data-a="close">Vazgeç</button><button class="go">Kayda başla</button></div></form>'); }
function endSheet() { var b = L.meta.start === 'L' ? 'R' : 'L', e = lastEdge(b); sheet('<h3>' + (b === 'L' ? 'Sol' : 'Sağ') + ' kıyı</h3><form data-f="end"><label>Cihazın kıyıya uzaklığı (m)<input name="dist" inputmode="decimal" required value="' + (e.d === '' ? '' : f(e.d, 2)) + '"></label><span class="mut">Kıyı şekli</span>' + seg('shape', e.s, SH) + '<div class="acts"><button class="go">Geçişi kaydet</button></div></form>'); }
function edgeSheet(t, imp) { var v = function (x) { return x === undefined ? '' : f(x, 2); }; sheet('<h3>' + (imp ? 'Dosyanın kıyı bilgileri' : 'Kıyı bilgileri') + '</h3><form data-f="edges"><span class="mut">Başlangıç kıyısı</span>' + seg('start', t.start || 'L', [['L', 'Sol kıyı'], ['R', 'Sağ kıyı']]) + '<div class="two"><label>Başlangıç uzaklığı (m)<input name="d1" inputmode="decimal" required value="' + v(t.startDist) + '"></label><label>Bitiş uzaklığı (m)<input name="d2" inputmode="decimal" required value="' + v(t.endDist) + '"></label></div><span class="mut">Başlangıç kıyı şekli</span>' + seg('s1', t.startShape || 'tri', SH) + '<span class="mut">Bitiş kıyı şekli</span>' + seg('s2', t.endShape || 'tri', SH) + '<div class="acts"><button type="button" class="sec" data-a="close">Vazgeç</button><button class="pri">Kaydet</button></div></form>'); }

/* ---- canli ekran ---- */
function live(full) {
  if (!L) return go({ n: 'm' });
  var mb = L.mbt, r = A.compute(L.ens, L.meta), e = L.ens[L.ens.length - 1], g = r.goodN; L.r = r;
  if (full) { head(mb ? 'Hareketli taban testi' : 'Geçiş ' + L.no, esc(M.station), false); $('#main').innerHTML = '<section class="card" id="lv"></section><section class="card"><canvas id="cv" height="230"></canvas></section><div class="cells" id="lc"></div><section class="card"><canvas id="ct" height="190"></canvas></section>'; }
  var msg, pct = 0, btn = '', sincePhase = L.ens.length ? r.v.slice(L.mark).filter(function (q) { return q.ok; }).length : 0;
  if (mb) { msg = 'Cihazı akıntının güçlü olduğu yerde sabit tutun'; pct = Math.min(1, r.dur / 300); btn = '<button class="sec" data-a="cancel">İptal</button><button class="' + (r.dur >= 300 ? 'go' : 'pri') + '" data-a="mbend"' + (g < 10 ? ' disabled' : '') + '>Testi bitir</button>'; }
  else if (L.phase === 1) { pct = Math.min(1, sincePhase / 10); msg = pct < 1 ? 'Kıyıda bekleyin: ' + sincePhase + ' / 10 örnek' : 'Hazır, kıyıdan ayrılabilirsiniz'; btn = '<button class="sec" data-a="cancel">İptal</button><button class="go" data-a="leave"' + (pct < 1 ? ' disabled' : '') + '>Kıyıdan ayrılıyorum</button>'; }
  else if (L.phase === 2) { msg = 'Karşıya geçin, yavaş ve sabit hızla'; btn = '<button class="sec" data-a="cancel">İptal</button><button class="pri" data-a="arrive">Karşı kıyıdayım</button>'; }
  else { pct = Math.min(1, sincePhase / 10); msg = pct < 1 ? 'Kıyıda bekleyin: ' + sincePhase + ' / 10 örnek' : 'Tamam, geçişi bitirebilirsiniz'; btn = '<button class="sec" data-a="cancel">İptal</button><button class="rec" data-a="finish"' + (sincePhase < 1 ? ' disabled' : '') + '>Geçişi bitir</button>'; }
  var shallow = !mb && L.phase !== 2 && pct < 1 && L.ens.length - L.mark >= 15 && sincePhase < 5;
  if (shallow) btn = btn.replace(' disabled', '');
  if (!e) msg = 'Cihazdan ilk veri bekleniyor…';
  if (pct >= 1 && !L.buzz) { L.buzz = true; N.vibrate(); }
  $('#lv').innerHTML = mb ? '<span class="mut">Geçen süre (önerilen 5:00)</span><div class="big">' + dur(r.dur) + '</div><b>' + msg + '</b><div class="prog"><i style="width:' + pct * 100 + '%"></i></div>' : '<span class="mut">Anlık toplam debi</span><div class="big">' + f(r.total, qd(r.total)) + '<i>m³/s</i></div><b>' + msg + '</b>' + (L.phase !== 2 ? '<div class="prog"><i style="width:' + pct * 100 + '%"></i></div>' : '');
  if ($('#foot').innerHTML !== btn && L.btn !== btn) { $('#foot').innerHTML = btn; L.btn = btn; }
  var q = r.v[r.v.length - 1], bs = e && e.bt ? Math.hypot(e.bt[0], e.bt[1]) : null, ws = q && q.w ? Math.hypot(q.w[0], q.w[1]) : null;
  $('#lc').innerHTML = [['Derinlik', q && q.D ? f(q.D) + ' m' : '–'], ['Su hızı', ws === null ? '–' : f(ws) + ' m/s'], ['Tekne hızı', bs === null ? '–' : f(bs) + ' m/s'], ['Gidilen', f(r.dmg, 1) + ' m'], ['Kayıp veri', r.n ? '%' + f(100 * (1 - g / r.n), 0) : '–'], ['Cihaz pili', e && e.battRaw ? f(e.battRaw / 10, 1) + ' V' : '–']].map(function (c) { return '<div><span>' + c[0] + '</span><b>' + c[1] + '</b></div>'; }).join('');
  var warn = ''; if (e && !e.bt) warn = 'Taban takibi yok: cihaz zemini göremiyor'; else if (e && !e.range) warn = 'Derinlik ölçülemiyor'; else if (!mb && L.phase === 2 && bs > ws * 1.2 && bs > 0.15 && ws !== null) warn = 'Çok hızlı geçiyorsunuz, yavaşlayın'; else if (!mb && L.phase === 2 && r.total < -0.05 && g > 25) warn = 'Debi eksi: başlangıç kıyısı ters seçilmiş olabilir';
  if (shallow) warn = 'Burada su çok sığ, hız ölçülemiyor. Cihazı biraz açığa alın ve kıyı uzaklığını yeni yere göre yazın.';
  if (!D.lost) banner(warn);
  contour($('#cv'), r); track($('#ct'), r);
}
/* ---- cizimler ---- */
var RAMP = [[68, 30, 110], [49, 84, 150], [28, 140, 150], [70, 184, 110], [190, 210, 55], [250, 190, 40]];
function color(t) { t = Math.max(0, Math.min(0.9999, t)) * (RAMP.length - 1); var i = Math.floor(t), a = RAMP[i], b = RAMP[i + 1], k = t - i; return 'rgb(' + a.map(function (v, j) { return Math.round(v + (b[j] - v) * k); }).join() + ')'; }
function canvas(c, hh) { var w = c.clientWidth || 340, d = window.devicePixelRatio || 1, h = hh || +c.getAttribute('height') / (c._d || 1); if (!c._h) c._h = h; h = c._h; c._d = 1; c.width = w * d; c.height = h * d; c.style.height = h + 'px'; var x = c.getContext('2d'); x.scale(d, d); if (c._bg) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); } x.font = '13px Roboto,sans-serif'; x.fillStyle = '#4d646d'; return { x: x, w: w, h: h }; }
function nice(v) { var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
function contour(c, r, hh) {
  if (!c) return; var k = canvas(c, hh), x = k.x, l = 38, t = 42, b = k.h - 22, w = k.w - l - 4, n = Math.max(r.v.length, 30), D = Math.max(0.3, r.maxDepth * 1.08), sp = [];
  r.v.forEach(function (q) { q.cells.forEach(function (e) { if (e.v) sp.push(Math.hypot(e.v[0], e.v[1])); }); });
  sp.sort(function (a, b) { return a - b; }); var lo = sp[Math.floor(sp.length * 0.02)] || 0, hi = sp[Math.floor(sp.length * 0.98)] || 1; if (hi - lo < 0.05) hi = lo + 0.05;
  var Y = function (z) { return t + (b - t) * z / D; }, bw = w / n;
  x.fillText('Su hızı (m/s)', 0, 14); var gx = Math.min(110, k.w * 0.3), gw = k.w - gx - 4; for (var i = 0; i < 60; i++) { x.fillStyle = color(i / 59); x.fillRect(gx + gw * i / 60, 4, gw / 60 + 1, 11); } x.fillStyle = '#4d646d'; x.fillText(f(lo), gx, 30); x.textAlign = 'right'; x.fillText(f(hi), gx + gw, 30); x.textAlign = 'left';
  x.fillStyle = '#e4ebeb'; r.v.forEach(function (q, i) { if (q.D) x.fillRect(l + i * bw, Y(0), bw + 0.6, Y(q.D) - Y(0)); });
  r.v.forEach(function (q, i) { q.cells.forEach(function (e) { if (!e.v) return; x.fillStyle = color((Math.hypot(e.v[0], e.v[1]) - lo) / (hi - lo)); x.fillRect(l + i * bw, Y(e.z - e.h / 2), bw + 0.6, Y(e.h) - Y(0) + 0.6); }); });
  x.strokeStyle = '#10242c'; x.lineWidth = 2.5; x.beginPath(); var st = false; r.v.forEach(function (q, i) { if (!q.D) return; var px = l + (i + 0.5) * bw; if (st) x.lineTo(px, Y(q.D)); else x.moveTo(px, Y(q.D)); st = true; }); x.stroke();
  x.fillStyle = '#4d646d'; x.textAlign = 'right'; x.lineWidth = 1; x.strokeStyle = '#8aa0a433'; var s = nice(D / 4); for (var z = 0; z <= D; z += s) { x.fillText(f(z, s < 0.1 ? 2 : 1), l - 5, Y(z) + 4); x.beginPath(); x.moveTo(l, Y(z)); x.lineTo(l + w, Y(z)); x.stroke(); }
  x.textAlign = 'left'; x.fillText('Derinlik (m)', 0, k.h - 4); x.textAlign = 'right'; x.fillText(r.n + ' örnek', k.w - 4, k.h - 4); x.textAlign = 'left';
}
function track(c, r, hh) {
  if (!c) return; var k = canvas(c, hh), x = k.x, g = r.v.filter(function (q) { return q.ok; }); x.fillText('Tekne izi ve akış yönü', 0, 14); if (!g.length) return;
  var vm = 0; g.forEach(function (q) { vm = Math.max(vm, Math.hypot(q.w[0], q.w[1])); }); var xs = g.map(function (q) { return q.x; }), ys = g.map(function (q) { return q.y; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), ar = 38, s = Math.min((k.w - 2 * ar) / Math.max(1, x1 - x0), (k.h - 24 - 2 * ar) / Math.max(1, y1 - y0)), ox = k.w / 2 - s * (x0 + x1) / 2, oy = 24 + (k.h - 24) / 2 + s * (y0 + y1) / 2, st = Math.max(1, Math.floor(g.length / 60));
  x.strokeStyle = '#2f7fb5'; x.lineWidth = 1.2; g.forEach(function (q, i) { if (i % st) return; x.beginPath(); var a = ox + s * q.x, b = oy - s * q.y; x.moveTo(a, b); x.lineTo(a + q.w[0] / vm * ar, b - q.w[1] / vm * ar); x.stroke(); });
  x.strokeStyle = '#b8321f'; x.lineWidth = 3; x.beginPath(); g.forEach(function (q, i) { var a = ox + s * q.x, b = oy - s * q.y; if (i) x.lineTo(a, b); else x.moveTo(a, b); }); x.stroke();
  var bar = nice((x1 - x0 || 4) / 4); x.fillStyle = '#10242c'; x.fillRect(4, k.h - 6, bar * s, 3); x.fillText(f(bar, bar < 1 ? 1 : 0) + ' m', 4, k.h - 11);
}
function trans() {
  var t = M.t[view.i], r = result(M, t); head('Geçiş ' + t.no, esc(M.station), true); $('#foot').innerHTML = '';
  $('#main').innerHTML = '<section class="card"><span class="mut">Toplam debi' + simTag(M) + '</span><div class="big">' + f(r.total, 3) + '<i>m³/s</i></div></section><section class="card"><canvas id="cv" height="250"></canvas></section><div class="cells">' + [['Üst', f(r.top, 3)], ['Ölçülen', f(r.mid, 3)], ['Alt', f(r.bot, 3)], ['Sol kıyı', f(r.left, 3)], ['Sağ kıyı', f(r.right, 3)], ['Ölçülen pay', '%' + f(r.measPct, 0)], ['Genişlik', f(r.width, 1) + ' m'], ['Alan', f(r.area, 2) + ' m²'], ['Ort. hız', f(r.meanV, 3) + ' m/s'], ['En derin', f(r.maxDepth) + ' m'], ['Süre', dur(r.dur)], ['Kayıp veri', '%' + f(100 * (1 - r.goodN / Math.max(1, r.n)), 0)]].map(function (c) { return '<div><span>' + c[0] + '</span><b>' + c[1] + '</b></div>'; }).join('') + '</div><section class="card"><canvas id="ct" height="210"></canvas></section><div class="row"><button class="sec" data-a="edges">Kıyı bilgileri</button><button class="sec" data-a="toggle">' + (t.on ? 'Hesap dışı bırak' : 'Hesaba kat') + '</button></div><p style="text-align:center"><button data-a="delt" style="color:#9c2a19">Geçişi sil</button></p>';
  contour($('#cv'), r); track($('#ct'), r);
}

/* ---- baglanti kaydi: cihazla konusma metin olarak tutulur ---- */
var LOG = [], logBin = 0;
function log(yon, x) {
  var s = typeof x === 'string' ? x : '', i, d = new Date();
  if (typeof x !== 'string') {
    if (D.st === 'ping') { if (logBin >= 6000) return; logBin += x.length; for (i = 0; i < x.length; i++) s += ('0' + x[i].toString(16)).slice(-2); s = 'hex ' + s; }
    else for (i = 0; i < x.length; i++) s += x[i] === 13 ? '\\r' : x[i] === 10 ? '\\n' : x[i] >= 32 && x[i] < 127 ? String.fromCharCode(x[i]) : '<' + ('0' + x[i].toString(16)).slice(-2) + '>';
  } else s = s.replace(/\r/g, '\\r').replace(/\n/g, '\\n');
  LOG.push(p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + '.' + ('00' + d.getMilliseconds()).slice(-3) + ' ' + yon + ' ' + s); if (LOG.length > 3000) LOG.splice(0, 500);
}
function yolla(s) { log('GIDEN', s); N.send(s); }
function logBtn() { return LOG.length ? '<div class="acts"><button class="sec" data-a="logs">Bağlantı kaydını indir</button></div>' : ''; }

/* ---- cihaz ---- */
var D = {
  st: 'off', name: '', addr: '', model: '', fw: '', txt: '', sim: null, tim: null, lost: false, lastData: 0, wait: null, note: '',
  ready: function () { return this.st === 'idle' || this.st === 'ping'; },
  label: function () { return this.st === 'off' ? 'Cihaz bağla' : this.st === 'conn' ? 'Bağlanıyor…' : this.st === 'setup' ? 'Hazırlanıyor…' : this.sim ? 'Deneme modu' : (this.model || this.name || 'Bağlı'); },
  set: function (s) { this.st = s; var c = $('.conn'); if (c) { c.textContent = this.label(); c.classList.toggle('on', this.ready()); } },
  connect: function (a, n) { this.addr = a; this.name = n; this.sim = null; this.model = ''; this.set('conn'); N.connect(a); },
  close: function () { this.testEnd(); clearTimeout(this.wtm); this.wait = null; if (this.sim) { clearInterval(this.tim); this.sim = null; } else { if (this.st === 'ping') yolla('==='); N.disconnect(); } this.lost = false; banner(''); this.set('off'); },
  /* ping testi: cihaza yalniz CS (baslat) ve === (durdur) gider, hic ayar gonderilmez */
  pt: null,
  testStart: function () { var me = this; if (this.st !== 'idle' || L) return; clearTimeout(this.wtm); this.wait = null; this.str = null; this.last = null; logBin = 0; this.lastData = Date.now(); this.pt = { n: 0, t0: Date.now(), dur: 0 }; $('#toast').classList.remove('s'); this.set('ping');
    if (this.sim) this.tim = setInterval(function () { me.data(me.sim.next()); }, 275); else yolla('CS\r');
    this.pt.tim = setInterval(function () { if (!me.pt) return; if (!me.pt.dur && Date.now() - me.pt.t0 > 60000) me.testStop(); else testSheet(); }, 500); testSheet(); },
  testStop: function () { $('#toast').classList.remove('s'); var me = this, p = this.pt || (this.pt = { n: 0, t0: Date.now(), dur: 0 }); if (p.dur === 1 || this.st !== 'ping') return; p.dur = 1; testSheet();
    function son(ok) { if (me.pt !== p) return; clearInterval(p.tim); p.dur = ok ? 2 : 3; if (ok) { me.str = null; me.set('idle'); } testSheet(); }
    if (this.sim) { clearInterval(this.tim); return son(true); } this.wake(function () { son(true); }, function () { son(false); }); },
  testEnd: function () { if (this.pt) clearInterval(this.pt.tim); this.pt = null; },
  /* metin cevabi bekle */
  expect: function (re, ms, ok, no) { var me = this; clearTimeout(this.wtm); this.txt = ''; this.wait = { re: re, ok: ok }; this.wtm = setTimeout(function () { var t = me.txt; me.wait = null; no(t); }, ms); },
  wake: function (ok, no, n) { var me = this; n = n || 0; this.expect(/(BREAK|Teledyne|RD Instruments|Firmware)[\s\S]*>\s*$/i, 5000, function (t) { var m = /StreamPro|RiverRay|RiverPro|RioPro/i.exec(t); if (m) me.model = m[0]; var v = /Firmware Version:?\s*([\d.]+)/i.exec(t); if (v) { me.fw = v[1]; if (!m) me.model = /^31/.test(v[1]) ? 'StreamPro' : /^44/.test(v[1]) ? 'RiverRay' : ''; } ok(); }, function () { if (n < 3) me.wake(ok, no, n + 1); else no(); }); yolla('==='); },
  cmd: function (list, done) { // her komuttan sonra > bekle
    var me = this, errs = []; (function next() { if (!list.length) return done(errs); var c = list.shift(); me.expect(/>\s*$/, 4000, function (t) { if (/ERR/i.test(t)) errs.push(c); setTimeout(next, 60); }, function () { errs.push(c); next(); }); yolla(c + '\r'); })(); },
  start: function (ok) { // veri akisini baslat
    var me = this; if (this.st === 'ping') return ok(); this.cb = ok; if (this.st === 'setup' && !this.sim) return; this.set('setup'); // hazirlik surerken gelen yeni istek siraya girer
    ok = function () { var f = me.cb; me.cb = null; if (f) f(); };
    if (this.sim) { this.set('ping'); this.tim = setInterval(function () { me.simTick(); }, 275); return ok(); }
    this.wake(function () {
      var d = new Date(), ts = 'TS' + p2(d.getFullYear() % 100) + '/' + p2(d.getMonth() + 1) + '/' + p2(d.getDate()) + ',' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()), c = ['CR1', ts];
      /* WinRiver II'nin .mmt dosyasina yazdigi sabit komutlar: StreamPro CR1 TS WF3 WN20 WS10 WM12; RiverRay yalniz CR1 */
      var deep = false; if (/StreamPro/i.test(me.model)) { var md = Math.max(0.3, M.maxd || 2), ws = Math.max(2, Math.ceil(md * 100 / 20)); deep = ws > 10; c.push('WF3', 'WN' + (deep ? 30 : 20), 'WS' + Math.min(20, ws), 'WM12'); }
      me.cmd(c, function (errs) {
        function run() { yolla('CS\r'); me.lastData = Date.now(); me.str = null; me.set('ping'); ok(); }
        if (errs.length && deep) me.cmd(['WS10', 'WN20', 'WM12'], function () { toast('Bu StreamPro 2 m’den derini ölçmüyor. 10 cm’lik hücrelerle devam ediliyor.'); run(); });
        else { if (errs.length) toast('Cihaz şu ayarı kabul etmedi: ' + errs.join(', ')); run(); }
      });
    }, function () { if (me.st === 'off' || me.st === 'conn') return; if (me.res) { me.st = 'ping'; me.res = false; me.lastData = Date.now(); banner('Cihaz cevap vermiyor, yeniden denenecek. Cihazın açık olduğuna bakın.', true); return; } me.set('idle'); me.cb = null; if (!M) return; if (!L && view.n !== 'm') return; L = null; N.record(''); if (M && M.cur) { N.remove(M.cur.raw); delete M.cur; persist(); } go({ n: 'm' }); banner('Cihaz cevap vermiyor. Cihazı kapatıp açın, WinRiver II’nin bağlı olmadığından emin olun.', true); });
  },
  /* cihaz kapanip acildiysa: ayni kaydi bozmadan olcumu cihazda yeniden baslat */
  resume: function () { var me = this; if (!L || this.sim || this.res || this.st !== 'ping') return; this.res = true; banner('Cihaz yeniden başlatılıyor, olduğunuz yerde bekleyin.', true); this.st = 'idle'; this.start(function () { me.res = false; me.lost = false; if (L) N.record(L.raw); banner(''); toast('Ölçüm sürüyor. Arada veri boşluğu oldu.'); }); },
  simTick: function () { var s = this.sim; if (!L || !s) return; var b = s.next(); N.appendB64(L.raw, b64e(b)); this.data(b); },
  data: function (b) {
    if (this.wait) { var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); this.txt = (this.txt + s).slice(-6000); if (this.wait.re.test(this.txt)) { var w = this.wait; this.wait = null; clearTimeout(this.wtm); w.ok(this.txt); } return; }
    if (this.st !== 'ping') return; var me = this;
    if (!this.str) this.str = new A.Stream(function (e) { me.ens(e); }); this.str.push(b);
  },
  ens: function (e) { this.lastData = Date.now(); if (this.lost) { this.lost = false; banner(''); } this.last = e; if (this.pt) this.pt.n++; if (L) { L.ens.push(e); if (view.n === 'live') live(false); } }
};
window.onBt = function (ev, arg) {
  if (ev === 'd') { var gb = b64d(arg); log('GELEN', gb); return D.data(gb); }
  log('DURUM', ev); if (ev === 'ok') logBin = 0;
  if (ev === 'ok') { if (D.lost) { D.res = false; D.cb = null; clearTimeout(D.wtm); D.wait = null; D.set('ping'); var oncekiVeri = D.lastData; setTimeout(function () { if (L && D.st === 'ping' && D.lastData === oncekiVeri) D.resume(); }, 6000); toast('Bağlantı geri geldi, ölçüm sürüyor'); } else { D.set('setup'); D.wake(function () { D.set('idle'); toast((D.model || 'Cihaz') + ' bağlandı' + (D.fw ? ', yazılım ' + D.fw : '')); ptAc(); }, function () { D.set('idle'); banner(N.web && !DROID ? 'Port açıldı ama cihaz cevap vermedi. COM numarası doğru mu, adaptör cihaza bağlı mı?' : 'Bluetooth bağlandı ama cihaz cevap vermedi. Doğru cihazı seçtiniz mi?', true); }); } return; }
  if (ev === 'lost' || ev === 'fail') {
    if (L && !D.sim) { D.lost = true; D.set('conn'); banner('Bluetooth koptu, yeniden bağlanılıyor. Cihaza yaklaşın, olduğunuz yerde bekleyin.', true); setTimeout(function () { if (L && D.lost) N.connect(D.addr); }, 2500); }
    else if (D.pt && D.st === 'ping') { D.testEnd(); clearTimeout(D.wtm); D.wait = null; sheet(''); D.set('off'); banner('Bağlantı koptu, cihaz hâlâ ping atıyor olabilir. Cihazı düğmesinden kapatın.', true); }
    else { D.set('off'); banner(ev === 'fail' ? N.web && !DROID ? 'COM portu açılamadı. WinRiver II, ParaniWin veya TRDI Toolz açıksa kapatıp yeniden deneyin.' : 'Bağlanılamadı. Cihaz açık ve yakında mı? Başka bilgisayara bağlıysa önce onu kapatın.' : 'Cihaz bağlantısı kesildi.', true); }
  }
  if (ev === 'perm') { D.set('off'); banner('Bluetooth izni verilmedi. Telefon ayarlarından “Yakındaki cihazlar” iznini açın.', true); }
  if (ev === 'off') { D.set('off'); banner('Telefonun Bluetooth’u kapalı.', true); }
};
setInterval(function () { if (!L || D.st !== 'ping' || D.sim || D.lost) return; var g = Date.now() - D.lastData; if (g > 20000) D.resume(); else if (g > 12000) banner('12 saniyedir veri gelmiyor. Cihaza yaklaşın.', true); }, 3000);
var ptw = false; // ping testi icin baglaniliyor: baglaninca test penceresi acilir
function ptAc() { if (ptw) { ptw = false; $('#toast').classList.remove('s'); connSheet(); } }
function testSheet() {
  var p = D.pt, e = D.last; if (!p) return; var sn = Math.floor((Date.now() - p.t0) / 1000), a = function (c, k, t) { return '<button class="' + c + '" data-a="' + k + '">' + t + '</button>'; }, h = '', b;
  if (p.dur < 2) h += '<p><b>' + (p.dur ? 'Ping durduruluyor…' : p.n ? 'Cihaz ping atıyor, veri geliyor' : sn > 10 ? 'Cihazdan veri gelmedi. Ping’i durdurun.' : 'Ping başlatıldı, veri bekleniyor…') + '</b></p>';
  else h += '<p><b>' + (p.dur === 2 ? '✓ Ping durdu, cihaz beklemede' : 'Cihaz durduğunu bildirmedi') + '</b></p>' + (p.dur === 3 ? '<p>Yeniden deneyin. Yine olmazsa cihazı düğmesinden kapatın.</p>' : '');
  h += '<p>Gelen örnek: <b>' + p.n + '</b>' + (e ? '<br>Su/sensör sıcaklığı: <b>' + f(e.temp, 1) + ' °C</b><br>Pusula: <b>' + f(e.heading, 0) + '°</b>' : '') + '</p><p class="mut">' + (D.sim ? 'Deneme modu: veriler yapay.' : 'Cihaza ayar gönderilmez. Su dışında hız ve derinlik çıkmaması normaldir.') + (p.dur ? '' : ' 60 saniyede kendiliğinden durur.') + '</p>';
  b = '<div class="acts">' + (p.dur === 0 ? a('rec', 'ptdur', 'Ping’i durdur') : p.dur === 2 ? a('sec', 'close', 'Kapat') + a('rec', 'disc', 'Bağlantıyı kes') : p.dur === 3 ? a('rec', 'ptdur', 'Yeniden durdur') + a('sec', 'disc', 'Bağlantıyı kes') : '') + '</div>' + (p.dur >= 2 ? logBtn() : '');
  if (p.h !== b || !$('#ptb')) { p.h = b; sheet('<h3>Ping testi</h3><div id="ptb">' + h + '</div>' + b); } else $('#ptb').innerHTML = h; // dugme yeniden cizilmez, dokunus bosa gitmez
}
function connSheet() {
  if (D.pt && D.st === 'ping') { D.pt.h = ''; return testSheet(); }
  if (D.st !== 'off') return sheet('<h3>' + esc(D.label()) + '</h3><p class="mut">' + (D.sim ? 'Veriler yapay üretiliyor, gerçek ölçüm değildir.' : esc(D.name) + (D.fw ? ', yazılım ' + esc(D.fw) : '')) + '</p>' + (L ? '' : D.st === 'idle' ? '<div class="acts"><button class="go" data-a="pt">Ping testini başlat</button></div>' : D.st === 'ping' ? '<div class="acts"><button class="sec" data-a="ptdur">Ping’i durdur</button></div>' : '') + '<div class="acts"><button class="sec" data-a="close">Kapat</button><button class="rec" data-a="disc">Bağlantıyı kes</button></div>' + logBtn());
  if (N.web) return sheet('<h3>Cihaz bağla</h3>' + (!N.serial ? '<p>Bu tarayıcı cihaza bağlanamıyor. Sayfayı ' + (DROID ? 'telefonda güncel <b>Chrome</b> ile açın.' : 'bilgisayarda <b>Chrome</b> veya <b>Edge</b> ile açın.') + '</p>'
    : DROID ? '<p>ADCP açık olsun, telefonun Bluetooth ayarından bir kez eşleştirin (şifre 0000, Ağustos 2017 öncesi cihazlarda 0). Bilgisayara bağlıysa önce onu kapatın.</p><input type="hidden" id="baud" value="115200"><div class="acts"><button class="go" data-a="com">Cihazı seç ve bağlan</button></div>'
    : '<p>Bluetooth adaptörü takılı, cihaz açık ve ParaniWin ile eşleşmiş olsun. WinRiver II, ParaniWin ve TRDI Toolz kapalı olmalı.</p><label>Hız (baud)<select id="baud"><option>115200</option><option>57600</option><option>38400</option><option>19200</option><option>9600</option></select></label><div class="acts"><button class="go" data-a="com">COM portu seç ve bağlan</button></div>') + '<div class="acts"><button class="sec" data-a="close">Vazgeç</button><button class="sec" data-a="simon">Deneme modu</button></div>' + logBtn() + alt());
  var l = []; try { l = JSON.parse(N.devices()); } catch (e) {}
  if (l.perm) { sheet(''); return; }
  sheet('<h3>Cihaz seç</h3>' + (l.length ? l.map(function (d) { return '<button class="item" data-a="dev" data-d="' + esc(d.a) + '" data-n="' + esc(d.n) + '"><span class="g"><b>' + esc(d.n) + '</b><span class="mut">' + esc(d.a) + '</span></span></button>'; }).join('') : '<p>Telefonla eşleşmiş cihaz yok.</p>') + '<p class="mut">Cihaz listede yoksa önce telefonun Bluetooth ayarından eşleştirin. Şifre 0000, Ağustos 2017 öncesi cihazlarda 0.</p><div class="acts"><button class="sec" data-a="bts">Bluetooth ayarı</button><button class="sec" data-a="simon">Deneme modu</button></div><div class="acts"><button class="sec" data-a="close">Vazgeç</button></div>' + logBtn());
}
function simBoat() { if (D.sim) { var dir = L.meta.start === 'R' ? -1 : 1; D.sim = new A.Sim({ dir: dir, draft: M.draft, seed: 1 + Math.floor(Math.random() * 1e6), lossy: 0.03, t: Math.floor(Date.now() / 1000) - new Date().getTimezoneOffset() * 60 }); if (L.mbt) D.sim.x = D.sim.W / 2; } }
function begin(meta, mbt) {
  var id = Date.now().toString(36), no = M.t.reduce(function (a, t) { return Math.max(a, t.no); }, 0) + 1; if (D.sim) M.sim = true;
  L = { raw: 'ham_' + M.id + '_' + id + '.PD0', ens: [], meta: meta, phase: 1, mark: 0, no: no, mbt: mbt }; L.meta.draft = M.draft; simBoat(); N.keepOn(true);
  M.cur = { raw: L.raw, meta: Object.assign({}, meta), mbt: !!mbt, at: Date.now() }; persist();
  var bu = L; go({ n: 'live' }); D.start(function () { if (L !== bu) return; N.record(L.raw); D.str = null; });
}
function stopLive() { N.record(''); if (N.keep) N.keep(L.raw); N.keepOn(false); if (D.sim) { clearInterval(D.tim); D.st = 'idle'; } D.lost = false; D.res = false; D.cb = null; var x = L; L = null; if (M && M.cur) { delete M.cur; persist(); } banner(''); return x; }
/* WinRiver II .mmt + PD0 dosyalari */
function decodeXml(b) { var h = String.fromCharCode.apply(null, b.subarray(0, 200)), m = /encoding=["']([\w-]+)["']/i.exec(h), enc = m ? m[1] : 'utf-8'; try { return new TextDecoder(enc, { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1254').decode(b); } }
function parseMmt(b) {
  var x = new DOMParser().parseFromString(decodeXml(b).replace(/<!DOCTYPE[^>]*>/i, ''), 'text/xml'); if (x.querySelector('parsererror')) return null;
  function tx(e, n) { var k = e && e.getElementsByTagName(n)[0]; return k ? k.textContent.trim() : ''; }
  var wr = {}, bt = x.querySelector('Discharge_Summary > BottomTrack'); if (bt) Array.prototype.forEach.call(bt.children, function (i) { wr[+tx(i, 'TransectNmb')] = parseFloat(tx(i, 'TotalQ')); });
  var site = x.getElementsByTagName('Site_Information')[0], out = { name: tx(site, 'Name') || tx(site, 'Site_Name'), t: [] };
  Array.prototype.forEach.call(x.getElementsByTagName('Transect'), function (t) {
    var fl = Array.prototype.map.call(t.getElementsByTagName('File'), function (e) { return e.textContent.trim(); }).filter(function (n) { return /\.PD0$/i.test(n) && !/(SBT|LBT|SMBA)/i.test(n.slice(-12)); })[0]; if (!fl) return;
    var cs = Array.prototype.filter.call(t.children, function (c) { return c.tagName === 'Configuration'; }), c = cs.filter(function (q) { return q.getAttribute('Checked') === '1'; }).pop() || cs.pop(); if (!c || !(parseFloat(tx(c, 'ADCP_Transducer_Depth')) >= 0)) return;
    var L = tx(c, 'Begin_Left_Bank') === 'YES', sh = function (s) { var k = tx(c, 'River_' + s + '_Edge_Type'); return k === '1' ? 'rect' : k === '0' || k === '' ? 'tri' : 'custom'; }, co = function (s) { return parseFloat(tx(c, s + '_Edge_Slope_Coeff')) || 0.3535; }, no = /(\d{3})\.PD0$/i.exec(fl), a = L ? 'Left' : 'Right', z = L ? 'Right' : 'Left';
    out.t.push({ file: fl, nmb: no ? +no[1] : out.t.length, on: t.getAttribute('Checked') !== '0', start: L ? 'L' : 'R', startDist: parseFloat(tx(c, 'Begin_Shore_Distance')) || 0, endDist: parseFloat(tx(c, 'End_Shore_Distance')) || 0, startShape: sh(a), endShape: sh(z), startC: co(a), endC: co(z), draft: parseFloat(tx(c, 'ADCP_Transducer_Depth')), exp: parseFloat(tx(c, 'Power_Curve_Coef')) || 0, other: (+tx(c, 'Top_Discharge_Estimate') || 0) + (+tx(c, 'Bottom_Discharge_Estimate') || 0) });
  });
  out.t.forEach(function (t) { t.wr = wr[t.nmb] || 0; }); return out;
}
function importMmt(files) {
  var nm = function (s) { return String(s).split(/[\\/]/).pop().normalize('NFC').toLocaleLowerCase('tr'); }, mf = files.filter(function (q) { return /\.mmt$/i.test(q.name); })[0]; if (!mf) return toast('.mmt dosyasını da seçin'); var p = parseMmt(mf.bytes); if (!p || !p.t.length) return toast('Bu .mmt dosyası okunamadı');
  var m = { id: Date.now().toString(36), t: [], station: p.name || mf.name.replace(/\.mmt$/i, '').replace(/_0$/, ''), stage: '', team: '', draft: p.t[0].draft, maxd: 2, dev: 'WinRiver II dosyası' }, miss = [];
  p.t.forEach(function (t, i) {
    var q = files.filter(function (x) { return nm(x.name) === nm(t.file); })[0] || files.filter(function (x) { return new RegExp('_' + ('00' + t.nmb).slice(-3) + '\\.PD0$', 'i').test(x.name); })[0]; if (!q) { if (t.wr) miss.push(t.file); return; }
    var raw = 'ham_' + m.id + '_' + i + '.PD0', e; N.putBytes(raw, q.bytes); e = load({ raw: raw }); if (!e.length) { miss.push(t.file); return; }
    var o = Object.assign({}, t, { raw: raw, no: m.t.length + 1, time: clk(e[0]) }); delete o.file; delete o.nmb; if (!m.date) m.date = '20' + p2(e[0].clock[0]) + '-' + p2(e[0].clock[1]) + '-' + p2(e[0].clock[2]); summarize(m, o); m.t.push(o);
  });
  if (!m.t.length) return toast('PD0 dosyaları eksik: .mmt ile aynı klasördeki bütün PD0 dosyalarını seçin'); DB.unshift(m); M = m; persist(); go({ n: 'm' });
  if (miss.length) banner('Açılamayan dosya: ' + miss.join(', ')); else if (p.t.some(function (t) { return t.other; })) banner('WinRiver II bu ölçümde farklı bir üst/alt hesabı kullanmış, sonuçlar ayrılabilir.'); else toast(m.t.length + ' geçiş açıldı');
}
/* dosya secici sonucu */
window.onPick = function (name, raw) { imp = { raw: raw, name: name }; var e = load({ raw: raw }); if (!e.length) { N.remove(raw); imp = null; return toast('Bu dosyada okunabilir PD0 verisi yok'); } edgeSheet({}, true); };
var imp = null;
function fname(m, ext) { return (m.station + ' ' + trDate(m.date)).replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + ext; }

/* ---- raporlar ---- */
function report() {
  var h = '<h1>' + esc(M.station) + ' debi ölçümü' + (M.sim ? ' (DENEME, gerçek ölçüm değildir)' : '') + '</h1><p>Tarih: ' + trDate(M.date) + (M.stage ? ' &nbsp; Seviye: ' + esc(M.stage) + ' m' : '') + ' &nbsp; Batma derinliği: ' + f(M.draft * 100, 0) + ' cm' + (M.dev ? ' &nbsp; Cihaz: ' + esc(M.dev) : '') + (M.team ? ' &nbsp; Ölçen: ' + esc(M.team) : '') + '</p>', s = agg(M);
  h += '<h2>Ortalama debi: ' + f(s.mean, 3) + ' m³/s</h2>' + table(M) + '<p>Debi m³/s, genişlik m, alan m², hız m/s. Üst ve alt bölge 1/6 üs kanunuyla hesaplanmıştır. Hız referansı taban takibidir.</p><h2>Kontroller</h2><ul>' + checks(M).map(function (c) { return '<li>' + (c[0] ? '' : 'Dikkat: ') + esc(c[1]) + '</li>'; }).join('') + '</ul>';
  M.t.forEach(function (t) { if (!t.on) return; var c = document.createElement('canvas'); Object.defineProperty(c, 'clientWidth', { value: 1000 }); contour(c, result(M, t), 280); h += '<div class="pg"><h2>Geçiş ' + t.no + ': ' + f(t.s.total, 3) + ' m³/s</h2><img alt="" src="' + c.toDataURL('image/png') + '"></div>'; });
  $('#print').innerHTML = h;
}
function excel() {
  var s = agg(M), hd = ['Geçiş', 'Hesapta', 'Başlangıç kıyısı', 'Örnek', 'Saat', 'Toplam Q (m³/s)', 'Fark (%)', 'Üst Q', 'Ölçülen Q', 'Alt Q', 'Sol kıyı Q', 'Sağ kıyı Q', 'Genişlik (m)', 'Alan (m²)', 'Ort. hız (m/s)', 'Süre (s)', 'Başl. uzaklığı (m)', 'Bitiş uzaklığı (m)'], rows = [];
  rows.push(['İstasyon', M.station], ['Tarih', trDate(M.date)], ['Seviye (m)', M.stage || ''], ['Batma derinliği (m)', M.draft], ['Cihaz', M.dev || ''], ['Ölçen', M.team || ''], ['Not', M.sim ? 'DENEME VERİSİ, gerçek ölçüm değildir' : ''], ['Ortalama debi (m³/s)', s.mean], ['Standart sapma', s.sd], ['Sapma/Ortalama (%)', s.cov], [], hd);
  M.t.forEach(function (t) { var x = t.s; rows.push([t.no, t.on ? 'Evet' : 'Hayır', t.start === 'L' ? 'Sol' : 'Sağ', x.n, t.time, x.total, t.on ? 100 * (x.total - s.mean) / s.mean : '', x.top, x.mid, x.bot, x.left, x.right, x.width, x.area, x.meanV, x.dur, t.startDist, t.endDist]); });
  rows.push([]); checks(M).forEach(function (c) { rows.push([c[0] ? 'Uygun' : 'Dikkat', c[1]]); });
  var sh = [{ name: 'Özet', rows: rows, head: 11, w: [22, 18, 16, 10, 12, 16, 10, 10, 12, 10, 12, 12, 13, 12, 14, 10, 18, 18] }];
  M.t.forEach(function (t) { var r = result(M, t), e = load(t), q = [['Örnek no', 'Saat', 'Mesafe X (m)', 'Mesafe Y (m)', 'Derinlik (m)', 'Su hızı (m/s)', 'Tekne hızı (m/s)', 'Yön (°)', 'Sıcaklık (°C)', 'Geçerli']]; r.v.forEach(function (v, i) { q.push([e[i].num, clk(e[i]), v.x, v.y, v.D, v.w ? Math.hypot(v.w[0], v.w[1]) : '', e[i].bt ? Math.hypot(e[i].bt[0], e[i].bt[1]) : '', e[i].heading, e[i].temp, v.ok ? 'Evet' : 'Hayır']); }); sh.push({ name: 'Geçiş ' + t.no, rows: q, head: 0, w: [10, 11, 13, 13, 13, 14, 16, 10, 14, 9] }); });
  return window.makeXlsx(sh);
}
window.ADCPApp = { importMmt: importMmt, excel: excel, report: report, state: function () { return { M: M, L: L, D: D, view: view }; } };

/* ---- olaylar ---- */
var act = {
  back: function () { if (!$('#sheet').hidden) return act.close(); if (view.n === 't') go({ n: 'm' }); else if (view.n === 'm') { M = null; go({ n: 'home' }); } else if (N.panel) location.href = '../index.html'; },
  pt: function () { D.testStart(); }, ptev: function () { ptw = !D.ready(); connSheet(); }, ptdur: function () { if (!L) D.testStop(); },
  close: function () { if (D.pt) { if (D.pt.dur !== 2) return toast('Önce ping’i durdurun'); D.testEnd(); } ptw = false; linking = false; if (imp) { if (!imp.keep) N.remove(imp.raw); imp = null; } sheet(''); }, conn: connSheet, new: pickSheet, free: freeSheet, yeniyer: newPlace, yer: function (b) { newSheet(null, places().filter(function (x) { return x.k === b.dataset.k; })[0]); }, man: function () { newSheet(); }, acc: accSheet, st: function (b) { var a = S.list().filter(function (x) { return x.k === b.dataset.k; })[0]; if (linking) { linking = false; M.kod = a.k; M.station = (a.ad || a.k) + (a.ad ? ' (' + a.k + ')' : ''); persist(); sheet(''); render(); act.send(); } else newSheet(null, a); },
  link: function () { linking = true; pickSheet(); }, send: function () { var s = agg(M); if (!(s.mean > 0)) return toast('Debi sıfırdan büyük olmalı. Başlangıç kıyısını kontrol edin.'); if (!M.siteId) M.siteId = Date.now(); M.sync = 'wait'; M.serr = ''; persist(); render(); flush(true); },
  out: function () { S.logout(); sheet(''); render(); }, ref: function () { S.stations().then(function (l) { toast(l.length + ' istasyon güncellendi'); sheet(''); render(); }, function (e) { toast(e.message === 'net' ? 'İnternet yok' : e.message === 'auth' ? 'Oturum kapanmış, yeniden giriş yapın' : e.message); if (e.message === 'auth') accSheet(); }); }, edit: function () { newSheet(M); },
  open: function (b) { M = DB[+b.dataset.i]; go({ n: 'm' }); }, trans: function (b) { go({ n: 't', i: +b.dataset.i }); },
  start: function () { if (!D.ready()) return connSheet(); startSheet(); },
  mbt: function () { if (!D.ready()) return connSheet(); begin({ start: 'L', startDist: 0, endDist: 0 }, true); },
  dev: function (b) { sheet(''); banner(''); D.connect(b.dataset.d, b.dataset.n); }, bts: function () { N.btSettings(); }, logs: function () { var t = 'ADCP Debi baglanti kaydi\r\n' + new Date().toString() + '\r\n' + navigator.userAgent + '\r\nmodel ' + D.model + ' yazilim ' + D.fw + '\r\n\r\n' + LOG.join('\r\n'); var n = N.save('ADCP baglanti kaydi.txt', 'text/plain', b64e(new TextEncoder().encode(t))); toast(n ? 'Kayıt İndirilenler klasöründe' : 'Kaydedilemedi'); },
  com: function () { N.choose(+$('#baud').value).then(function (r) { if (r === 'ok') { sheet(''); banner(''); D.connect('com', DROID ? 'ADCP' : 'COM portu'); } else if (r === 'deny') { sheet(''); banner(DROID ? 'Chrome cihaza erişemedi. Telefon ayarlarında Chrome için “Yakındaki cihazlar” iznini açıp yeniden deneyin.' : 'Tarayıcı COM portuna izin vermedi. Sayfayı Chrome veya Edge ile açın.', true); } else toast(DROID ? 'Cihaz seçilmedi' : 'Port seçilmedi'); }); },
  simon: function () { D.sim = new A.Sim({}); D.model = 'Deneme'; D.set('idle'); sheet(''); toast('Deneme modu açık: veriler yapay'); ptAc(); }, disc: function () { if (L) return toast('Önce geçişi bitirin'); D.close(); sheet(''); },
  leave: function () { L.phase = 2; L.buzz = true; if (D.sim) D.sim.moving = true; live(false); }, arrive: function () { L.phase = 3; L.buzz = false; L.mark = L.ens.length; if (D.sim) D.sim.moving = false; live(false); },
  finish: endSheet,
  cancel: function () { sheet('<h3>Bu kayıt silinsin mi?</h3><p>Şu ana kadar alınan veri kaybolur.</p><div class="acts"><button class="sec" data-a="close">Ölçüme dön</button><button class="rec" data-a="cancel2">Kaydı sil</button></div>'); },
  cancel2: function () { var x = stopLive(); N.remove(x.raw); go({ n: 'm' }); },
  mbend: function () { var x = stopLive(), r = A.movingBed(x.ens, { draft: M.draft }); if (M.mb && M.mb.raw) N.remove(M.mb.raw); M.mb = r; r.raw = x.raw; persist(); go({ n: 'm' }); toast(!r.ok ? 'Yeterli veri yok, testi tekrarlayın' : r.moving ? 'Taban hareketli görünüyor' : 'Hareketli taban görülmedi'); },
  pick: function () { N.pick(); }, mmt: function () { N.pickMany(importMmt); }, edges: function () { edgeSheet(M.t[view.i]); },
  toggle: function () { var t = M.t[view.i]; t.on = !t.on; persist(); render(); },
  kurtar: function () { var c = M.cur, e = load(c); if (!e.length) { toast('Kayıtta okunabilir veri yok'); return; } imp = { raw: c.raw, keep: true }; edgeSheet({ start: c.meta.start, startDist: c.meta.startDist, startShape: c.meta.startShape }, true); toast(e.length + ' örnek bulundu. Geçiş karşı kıyıya varmadıysa debi eksik çıkar.'); },
  kursil: function () { N.remove(M.cur.raw); delete M.cur; persist(); render(); },
  delt: function () { sheet('<h3>Geçiş silinsin mi?</h3><p>Ham verisi de silinir, geri alınamaz.</p><div class="acts"><button class="sec" data-a="close">Vazgeç</button><button class="rec" data-a="delt2">Sil</button></div>'); },
  delt2: function () { var t = M.t.splice(view.i, 1)[0]; N.remove(t.raw); persist(); go({ n: 'm' }); },
  delm: function () { sheet('<h3>Ölçüm silinsin mi?</h3><p>' + esc(M.station) + ' ölçümünün bütün geçişleri silinir, geri alınamaz.</p><div class="acts"><button class="sec" data-a="close">Vazgeç</button><button class="rec" data-a="delm2">Sil</button></div>'); },
  delm2: function () { M.t.forEach(function (t) { N.remove(t.raw); }); if (M.cur) N.remove(M.cur.raw); if (M.mb && M.mb.raw) N.remove(M.mb.raw); DB.splice(DB.indexOf(M), 1); M = null; persist(); go({ n: 'home' }); },
  pdf: function () { report(); setTimeout(function () { N.print(fname(M, '')); }, 300); },
  xls: function () { var n = N.save(fname(M, '.xlsx'), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', b64e(excel())); toast(n ? N.web ? 'Dosya indiriliyor' : 'İndirilenler / ADCP Debi klasörüne kaydedildi' : 'Dosya kaydedilemedi'); },
  rawall: function () { var k = 0; M.t.forEach(function (t) { if (N.save(fname(M, '_' + ('00' + (t.no - 1)).slice(-3) + '.PD0'), 'application/octet-stream', N.readB64(t.raw))) k++; }); toast(k + (N.web ? ' dosya indiriliyor' : ' dosya İndirilenler / ADCP Debi klasöründe')); }
};
document.addEventListener('click', function (ev) {
  var s = ev.target.closest('.seg button'); if (s) { var p = s.parentNode; p.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === s); }); $('input', p).value = s.dataset.v; return; }
  var b = ev.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](b);
});
var linking = false;
function bad(inp, s) { toast(s); inp.focus(); return false; }
document.addEventListener('submit', function (ev) {
  ev.preventDefault(); var F = ev.target, k = F.dataset.f, v = {}; F.querySelectorAll('input').forEach(function (i) { v[i.name] = i.value.trim(); });
  function dist(n) { var x = num(v[n]); if (!(x >= 0 && x < 500)) { bad(F.elements[n], 'Uzaklığı metre olarak yazın'); return null; } return x; }
  if (k === 'login') { var bt = $('.pri', F); bt.disabled = true; bt.textContent = 'Giriş yapılıyor…'; S.login(v.email, F.elements.pw.value).then(function () { return S.stations(); }).then(function (l) { sheet(''); render(); toast('Giriş yapıldı, ' + l.length + ' istasyon geldi'); if (wantK) window.onOpen(wantK); flush(false); }, function (e) { if (S.user()) { sheet(''); render(); toast('Giriş yapıldı ama istasyon listesi alınamadı'); return; } bt.disabled = false; bt.textContent = 'Giriş yap'; toast(e.message === 'net' ? 'İnternet bağlantısı yok' : e.message); }); return; }
  if (k === 'new' || k === 'edit') {
    var dr = num(v.draft), md = num(v.maxd); if (!(dr >= 0 && dr <= 200)) return bad(F.elements.draft, 'Batma derinliğini cm olarak yazın'); if (!(md > 0 && md <= 60)) return bad(F.elements.maxd, 'En büyük derinliği metre olarak yazın');
    var kon = null; if (v.konum) { var kp = /^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/.exec(v.konum); if (!kp || Math.abs(+kp[1]) > 90 || Math.abs(+kp[2]) > 180) return bad(F.elements.konum, 'Konumu 39.9334, 32.8597 gibi yazın veya boş bırakın'); kon = { lat: +kp[1], lng: +kp[2] }; }
    var m = k === 'new' ? { id: Date.now().toString(36), t: [] } : M; m.station = v.station; m.date = v.date; m.stage = v.stage; if (selK) m.kod = selK; if (selF) { m.free = true; if (selF.yeni) { m.ark = v.ark; m.loc = kon; } else { m.ark = selF.ark; m.loc = selF.lat === null ? null : { lat: selF.lat, lng: selF.lng }; } } m.team = v.team; m.draft = dr / 100; m.maxd = md; if (k === 'new') { DB.unshift(m); M = m; } else m.t.forEach(function (t) { summarize(m, t); }); persist(); go({ n: 'm' });
  } else if (k === 'start') { var d = dist('dist'); if (d === null) return; begin({ start: v.start, startDist: d, startShape: v.shape, endDist: 0, endShape: 'tri' }); }
  else if (k === 'end') {
    var d2 = dist('dist'); if (d2 === null) return; var x = stopLive(), t = x.meta; delete t.draft; t.endDist = d2; t.endShape = v.shape; t.raw = x.raw; t.no = x.no; t.on = true; t.time = x.ens.length ? clk(x.ens[0]) : ''; delete cache[t.raw];
    if (!load(t).length) cache[t.raw] = x.ens; M.dev = D.sim ? 'Deneme modu' : D.model + (D.fw ? ' ' + D.fw : ''); summarize(M, t); M.t.push(t); persist(); go({ n: 'm' });
  } else if (k === 'edges') {
    var a = dist('d1'); if (a === null) return; var b = dist('d2'); if (b === null) return; var tt2;
    if (imp) { var e = load(imp); tt2 = { raw: imp.raw, no: M.t.reduce(function (q, z) { return Math.max(q, z.no); }, 0) + 1, on: true, time: clk(e[0]) }; M.t.push(tt2); if (imp.keep) delete M.cur; imp = null; } else tt2 = M.t[view.i];
    tt2.start = v.start; tt2.startDist = a; tt2.endDist = b; tt2.startShape = v.s1; tt2.endShape = v.s2; summarize(M, tt2); persist(); sheet(''); render();
  }
});
window.onBack = function () { if (!$('#sheet').hidden) { act.close(); return true; } if (L) { toast('Ölçüm sürüyor. Çıkmak için İptal’e basın.'); return true; } if (view.n === 'home') return false; act.back(); return true; };
window.addEventListener('resize', function () { if (view.n === 'live' || view.n === 't') render(); });
render(); var k0 = N.openKod ? N.openKod() : ''; if (k0) window.onOpen(k0); if (S.user()) S.stations().then(function () { soft(); if (wantK && $('#sheet').hidden && view.n === 'home') window.onOpen(wantK); }, function () {}); flush(false);
};
