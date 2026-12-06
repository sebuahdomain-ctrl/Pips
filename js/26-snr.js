/* ================================================================
   INDIKATOR SnR (v86) — replika Support_and_Resistance.mq4 (titik menempel di ujung ekor, level tidak pernah berubah setelah terkonfirmasi)
   - Logika MT4: fractal 2n+1 bar (n kiri + n kanan, perbandingan ketat). n = periode fractal (st.fractal, bawaan 2 = 5 bar persis MT4, min 1, maks 999).
       Fractal atas  -> Resistance = High bar fractal. Fractal bawah -> Support = Low bar fractal.
       Tanpa fractal baru, level lama dibawa terus ke kanan.
   - Tampilan MT4: titik bulat (DRAW_ARROW kode 119, lebar 2), Resistance merah (clrRed), Support biru (clrBlue), satu titik per candle.
   - Fractal di bar j baru dikenali di bar j+n (saat n bar kanannya sudah ada). Saat itu level baru digambar mulai bar j, tepat di ujung ekor
     (sama seperti MT4): titik di bar j .. j+n-1 diisi level baru. Selain n titik itu, titik yang sudah tergambar TIDAK PERNAH berubah/hilang.
     Level hanya bisa dipakai mulai bar j+n (waktu terkonfirmasi), perhitungan hanya memakai candle 0..i.
   - Data mengikuti chart yang sedang tampil, termasuk Replay: dengar event pips:data-set (ganti data), pips:data-push (tambah candle),
     pips:data-reload (CSV baru / data contoh). Tiap candle baru dihitung cukup sekali (incremental).
   - Hidup/mati: toggle baris SnR di popup Indikator. Tersimpan di localStorage 'pipsSnr' bersama pengaturan tampilan (v84):
     tampil/sembunyi Resistance & Support, warna + opasitas masing-masing, bentuk Titik/Garis, ukuran 1-4 px. Diatur dari halaman SnR (js/27-snr-halaman.js) lewat pipsSnr.getStyle/setStyle.
     Periode fractal (v86): ikut tersimpan di 'pipsSnr' (kunci fractal); ganti periode = hitung ulang semua level dari candle yang sedang tampil (termasuk saat Replay).
   - RINGAN: tanpa loop jalan sendiri; digambar saat chart menggambar ulang, hanya candle yang terlihat, satu path + satu fill per warna.
   Cari kode "SNR-n": SNR-1 pengaturan, SNR-2 hitung, SNR-3 gambar, SNR-4 pasang ke chart, SNR-5 kartu popup & API.
================================================================ */
(function () {
  'use strict';
  const chart = window.pipsChart, ser = window.pipsSeries;
  if (!chart || !ser) return;
  const candle = ser[0], lineS = ser[1];
  const $ = (id) => document.getElementById(id);

  /* ---------- SNR-1: pengaturan (bawaan sama dengan MT4: titik 2 px, Resistance merah, Support biru) ---------- */
  const KEY = 'pipsSnr';
  const DEF = { rOn: true, sOn: true, cR: '#ff0000', oR: 1, cS: '#0000ff', oS: 1, shape: 'titik', size: 2, fractal: 2 };
  let on = false, st = Object.assign({}, DEF);
  const clean = (o) => {
    const v = Object.assign({}, DEF, o || {});
    const hex = (c, d) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? c.toLowerCase() : d;
    const op = (a) => { a = Number(a); return isFinite(a) ? Math.max(0, Math.min(1, a)) : 1; };
    return { rOn: !!v.rOn, sOn: !!v.sOn, cR: hex(v.cR, DEF.cR), oR: op(v.oR), cS: hex(v.cS, DEF.cS), oS: op(v.oS),
             shape: v.shape === 'garis' ? 'garis' : 'titik', size: Math.max(1, Math.min(4, Math.round(Number(v.size)) || 2)),
             fractal: Math.max(1, Math.min(999, Math.floor(Number(v.fractal)) || 2)) };
  };
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); on = !!(o && o.on); st = clean(o); } catch (e) { on = false; st = clean(); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({ on }, st))); } catch (e) {} };

  /* ---------- SNR-2: hitung (incremental, hanya melihat bar 0..i) ---------- */
  let T = [], H = [], L = [], R = [], S = [];   // waktu, high, low, resistance, support (NaN = belum ada)
  function step(i) {
    let r = i > 0 ? R[i - 1] : NaN, s = i > 0 ? S[i - 1] : NaN;
    const n = st.fractal;   // periode fractal: n candle kiri + n candle kanan
    if (i >= 2 * n) {
      const j = i - n;   // bar yang baru bisa dipastikan sebagai fractal sekarang
      let up = true, dn = true;   // perbandingan ketat terhadap n bar kiri & n bar kanan; berhenti begitu keduanya gugur
      for (let k = 1; k <= n && (up || dn); k++) {
        if (!(H[j] > H[j - k] && H[j] > H[j + k])) up = false;
        if (!(L[j] < L[j - k] && L[j] < L[j + k])) dn = false;
      }
      // Fractal terkonfirmasi: level baru berlaku mulai bar j (ujung ekor), jadi n titik sebelumnya (bar j .. i-1) ikut diisi level baru, persis MT4
      if (up) { r = H[j]; for (let m = j; m < i; m++) R[m] = r; }
      if (dn) { s = L[j]; for (let m = j; m < i; m++) S[m] = s; }
    }
    R[i] = r; S[i] = s;
  }
  function recalc() {   // hitung ulang semua level dari candle yang ada (dipakai saat periode fractal diganti)
    R = []; S = [];
    for (let i = 0; i < T.length; i++) step(i);
  }
  function rebuild(d) {
    T = []; H = []; L = []; R = []; S = [];
    if (!d) return;
    for (let i = 0; i < d.length; i++) { T[i] = d[i].time; H[i] = d[i].high; L[i] = d[i].low; step(i); }
  }
  function add(k) {
    const n = T.length;
    if (n && k.time < T[n - 1]) return;                       // candle lama: abaikan
    if (n && k.time === T[n - 1]) { H[n - 1] = k.high; L[n - 1] = k.low; step(n - 1); return; }   // candle terakhir diperbarui
    T.push(k.time); H.push(k.high); L.push(k.low); step(n);
  }

  /* ---------- SNR-3: gambar (hanya candle yang terlihat; Titik = bulatan per candle, Garis = poligaris bersambung seperti DRAW_LINE MT4) ---------- */
  function dots(c, arr, i0, i1, ts, hr, vr, r, col, al) {
    c.globalAlpha = al; c.fillStyle = col; c.beginPath();
    for (let i = i0; i <= i1; i++) {
      const v = arr[i]; if (v !== v) continue;
      const x = ts.logicalToCoordinate(i), y = candle.priceToCoordinate(v);
      if (x === null || y === null) continue;
      c.moveTo(x * hr + r, y * vr); c.arc(x * hr, y * vr, r, 0, 6.283185307179586);
    }
    c.fill();
  }
  function line(c, arr, i0, i1, ts, hr, vr, w, col, al) {
    c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath();
    let pen = false;
    for (let i = i0; i <= i1; i++) {
      const v = arr[i]; if (v !== v) { pen = false; continue; }
      const x = ts.logicalToCoordinate(i), y = candle.priceToCoordinate(v);
      if (x === null || y === null) { pen = false; continue; }
      if (pen) c.lineTo(x * hr, y * vr); else c.moveTo(x * hr, y * vr);
      pen = true;
    }
    c.stroke();
  }
  function draw(sc) {
    const n = T.length; if (!on || !n || (!st.rOn && !st.sOn)) return;
    const ts = chart.timeScale(), rg = ts.getVisibleLogicalRange(); if (!rg) return;
    const i0 = Math.max(0, Math.floor(rg.from) - 1), i1 = Math.min(n - 1, Math.ceil(rg.to) + 1);
    if (i1 < i0) return;
    const hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio;
    const c = sc.context; c.save();
    if (st.shape === 'garis') {
      const w = Math.max(1, st.size * hr);
      if (st.rOn) line(c, R, i0, i1, ts, hr, vr, w, st.cR, st.oR);
      if (st.sOn) line(c, S, i0, i1, ts, hr, vr, w, st.cS, st.oS);
    } else {
      const r = Math.max(1.5, st.size * hr);
      if (st.rOn) dots(c, R, i0, i1, ts, hr, vr, r, st.cR, st.oR);
      if (st.sOn) dots(c, S, i0, i1, ts, hr, vr, r, st.cS, st.oS);
    }
    c.restore();
  }

  /* ---------- SNR-4: pasang ke chart (satu primitive per seri, yang aktif sesuai tipe chart) + ikuti data ---------- */
  let lineMode = false;
  function makePrim(isLine) {
    const p = {
      attached(a) { p.req = a.requestUpdate; }, detached() {},
      updateAllViews() {},
      paneViews: () => isLine === lineMode ? [view] : []
    };
    const view = { zOrder: () => 'normal', renderer: () => ({ draw(t) { t.useBitmapCoordinateSpace((sc) => draw(sc)); } }) };
    return p;
  }
  const p1 = makePrim(false), p2 = makePrim(true);
  candle.attachPrimitive(p1); lineS.attachPrimitive(p2);
  const req = () => { if (p1.req) p1.req(); if (p2.req) p2.req(); };
  const sel = $('chartTypeSel');
  if (sel) sel.addEventListener('change', (e) => { lineMode = e.target.value === 'line'; req(); });

  const full = () => (window.pipsData && window.pipsData.full) ? window.pipsData.full() : [];
  window.addEventListener('pips:data-set', (e) => { rebuild(e.detail); req(); });     // replay: pilih bar / mundur / keluar
  window.addEventListener('pips:data-push', (e) => { add(e.detail); req(); });        // replay: maju 1 candle
  window.addEventListener('pips:data-reload', () => { rebuild(full()); req(); });     // CSV baru / data contoh
  rebuild(full());

  /* ---------- SNR-5: hidup/mati (toggle di popup Indikator, js/20-indikator.js) + API ---------- */
  function setOn(v) { on = !!v; store(); req(); }
  function setStyle(o) {
    const old = st.fractal; st = clean(Object.assign({}, st, o));
    if (st.fractal !== old) recalc();
    store(); req();
  }

  // compute(d) = hitung penuh dari array candle (untuk uji), tidak menyentuh state chart
  window.pipsSnr = {
    isOn: () => on, setOn,
    getStyle: () => Object.assign({}, st), setStyle,
    compute: (d) => { const sv = [T, H, L, R, S]; rebuild(d); const out = { R: R.slice(), S: S.slice() }; [T, H, L, R, S] = sv; return out; }
  };
})();
