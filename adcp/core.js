/* PD0 cozucu + debi hesabi. Hem uygulamada hem node testlerinde calisir. */
(function (root) {
'use strict';
var BAD = -32768;
function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function i16(b, o) { var v = u16(b, o); return v > 32767 ? v - 65536 : v; }

/* ---------- PD0 ---------- */
function decode(b) { // b: tek ensemble (checksum haric)
  var nT = b[5], off = {}, i, k;
  for (i = 0; i < nT; i++) {
    var o = u16(b, 6 + 2 * i);
    if (o + 2 > b.length) continue;
    off[u16(b, o)] = o;
  }
  var F = off[0x0000], V = off[0x0080];
  if (F === undefined || V === undefined || F + 42 > b.length || V + 28 > b.length) return null;
  var e = { bt: null, cells: [], nb: b[F + 8] };
  e.fw = b[F + 2] + '.' + ('0' + b[F + 3]).slice(-2);
  var ang = [15, 20, 30, 0][b[F + 5] & 3] || (F + 58 < b.length ? b[F + 58] : 0);
  if (!(ang >= 10 && ang <= 45)) ang = 20;
  e.angle = ang;
  e.lag = (u16(b, F + 40) + u16(b, F + 34)) / 100;
  var nc = b[F + 9], cs = u16(b, F + 12) / 100, d1 = u16(b, F + 32) / 100;
  e.frame = (b[F + 25] >> 3) & 3; // 0 isin 1 cihaz 2 tekne 3 dunya
  e.num = u16(b, V + 2) + (b[V + 11] << 16);
  e.clock = [b[V + 4], b[V + 5], b[V + 6], b[V + 7], b[V + 8], b[V + 9], b[V + 10]];
  e.t = Date.UTC(2000 + e.clock[0], Math.max(0, e.clock[1] - 1), e.clock[2] || 1, e.clock[3], e.clock[4], e.clock[5]) / 1000 + e.clock[6] / 100;
  e.heading = u16(b, V + 18) / 100; e.pitch = i16(b, V + 20) / 100; e.roll = i16(b, V + 22) / 100;
  e.temp = i16(b, V + 26) / 100;
  e.battRaw = V + 42 <= b.length ? b[V + 34] : 0;
  // donusum matrisi
  var M = null, m = off[0x3200];
  if (m !== undefined && m + 34 <= b.length) {
    M = [[], [], [], []];
    for (i = 0; i < 4; i++) for (k = 0; k < 4; k++) M[i][k] = i16(b, m + 2 + i * 8 + k * 2) / 10000;
    if (!M[0].some(Boolean) || !M[1].some(Boolean)) M = null;
  }
  if (!M) { var a = 1 / (2 * Math.sin(ang * Math.PI / 180)); var ce = a * Math.SQRT1_2; M = [[a, -a, 0, 0], [0, 0, -a, a], [0, 0, 0, 0], [ce, ce, -ce, -ce]]; }
  var h = e.frame === 3 ? 0 : e.heading * Math.PI / 180, ch = Math.cos(h), sh = Math.sin(h);
  var uc = 0;
  function vel(o, sinir) { // m/s, pusula yonune dondurulmus [dogu, kuzey]
    var v = [i16(b, o), i16(b, o + 2), i16(b, o + 4), i16(b, o + 6)], x, y;
    if (e.frame === 0) {
      var kotu = v.indexOf(BAD);
      if (kotu >= 0) { // uc isinli cozum: hata hizi sifir kabul edilir (WinRiver II gibi)
        if (v.indexOf(BAD, kotu + 1) >= 0 || !M[3][kotu]) return null;
        var t = 0; for (var j = 0; j < 4; j++) if (j !== kotu) t += M[3][j] * v[j];
        v[kotu] = -t / M[3][kotu]; uc++;
      } else if (sinir) { var er = 0; for (j = 0; j < 4; j++) er += M[3][j] * v[j]; if (Math.abs(er) > sinir * 1000) return null; }
      x = y = 0;
      for (var q = 0; q < 4; q++) { x += M[0][q] * v[q]; y += M[1][q] * v[q]; }
    } else { if (v[0] === BAD || v[1] === BAD) return null; x = v[0]; y = v[1]; }
    x /= 1000; y /= 1000;
    return [x * ch + y * sh, -x * sh + y * ch];
  }
  // taban takibi
  var B = off[0x0600], r = [];
  if (B !== undefined && B + 32 <= b.length) {
    for (i = 0; i < 4; i++) {
      var rg = u16(b, B + 16 + 2 * i);
      if (B + 81 <= b.length) rg += b[B + 77 + i] * 65536;
      if (rg > 0) r.push(rg / 100);
    }
    var bv = vel(B + 24, 1); // hata hizi 1 m/s uzeri taban takibi atilir
    if (bv) e.bt = [-bv[0], -bv[1]]; // tekne hizi
  }
  if (r.length >= 2) {
    // tek isin digerlerinden cok saparsa disla
    var s = r.slice().sort(function (p, q) { return p - q; }), md = (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
    var g = r.filter(function (x) { return Math.abs(x - md) <= 0.5 * md; });
    if (g.length >= 2) { var tp = g.reduce(function (p, q) { return p + q; }, 0), wt = 0, wd = 0; g.forEach(function (x) { var w = 1 - x / tp; wt += w; wd += w * x; }); e.range = wd / wt; e.rmin = Math.min.apply(null, g); }
  }
  function add(o, n, first, size) {
    for (var c = 0; c < n; c++) { if (o + 10 + c * 8 > b.length) break; e.cells.push({ r: first + c * size, h: size, v: vel(o + 2 + c * 8) }); }
  }
  var SL = off[0x0010], SV = off[0x0110];
  if (SL !== undefined && SV !== undefined) add(SV, b[SL + 2], u16(b, SL + 5) / 100, u16(b, SL + 3) / 100);
  if (off[0x0100] !== undefined) add(off[0x0100], nc, d1, cs);
  return e;
}

/* akistan gelen parcalari ensemble'lara ayirir */
function Stream(cb) { this.buf = new Uint8Array(0); this.cb = cb; this.bad = 0; }
Stream.prototype.push = function (chunk) {
  var b = new Uint8Array(this.buf.length + chunk.length);
  b.set(this.buf); b.set(chunk, this.buf.length);
  var p = 0;
  while (p + 6 <= b.length) {
    if (b[p] !== 0x7f || b[p + 1] !== 0x7f) { p++; continue; }
    var n = u16(b, p + 2);
    if (n < 40 || n > 12000 || b[p + 5] === 0 || b[p + 5] > 40) { p++; continue; }
    if (p + n + 2 > b.length) break;
    var s = 0; for (var i = 0; i < n; i++) s += b[p + i];
    if ((s & 0xffff) !== u16(b, p + n)) { this.bad++; p++; continue; }
    var e = null; try { e = decode(b.subarray(p, p + n)); } catch (x) { this.bad++; }
    if (e) this.cb(e);
    p += n + 2;
  }
  this.buf = b.slice(p);
};
function parseAll(bytes) { var out = []; var s = new Stream(function (e) { out.push(e); }); s.push(bytes); out.bad = s.bad; return out; }

/* ---------- debi ---------- */
var KES = 1, EXP = 1 / 6, EDGE_N = 10;
var SHAPE = { tri: 0.3535, rect: 0.91 };
function shapeC(s, c) { return s === 'custom' ? (+c || 0.3535) : SHAPE[s] || 0.3535; }

/* m: {draft,start:'L'|'R',startDist,endDist,startShape,endShape,startC,endC,edgeN} */
function compute(ens, m) {
  var b1 = (m.exp > 0 && m.exp < 1 ? +m.exp : EXP) + 1, draft = +m.draft || 0, N = m.edgeN || EDGE_N;
  var R = { n: ens.length, top: 0, mid: 0, bot: 0, left: 0, right: 0, total: 0, lostBt: 0, lostDepth: 0, lostW: 0, v: [], maxDepth: 0, area: 0, dur: 0, len: 0, tail: 0, gap: 0, fill: 0 };
  var sgn = m.start === 'R' ? 1 : -1, last = null, x = 0, y = 0, good = [], cosA, onceT = null, ax = 0, ay = 0, acik = 0; // ax,ay: son gecerli ornekten beri gidilen yol
  /* taban takibi kopan orneklerde tekne hizi, onceki ve sonraki gecerli deger arasindan dogrusal alinir */
  var BT = ens.map(function (e) { return e.bt; }), onc = -1, i;
  for (i = 0; i < ens.length; i++) {
    if (!ens[i].bt) continue;
    if (onc >= 0 && i - onc > 1) { var T = ens[i].t - ens[onc].t; if (T > 0 && T <= 30) for (var g1 = onc + 1; g1 < i; g1++) { var kk = (ens[g1].t - ens[onc].t) / T; if (kk >= 0 && kk <= 1) BT[g1] = [ens[onc].bt[0] + kk * (ens[i].bt[0] - ens[onc].bt[0]), ens[onc].bt[1] + kk * (ens[i].bt[1] - ens[onc].bt[1])]; } }
    onc = i;
  }
  for (i = 0; i < ens.length; i++) {
    var e = ens[i], t = e.t, bt = BT[i], q = { i: i, x: 0, y: 0, D: null, cells: [], ok: false, w: null };
    if (last === null) last = t;
    var dt = t - last; if (dt < -43200) dt += 86400; if (!(dt >= 0)) dt = 0; // gece yarisi / saat geri
    /* gidilen yol her ornegin kendi tekne hiziyla toplanir; suyu olculemeyen orneklerde beklenen sure yol sayilmaz */
    var dk = onceT === null ? 0 : t - onceT; if (dk < -43200) dk += 86400; if (!(dk >= 0)) dk = 0; onceT = t;
    if (bt) { ax += bt[0] * (dk + acik); ay += bt[1] * (dk + acik); acik = 0; } else acik += dk;
    cosA = Math.cos(e.angle * Math.PI / 180);
    if (!e.bt) R.lostBt++;
    if (!e.range) R.lostDepth++;
    if (e.range) {
      var D = draft + e.range, lim = draft + e.rmin * cosA; q.D = D; if (D > R.maxDepth) R.maxDepth = D;
      for (var c = 0; c < e.cells.length; c++) {
        var ce = e.cells[c], z = draft + ce.r;
        if (!ce.v || !(ce.h > 0) || z + ce.h * KES > lim + 1e-6) continue;
        q.cells.push({ z: z, h: ce.h, v: bt ? [ce.v[0] + bt[0], ce.v[1] + bt[1]] : null });
      }
      if (!q.cells.length) R.lostW++;
    }
    if (bt && q.cells.length) {
      var sf = 0, sz = 0, sx = 0, sy = 0, zt = 1e9, zb = 0, mq = 0, sh = 0;
      q.cells.forEach(function (k) {
        var f = (k.v[0] * ay - k.v[1] * ax) * sgn;
        mq += f * k.h; sh += k.h; sx += k.v[0] * k.h; sy += k.v[1] * k.h;
        sz += Math.pow(Math.max(0, q.D - k.z + k.h / 2), b1) - Math.pow(Math.max(0, q.D - k.z - k.h / 2), b1);
        zt = Math.min(zt, k.z - k.h / 2); zb = Math.max(zb, k.z + k.h / 2);
      });
      zt = Math.max(0, zt); var A = sz > 0 ? 1 / sz : 0, full = Math.pow(q.D, b1), pT = Math.pow(q.D - zt, b1), pB = Math.pow(Math.max(0, q.D - zb), b1);
      R.top += mq * A * (full - pT); R.bot += mq * A * pB; R.mid += mq * A * (pT - pB);
      q.w = [sx * A * full / q.D, sy * A * full / q.D]; // derinlik ortalamasi hiz
      q.wm = [sx / sh, sy / sh]; // olculen hucrelerin ortalamasi (kiyi hesabi)
      q.zt = zt; q.zb = zb; q.ok = true;
      x += ax; y += ay; R.len += Math.hypot(ax, ay); ax = ay = 0; if (!e.bt) R.fill++;
      if (good.length && dt > R.gap) R.gap = dt;
      last = t; good.push(q);
    }
    q.x = x; q.y = y; R.v.push(q);
  }
  if (ens.length > 1) { R.dur = ens[ens.length - 1].t - ens[0].t; if (R.dur < 0) R.dur += 86400; }
  for (i = R.v.length - 1; i >= 0 && !R.v[i].ok; i--) R.tail++;
  function edge(list, L, C) {
    if (!list.length || !(L > 0)) return { q: 0, d: list.length ? mean(list, function (g) { return g.D; }) : 0, v: 0, a: 0 };
    var d = mean(list, function (g) { return g.D; });
    var v = Math.hypot(mean(list, function (g) { return g.wm[0]; }), mean(list, function (g) { return g.wm[1]; }));
    return { q: C * L * d * v, d: d, v: v, a: L * d * (C < 0.6 ? 0.5 : 1) };
  }
  var s0 = R.top + R.mid + R.bot, es = s0 < 0 ? -1 : 1;
  var a = edge(good.slice(0, N), +m.startDist, shapeC(m.startShape, m.startC)), z2 = edge(good.slice(-N), +m.endDist, shapeC(m.endShape, m.endC));
  R.startEdge = a; R.endEdge = z2;
  if (m.start === 'R') { R.right = es * a.q; R.left = es * z2.q; } else { R.left = es * a.q; R.right = es * z2.q; }
  R.total = s0 + R.left + R.right;
  // en kesit: bas-son dogrusuna izdusum
  var dx = x, dy = y, L = Math.hypot(dx, dy); R.dmg = L;
  if (L > 0.01) {
    var ux = dx / L, uy = dy / L, pp = 0, pD = null;
    good.forEach(function (g) { g.s = g.x * ux + g.y * uy; if (pD !== null) R.area += (g.s - pp) * (g.D + pD) / 2; pp = g.s; pD = g.D; });
  }
  R.area += a.a + z2.a;
  R.width = L + (+m.startDist || 0) + (+m.endDist || 0);
  R.meanV = R.area > 0 ? R.total / R.area : 0;
  R.boatV = R.dur > 0 ? R.len / R.dur : 0;
  R.waterV = good.length ? mean(good, function (g) { return Math.hypot(g.w[0], g.w[1]); }) : 0;
  R.goodN = good.length; R.spike = spikes(ens);
  R.measPct = R.total ? 100 * R.mid / R.total : 0;
  return R;
}
/* taban takibinde sicrama sayisi: yalniz kalite uyarisi icin, hesabi degistirmez */
function spikes(ens) {
  var med = function (a) { a = a.slice().sort(function (p, q) { return p - q; }); return a[a.length >> 1]; }, d = [], n = 0;
  ens.forEach(function (e, c) {
    if (!e.bt) return; var x = [], y = [];
    for (var k = Math.max(0, c - 4); k <= Math.min(ens.length - 1, c + 4); k++) if (ens[k].bt) { x.push(ens[k].bt[0]); y.push(ens[k].bt[1]); }
    if (x.length > 4) d.push(Math.hypot(e.bt[0] - med(x), e.bt[1] - med(y)));
  });
  if (d.length < 20) return 0; var es = Math.max(0.1, 6 * med(d)); d.forEach(function (v) { if (v > es) n++; }); return n;
}
function mean(a, f) { var s = 0; for (var i = 0; i < a.length; i++) s += f ? f(a[i]) : a[i]; return a.length ? s / a.length : 0; }
function stats(a) { var m = mean(a), s = 0; a.forEach(function (v) { s += (v - m) * (v - m); }); s = a.length > 1 ? Math.sqrt(s / (a.length - 1)) : 0; return { mean: m, sd: s, cov: m ? Math.abs(100 * s / m) : 0 }; }

/* sabit durarak hareketli taban testi */
function movingBed(ens, m) {
  var r = compute(ens, { draft: m.draft, start: 'L', startDist: 0, endDist: 0 }), g = r.v.filter(function (q) { return q.ok; });
  if (g.length < 10) return { ok: false, dur: r.dur };
  var wx = mean(g, function (q) { return q.w[0]; }), wy = mean(g, function (q) { return q.w[1]; }), W = Math.hypot(wx, wy), p = g[g.length - 1];
  var up = W ? -(p.x * wx + p.y * wy) / W : 0, mb = r.dur > 0 ? up / r.dur : 0;
  // tekne, akisla zit yonde gidiyor gorunuyorsa taban hareketlidir
  return { ok: true, dur: r.dur, up: up, mb: mb, w: W, pct: 100 * mb / (W + Math.max(0, mb)), moving: mb > 0 && 100 * mb / (W + mb) > 1, short: r.dur < 300 };
}

/* ---------- simulasyon: sonucu bilinen parabolik kesit ---------- */
function Sim(o) {
  o = o || {};
  this.W = o.width || 24; this.H = o.depth || 1.3; this.U = o.u || 0.42; this.draft = o.draft === undefined ? 0.06 : o.draft;
  this.noise = o.noise === undefined ? 1 : o.noise; this.ray = !!o.ray; this.beam = !!o.beam; this.bed = o.bed || 0;
  this.edge = 1.5; this.dir = o.dir || 1; this.x = this.dir > 0 ? this.edge : this.W - this.edge; this.num = o.num || 1; this.t = o.t || Date.now() / 1000; this.moving = false; this.seed = o.seed || 7; this.speed = o.speed || 0.25; this.lossy = o.lossy || 0;
}
Sim.prototype.rnd = function () { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; };
Sim.prototype.gauss = function () { return (this.rnd() + this.rnd() + this.rnd() + this.rnd() - 2) * 1.7; };
Sim.prototype.depth = function (x) { var u = 2 * x / this.W - 1; return Math.max(0, this.H * (1 - u * u)); };
Sim.prototype.meanV = function (x) { return this.U * Math.pow(this.depth(x) / this.H, 2 / 3); };
Sim.prototype.trueQ = function () { var s = 0, n = 4000, h = this.W / n; for (var i = 0; i < n; i++) { var x = (i + 0.5) * h; s += this.depth(x) * this.meanV(x) * h; } return s; };
Sim.prototype.atEnd = function () { return this.dir > 0 ? this.x >= this.W - this.edge : this.x <= this.edge; };
Sim.prototype.next = function () {
  var dt = 1.1, v = this.moving && !this.atEnd() ? this.speed * this.dir : 0;
  this.x += v * dt; this.t += dt;
  var D = this.depth(this.x), U = this.meanV(this.x), rg = Math.max(0.05, D - this.draft), N = this.noise, me = this;
  var hd = (this.dir > 0 ? 90 : 270) + 6 * Math.sin(this.num / 9), h = hd * Math.PI / 180, ang = this.ray ? 30 : 20;
  var bx = v, by = -this.bed; // taban hareketi (kuzeye akis): taban takibi tekneyi guneye gidiyor sanir
  var S = this.ray ? [[0.05, 0.2, 3]] : null, cs = this.ray ? 0.1 : 0.05, nc = this.ray ? 12 : 25, d1 = this.ray ? 0.4 : 0.1;
  function toFrame(e, n) { // dunya -> tekne (-> isin), mm/s
    var X = e * Math.cos(h) - n * Math.sin(h), Y = e * Math.sin(h) + n * Math.cos(h);
    if (!me.beam) return [X * 1000, Y * 1000, 0, 0];
    var s = Math.sin(ang * Math.PI / 180); return [X * s * 1000, -X * s * 1000, -Y * s * 1000, Y * s * 1000];
  }
  function water(r, H) { // hucre ortalamasi, 1/6 ussu
    var zu = D - me.draft - r + H / 2, zl = Math.max(0, zu - H); if (zu <= 0) return null;
    var u = U * (Math.pow(zu / D, 7 / 6) - Math.pow(zl / D, 7 / 6)) * D / (zu - zl);
    return toFrame(-v + N * 0.03 * me.gauss(), u + N * 0.03 * me.gauss());
  }
  var drop = this.rnd() < this.lossy;
  var parts = [], F = new Uint8Array(59), V = new Uint8Array(60), B = new Uint8Array(89);
  function p16(a, o, x) { x = Math.round(x) & 0xffff; a[o] = x & 255; a[o + 1] = x >> 8; }
  F[2] = this.ray ? 44 : 31; F[3] = 12; F[5] = this.ray ? 2 : 1; F[8] = 4; F[9] = nc; p16(F, 10, 1); p16(F, 12, cs * 100); F[25] = this.beam ? 0 : 0x10; p16(F, 32, d1 * 100);
  V[0] = 0x80; p16(V, 2, this.num & 0xffff); V[11] = this.num >> 16;
  var d = new Date(this.t * 1000); V[4] = d.getUTCFullYear() - 2000; V[5] = d.getUTCMonth() + 1; V[6] = d.getUTCDate(); V[7] = d.getUTCHours(); V[8] = d.getUTCMinutes(); V[9] = d.getUTCSeconds(); V[10] = Math.floor(d.getUTCMilliseconds() / 10);
  p16(V, 18, ((hd % 360) * 100)); p16(V, 20, 100 * this.gauss()); p16(V, 22, 100 * this.gauss()); p16(V, 26, 1140); V[34] = 124;
  B[1] = 6; for (var i = 0; i < 4; i++) p16(B, 16 + 2 * i, drop ? 0 : 100 * rg * (1 + N * 0.01 * this.gauss()));
  toFrame(-bx + N * 0.004 * this.gauss(), -by + N * 0.004 * this.gauss()).forEach(function (x, k) { p16(B, 24 + 2 * k, drop ? BAD : x); });
  function velBlock(id, r0, H, n) {
    var a = new Uint8Array(2 + 8 * n); p16(a, 0, id);
    for (var c = 0; c < n; c++) { var w = r0 + c * H + H / 2 < rg ? water(r0 + c * H, H) : null; if (me.rnd() < 0.02 * N) w = null; for (var k = 0; k < 4; k++) p16(a, 2 + c * 8 + k * 2, w ? w[k] : BAD); }
    return a;
  }
  parts.push(F, V, velBlock(0x0100, d1, cs, nc), B);
  if (S) { var sl = new Uint8Array(7); sl[0] = 0x10; sl[2] = 3; p16(sl, 3, 5); p16(sl, 5, 20); parts.push(sl, velBlock(0x0110, 0.2, 0.05, 3)); }
  var hl = 6 + 2 * parts.length, n = hl; parts.forEach(function (p) { n += p.length; });
  var out = new Uint8Array(n + 2), o = hl; out[0] = out[1] = 0x7f; p16(out, 2, n); out[5] = parts.length;
  parts.forEach(function (p, k) { p16(out, 6 + 2 * k, o); out.set(p, o); o += p.length; });
  var s = 0; for (i = 0; i < n; i++) s += out[i]; p16(out, n, s & 0xffff);
  this.num++; return out;
};
root.ADCP = { decode: decode, Stream: Stream, parseAll: parseAll, compute: compute, stats: stats, mean: mean, movingBed: movingBed, Sim: Sim, EDGE_N: EDGE_N };
if (typeof module !== 'undefined') module.exports = root.ADCP;
})(typeof window !== 'undefined' ? window : globalThis);
