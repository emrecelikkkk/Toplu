/* Bilgisayar tarayicisi icin kopru: COM portu (Web Serial, Chrome/Edge), IndexedDB kayit, indirme. Android'de devreye girmez. */
(function () {
'use strict';
if (window.Native) return window.startApp();
var PANEL = !!window.ADCP_PANEL, SK = 'hdo_oturum';
var mem = {}, db = null, port = null, reader = null, rec = '', baud = 115200, want = false, wl = null, wq = Promise.resolve();
function b64d(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
function b64e(a) { var s = ''; for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }
function flat(n) { var l = mem[n]; if (!Array.isArray(l)) return new Uint8Array(0); var t = 0, o = 0; l.forEach(function (x) { t += x.length; }); var r = new Uint8Array(t); l.forEach(function (x) { r.set(x, o); o += x.length; }); mem[n] = [r]; return r; }
function put(n) { if (!db) return; try { db.transaction('d', 'readwrite').objectStore('d').put(typeof mem[n] === 'string' ? mem[n] : flat(n), n); } catch (e) {} }
function app(n, x) { (mem[n] = mem[n] || []).push(x); }
async function run(p) {
  try { await p.open({ baudRate: baud, bufferSize: 65536 }); } catch (e) { if (want) window.onBt('fail', ''); return; }
  port = p; window.onBt('ok', '');
  try {
    while (want && p.readable) {
      reader = p.readable.getReader();
      try { for (;;) { var r = await reader.read(); if (r.done) break; if (r.value && r.value.length) { if (rec) app(rec, r.value.slice()); window.onBt('d', b64e(r.value)); } } }
      finally { reader.releaseLock(); reader = null; }
      if (!want) break;
    }
  } catch (e) {}
  try { await p.close(); } catch (e) {}
  var lost = want && port === p; if (port === p) port = null; if (lost) window.onBt('lost', '');
}
/* olcum surerken ham veriyi 4 saniyede bir kalici yaz: sayfa kapansa da gecis kurtarilabilsin */
setInterval(function () { if (rec && mem[rec]) put(rec); }, 4000);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
if (PANEL && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('../sw.js').catch(function () {});
var chosen = null;
function mail(s) { if (s.user && s.user.email) return s.user.email; try { var p = s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); while (p.length % 4) p += '='; return JSON.parse(atob(p)).email || ''; } catch (e) { return ''; } }
function sesGet() { try { var s = JSON.parse(localStorage.getItem(SK) || 'null'); return s && s.refresh_token ? JSON.stringify({ a: s.access_token, r: s.refresh_token, x: s.expires_at || 0, e: mail(s) }) : ''; } catch (e) { return ''; } }
function sesPut(t) { try { if (!t) return localStorage.removeItem(SK); var s = JSON.parse(t); localStorage.setItem(SK, JSON.stringify({ access_token: s.a, refresh_token: s.r, expires_at: Math.floor(s.x), user: { email: s.e } })); } catch (e) {} }
window.Native = {
  web: true, panel: PANEL, openKod: function () { return PANEL ? new URLSearchParams(location.search).get('kod') || '' : ''; }, serial: 'serial' in navigator,
  choose: async function (b) { baud = b; var p; try { p = await navigator.serial.requestPort(); } catch (e) { return e && e.name === 'NotFoundError' ? 'none' : 'deny'; } chosen = p; return 'ok'; },
  connect: async function () { want = true; var p = chosen; if (port) return; try { var l = await navigator.serial.getPorts(); if (l.length && l.indexOf(p) < 0) { var i = p.getInfo(); p = l.filter(function (q) { var j = q.getInfo(); return j.usbVendorId === i.usbVendorId && j.usbProductId === i.usbProductId; })[0] || p; chosen = p; } } catch (e) {} run(p); },
  disconnect: function () { want = false; setTimeout(function () { if (!want && reader) reader.cancel().catch(function () {}); }, 400); },
  send: function (s) { wq = wq.then(async function () { if (!port || !port.writable) return; var w = port.writable.getWriter(); try { await w.write(new TextEncoder().encode(s)); } catch (e) {} finally { w.releaseLock(); } }); },
  readText: function (n) { if (PANEL && n === 'oturum.json') return sesGet(); return typeof mem[n] === 'string' ? mem[n] : ''; }, writeText: function (n, t) { if (PANEL && n === 'oturum.json') { sesPut(t); return true; } mem[n] = t; put(n); return true; },
  readB64: function (n) { return b64e(flat(n)); }, appendB64: function (n, b) { app(n, b64d(b)); if (!rec) rec = n; },
  remove: function (n) { delete mem[n]; if (db) try { db.transaction('d', 'readwrite').objectStore('d').delete(n); } catch (e) {} },
  record: function (n) { var o = rec; rec = n; if (o && o !== n && mem[o]) put(o); }, keep: put,
  locate: function () { if (navigator.geolocation) navigator.geolocation.getCurrentPosition(function (p) { window.onLoc(p.coords.latitude, p.coords.longitude); }, function () {}, { timeout: 10000, maximumAge: 300000 }); },
  devices: function () { return '[]'; }, btSettings: function () {}, vibrate: function () {}, print: function (n) { var t = document.title; document.title = n; window.print(); document.title = t; },
  keepOn: function (on) { if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (x) { wl = x; }).catch(function () {}); else if (wl) { wl.release().catch(function () {}); wl = null; } },
  putBytes: function (n, b) { mem[n] = [b]; put(n); },
  pickMany: function (cb) { var i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.onchange = function () { Promise.all(Array.prototype.map.call(i.files, function (q) { return q.arrayBuffer().then(function (b) { return { name: q.name, bytes: new Uint8Array(b) }; }); })).then(cb); }; i.click(); },
  pick: function () { var i = document.createElement('input'); i.type = 'file'; i.onchange = function () { var q = i.files[0]; if (!q) return; var r = new FileReader(); r.onload = function () { var n = 'ham_dosya_' + Date.now() + '.PD0'; mem[n] = [new Uint8Array(r.result)]; put(n); window.onPick(q.name, n); }; r.readAsArrayBuffer(q); }; i.click(); },
  save: function (n, t, b) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b64d(b)], { type: t })); a.download = n; document.body.appendChild(a); a.click(); a.remove(); return 'x'; }
};
window.addEventListener('beforeunload', function (e) { if (window.ADCPApp && (ADCPApp.state().L || ADCPApp.state().D.pt && ADCPApp.state().D.st === 'ping')) { e.preventDefault(); e.returnValue = ''; } });
var done = false; function boot() { if (!done) { done = true; window.startApp(); } }
try {
  var rq = indexedDB.open('adcp-debi', 1); rq.onupgradeneeded = function () { rq.result.createObjectStore('d'); }; rq.onerror = boot;
  rq.onsuccess = function () { db = rq.result; var c = db.transaction('d').objectStore('d').openCursor(); c.onerror = boot; c.onsuccess = function () { var k = c.result; if (!k) return boot(); mem[k.key] = typeof k.value === 'string' ? k.value : [new Uint8Array(k.value)]; k.continue(); }; };
} catch (e) { boot(); }
setTimeout(function () { if (!done) { db = null; boot(); } }, 4000);
})();
