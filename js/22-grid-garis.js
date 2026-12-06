/* ================================================================
   INDIKATOR GRID — LOGIKA GARIS DI CHART (v63)
   - Menggambar garis horizontal grid di kanvas chart lewat primitive (sama pola dengan rectangle/position), di LAPISAN BAWAH (di belakang candle & objek).
   - Pengaturan dibaca dari halaman Grid (js/21-grid.js, window.pipsGridUI) saat SIMPAN, disimpan di localStorage ('pipsGrid'); warna + opasitas dari pemilih warna bersama (js/08-color-picker.js).
   - Garis = deret harga merata: harga(i) = dasar + i * jarak, i dari iMin sampai iMax. Jumlah garis = total (termasuk garis acuan).
     Koordinat: Koordinat 1 = garis ATAS, Koordinat 2 = garis BAWAH, jarak = K1 - K2. Garis diteruskan ke atas dari K1 dan ke bawah dari K2.
       Sisa (jumlah - 2) dibagi dua: ke atas dapat pembulatan ke atas.
     Pips: garis di titik tengah, jarak = pips x ukuran 1 pip (otomatis dari desimal data). Sisa (jumlah - 1) dibagi dua, ke atas dapat pembulatan ke atas.
   - RINGAN: tidak ada loop jalan sendiri. Digambar hanya saat chart menggambar ulang. Yang dihitung cuma garis yang masuk layar (rentang indeks dari harga atas/bawah layar),
     semuanya satu path + satu stroke(). Kalau jarak antar garis di layar < 4 px (terlalu rapat) garis tidak digambar.
   Cari kode "GG-n": GG-1 muat/simpan, GG-2 hitung deret, GG-3 gambar, GG-4 pasang ke chart & SIMPAN.
================================================================ */
(function () {
  'use strict';
  const chart = window.pipsChart, ser = window.pipsSeries, UI = window.pipsGridUI;
  if (!chart || !ser || !UI) return;
  const candle = ser[0], lineS = ser[1];
  const $ = (id) => document.getElementById(id);

  /* ---------- GG-1: muat / simpan ---------- */
  const KEY = 'pipsGrid', N_MAX = 100000, MIN_GAP = 4;
  const DEF = { on: true, mode: 'koor', k1: 2605, k2: 2600, mid: 2625, pips: 10, n: 50, col: '#10b981', op: 1, w: 1, ls: 'solid' };
  let S = null;   // pengaturan yang dipakai menggambar. null = belum pernah disimpan -> tidak ada garis
  const num = (v) => (typeof v === 'number' && isFinite(v));
  function clean(o) {
    if (!o || typeof o !== 'object') return null;
    const r = Object.assign({}, DEF, o);
    if (!['koor', 'pips'].includes(r.mode)) r.mode = 'koor';
    if (!['solid', 'dashed', 'dotted'].includes(r.ls)) r.ls = 'solid';
    if (typeof r.col !== 'string' || !/^#[0-9a-f]{6}$/i.test(r.col)) r.col = DEF.col;
    r.op = num(r.op) ? Math.max(0, Math.min(1, r.op)) : 1;
    r.on = !!r.on;
    r.w = num(r.w) ? Math.max(1, Math.min(3, r.w)) : 1;
    r.n = num(r.n) ? Math.max(2, Math.min(N_MAX, Math.round(r.n))) : DEF.n;
    ['k1', 'k2', 'mid', 'pips'].forEach((k) => { if (!num(r[k])) r[k] = DEF[k]; });
    return r;
  }
  try { S = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { S = null; }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  if (S) UI.set(S);   // isi halaman pengaturan dengan nilai tersimpan

  /* ---------- GG-2: hitung deret garis (harga(i) = dasar + i * jarak) ---------- */
  function pipSize() {
    const C = window.pipsPositionCore;
    return C && C.pipSize ? C.pipSize() : 0.1;
  }
  let G = null, RGBA = '#10b981';   // G = { base, step, iMin, iMax } atau null; RGBA = warna garis + opasitas
  function calc() {
    G = null;
    if (!S || !S.on) return;
    RGBA = 'rgba(' + parseInt(S.col.slice(1, 3), 16) + ',' + parseInt(S.col.slice(3, 5), 16) + ',' + parseInt(S.col.slice(5, 7), 16) + ',' + S.op + ')';
    if (S.mode === 'koor') {
      const step = S.k1 - S.k2; if (!(step > 0)) return;
      const rest = Math.max(0, S.n - 2), up = Math.ceil(rest / 2), dn = rest - up;
      G = { base: S.k2, step, iMin: -dn, iMax: 1 + up };
    } else {
      const step = S.pips * pipSize(); if (!(step > 0)) return;
      const rest = Math.max(0, S.n - 1), up = Math.ceil(rest / 2), dn = rest - up;
      G = { base: S.mid, step, iMin: -dn, iMax: up };
    }
  }

  /* ---------- GG-3: gambar (hanya garis yang terlihat, satu path, satu stroke) ---------- */
  function draw(sc) {
    if (!G) return;
    const c = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, W = sc.bitmapSize.width, H = sc.bitmapSize.height;
    // rentang harga yang terlihat -> rentang indeks garis (tidak mengulang semua garis)
    const pa = candle.coordinateToPrice(0), pb = candle.coordinateToPrice(H / vr);
    if (pa === null || pb === null || !isFinite(pa + pb)) return;
    const hi = Math.max(pa, pb), lo = Math.min(pa, pb);
    let i0 = Math.ceil((lo - G.base) / G.step), i1 = Math.floor((hi - G.base) / G.step);
    i0 = Math.max(i0, G.iMin); i1 = Math.min(i1, G.iMax);
    if (i1 < i0) return;
    // terlalu rapat? lewati (jarak piksel dua garis berdekatan)
    const ya = candle.priceToCoordinate(G.base), yb = candle.priceToCoordinate(G.base + G.step);
    if (ya === null || yb === null || Math.abs(ya - yb) < MIN_GAP) return;
    const lw = Math.max(1, Math.round(S.w * vr)), off = (lw % 2) ? 0.5 : 0;
    c.save();
    c.strokeStyle = RGBA; c.lineWidth = lw; c.lineCap = 'butt';
    c.setLineDash(S.ls === 'dashed' ? [Math.round(6 * hr), Math.round(4 * hr)] : S.ls === 'dotted' ? [Math.round(1.5 * hr), Math.round(3 * hr)] : []);
    c.beginPath();
    for (let i = i0; i <= i1; i++) {
      const y = candle.priceToCoordinate(G.base + i * G.step);
      if (y === null || !isFinite(y)) continue;
      const py = Math.round(y * vr) + off;
      c.moveTo(0, py); c.lineTo(W, py);
    }
    c.stroke();
    c.restore();
  }

  /* ---------- GG-4: pasang ke chart (satu primitive per seri, yang aktif sesuai tipe chart) + SIMPAN ---------- */
  let lineMode = false;
  function makePrim(isLine) {
    const p = {
      attached(a) { p.req = a.requestUpdate; }, detached() {},
      updateAllViews() { if (isLine === lineMode) calc(); },
      paneViews: () => isLine === lineMode ? [view] : []
    };
    const view = { zOrder: () => 'bottom', renderer: () => ({ draw(t) { t.useBitmapCoordinateSpace((sc) => draw(sc)); } }) };
    return p;
  }
  const p1 = makePrim(false), p2 = makePrim(true);
  candle.attachPrimitive(p1); lineS.attachPrimitive(p2);
  const req = () => { calc(); if (p1.req) p1.req(); if (p2.req) p2.req(); };
  const sel = $('chartTypeSel');
  if (sel) sel.addEventListener('change', (e) => { lineMode = e.target.value === 'line'; req(); });
  window.addEventListener('pips:data-reload', req);   // data baru: ukuran pip bisa berubah
  req();

  const toast = $('pips-toast'); let toastT = null;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  // Listener tahap "capture" supaya jalan SEBELUM tombol SIMPAN menutup halaman (21-grid.js). Kalau tidak valid: halaman tetap terbuka.
  $('gr-save').addEventListener('click', (e) => {
    const v = clean(UI.get());
    if (v.mode === 'koor' && !(v.k1 > v.k2)) { e.stopImmediatePropagation(); say('Koordinat 1 harus lebih besar dari Koordinat 2'); return; }
    if (v.mode === 'pips' && !(v.pips > 0)) { e.stopImmediatePropagation(); say('Jarak pips harus lebih dari 0'); return; }
    S = v; store(); req();
  }, true);

  // API untuk toggle di popup Indikator (js/20-indikator.js): hidup/mati tanpa membuka halaman. Belum pernah SIMPAN = pakai nilai bawaan (DEF)
  window.pipsGrid = {
    isOn: () => !!(S && S.on),
    setOn(v) { S = clean(Object.assign({}, S || DEF, { on: !!v })); store(); UI.set(S); req(); }
  };

  // Buka halaman lagi tanpa SIMPAN: kembalikan isi form ke pengaturan tersimpan (perubahan yang dibatalkan tidak menempel)
  const tile = document.querySelector('.ind-ic[data-set="grid"]');
  if (tile) tile.addEventListener('click', () => UI.set(S || DEF));
})();
