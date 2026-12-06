/* ═══════════════════════════════════════════════════════════════
   PROYEKSI POSITION (Long & Short) (v2) — "radar" hasil trade, dipisah dari mesin Position (js/11*-position-*.js)
   Dipanggil 11a-position-gambar.js saat menggambar (lewat window.pipsPositionProj). Kalau file ini tidak ada, posisi tetap jalan, hanya tanpa proyeksi.
   Murni menggambar di kanvas chart (tidak ada elemen DOM), jadi tidak butuh file CSS.

   Aturan:
   - Proyeksi hanya ada kalau ada candle di dalam zona yang menyentuh garis Entry (low <= Entry <= high).
   - Mulai dari candle pertama yang menyentuh Entry. Candle itu sendiri juga dicek TP/SL, lalu candle-candle sesudahnya sampai ujung kanan zona.
   - Candle kena TP (high >= TP) atau SL (low <= SL) -> garis berhenti di level itu (kena dua-duanya di satu candle: SL didahulukan).
   - Switch per posisi Default / Kustom (o.kz, atur di halaman pensil). Kustom: di CANDLE MASUK saja (candle pertama yang menyentuh Entry) SL diabaikan, hanya TP yang dicek; candle sesudahnya tetap normal.
   - Belum kena apa-apa -> garis berhenti di candle terakhir di zona, di harga close-nya.
   - Pakai candle yang sedang tampil (ikut replay).
   Tampilan: garis putus-putus abu-abu lurus + isi zona dipertebal (pita) dari candle awal sampai candle akhir (lebar) dan dari Entry sampai ujung garis (tinggi), hanya di sisi TP atau SL tempat garisnya berada.

   Ringan: data candle diambil SEKALI per frame (bukan per posisi), hasil tiap posisi disimpan (cache) selama data & posisinya sama.
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const LINE_COL = '#94a3b8';

  // Hasil satu posisi: { s: candle awal, i: candle akhir, p: harga akhir } atau null. d = array candle yang tampil.
  function hitOf(d, o, l1, l2, pe, pt, ps, sd, kz) {
    const n = d ? d.length : 0;
    if (!n) return null;
    if (l1 > l2) { const t = l1; l1 = l2; l2 = t; }
    const k = n + '|' + d[n - 1].time + '|' + l1 + '|' + l2 + '|' + pe + '|' + pt + '|' + ps + '|' + (sd ? 1 : 0) + '|' + (kz ? 1 : 0);
    if (o && o._hk === k) return o._h;
    let r = null;
    const a = Math.max(0, Math.ceil(l1 - 1e-9)), e = Math.min(Math.floor(l2 + 1e-9), n - 1);
    let s0 = -1;
    for (let i = a; i <= e; i++) { const b = d[i]; if (b && b.low <= pe && b.high >= pe) { s0 = i; break; } }
    if (s0 >= 0) {
      for (let i = s0; i <= e; i++) {
        const b = d[i]; if (!b) continue;
        const lewatSL = kz && i === s0;   // KUSTOM: di candle masuk (urutan harga di dalam candle tidak diketahui) SL diabaikan, cuma TP yang dicek. Candle sesudahnya normal.
        if (sd) {   // Short: SL di atas entry (high >= SL), TP di bawah (low <= TP); SL tetap didahulukan
          if (!lewatSL && b.high >= ps) { r = { s: s0, i: i, p: ps }; break; }
          if (b.low <= pt) { r = { s: s0, i: i, p: pt }; break; }
        } else {
          if (!lewatSL && b.low <= ps) { r = { s: s0, i: i, p: ps }; break; }
          if (b.high >= pt) { r = { s: s0, i: i, p: pt }; break; }
        }
      }
      if (!r) { const b = d[e]; r = { s: s0, i: e, p: b ? b.close : pe }; }
    }
    if (o) { o._hk = k; o._h = r; }
    return r;
  }

  // Hitung proyeksi semua posisi yang digambar. Hasil: array hs, hs[i] = null atau { xs, xe, ye2, b0, b1 } (posisi dalam px chart).
  // a = { n, nVis, vis, sel, sb, live, mm, bars, toX, toL, toP, Y }  (i < nVis: posisi tersimpan; i = nVis: posisi terpilih)
  function compute(a) {
    const hs = [], mm = a.mm, d = a.bars;
    if (!mm || !d || !d.length) return hs;
    for (let i = 0; i < a.n; i++) {
      hs[i] = null;
      let o = null, l1, l2, pe, pt, ps, sd = 0;
      if (i < a.nVis) { o = a.vis[i]; l1 = o.l1; l2 = o.l2; pe = o.pe; pt = o.pt; ps = o.ps; sd = o.sd; }
      else if (a.live && a.live.o === a.sel) {   // sedang digeser: pakai posisi piksel live
        const sb = a.sb;
        sd = a.sel.sd;
        l1 = a.toL(sb.x1, mm); l2 = a.toL(sb.x2, mm); pe = a.toP(sb.yE);
        if (sd) { ps = a.toP(sb.yT); pt = a.toP(sb.yS); } else { pt = a.toP(sb.yT); ps = a.toP(sb.yS); }   // yT = garis atas layar (Short: atas = SL)
        if ([l1, l2, pe, pt, ps].some(v => v === null || !isFinite(v))) continue;
      } else { o = a.sel; l1 = o.l1; l2 = o.l2; pe = o.pe; pt = o.pt; ps = o.ps; sd = o.sd; }
      const h = hitOf(d, o, l1, l2, pe, pt, ps, sd, (a.live && a.live.o === a.sel && i >= a.nVis ? a.sel : o).kz); if (!h) continue;
      const xs = a.toX(h.s, mm), xe = a.toX(h.i, mm), ye2 = a.Y(h.p), b0 = a.toX(h.s - 0.5, mm), b1 = a.toX(h.i + 0.5, mm);
      if ([xs, xe, ye2, b0, b1].some(v => v === null || !isFinite(v))) continue;
      hs[i] = { xs: xs, xe: xe, ye2: ye2, b0: b0, b1: b1 };
    }
    return hs;
  }

  // tpFill / slFill boleh berupa teks warna, atau fungsi (indeks posisi) -> teks warna (gaya per posisi).
  // Pita: isi zona ditumpuk sekali lagi (lebih tebal): lebar dari candle awal sampai akhir, tinggi dari Entry sampai ujung garis; hanya di sisi TP atau SL tempat garisnya berada.
  // rd(i, k): 0 = x kiri, 1 = x kanan, 2 = y TP, 3 = y Entry, 4 = y SL (px chart).
  function band(c, hs, n, rd, hr, vr, tpFill, slFill) {
    for (let i = 0; i < n; i++) {
      const q = hs[i]; if (!q) continue;
      const x0 = Math.round(Math.max(rd(i, 0), q.b0) * hr), x1 = Math.round(Math.min(rd(i, 1), q.b1) * hr);
      if (x1 <= x0) continue;
      const yt = Math.round(rd(i, 2) * vr), ye = Math.round(rd(i, 3) * vr), ys = Math.round(rd(i, 4) * vr);
      const ya = Math.round(q.ye2 * vr);   // tinggi ujung garis: pita berhenti di sini (di tengah kalau belum kena TP/SL)
      if (q.ye2 < rd(i, 3)) { const y0 = Math.max(yt, ya); c.fillStyle = typeof tpFill === 'function' ? tpFill(i) : tpFill; c.fillRect(x0, y0, x1 - x0, ye - y0); }          // garis di atas Entry -> zona TP, dari ujung garis sampai Entry
      else if (q.ye2 > rd(i, 3)) { const y1 = Math.min(ys, ya); c.fillStyle = typeof slFill === 'function' ? slFill(i) : slFill; c.fillRect(x0, ye, x1 - x0, y1 - ye); }     // garis di bawah Entry -> zona SL, dari Entry sampai ujung garis
    }
  }

  // Garis putus-putus abu-abu lurus: dari candle awal (level Entry) ke candle akhir (level TP / SL / close).
  function line(c, hs, n, rd, hr, vr) {
    c.strokeStyle = LINE_COL; c.lineWidth = Math.max(1, Math.round(vr));
    c.setLineDash([Math.round(4 * hr), Math.round(4 * hr)]);
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const q = hs[i]; if (!q) continue;
      c.moveTo(Math.round(q.xs * hr), Math.round(rd(i, 3) * vr));
      c.lineTo(Math.round(q.xe * hr), Math.round(q.ye2 * vr));
    }
    c.stroke(); c.setLineDash([]);
  }

  window.pipsPositionProj = { compute: compute, band: band, line: line, hitOf: hitOf };   // hitOf juga dipakai js/17-statistik-hitung.js (hasil TP/SL posisi)
})();
