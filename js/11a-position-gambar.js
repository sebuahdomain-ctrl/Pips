/* Pips position (bagian 2/4) — RENDER: pip, label, gambar zona & garis di kanvas chart (POS-4). Variabel bersama lewat window.pipsPositionCore (dibuat di 11-position.js). */
(function () {
  const C = window.pipsPositionCore; if (!C) return;
  const { candle, lineS, EN_LINE, stOf, paneW, paneH, Y, tmap, toX, toL, toP, geo, handles, isLk } = C;
  /* ---------- POS-4: Render di kanvas chart ---------- */
  let buf = new Float32Array(5 * 256), vis = [], nVis = 0;
  // Ukuran 1 pip = 10 poin. 1 poin = langkah harga terkecil, dibaca dari jumlah desimal data (maks 6). Contoh: 2 desimal -> pip 0.1; 3 desimal -> pip 0.01; 5 desimal -> pip 0.0001.
  let pipKey = '', pipVal = 0.0001;
  function pipSize() {
    const d = window.pipsData && window.pipsData.full ? window.pipsData.full() : null;
    if (!d || !d.length) return pipVal;
    const k = d.length + '|' + d[d.length - 1].time;
    if (k === pipKey) return pipVal;
    pipKey = k;
    let dec = 0;
    for (let i = Math.max(0, d.length - 200); i < d.length; i++) {
      const b = d[i];
      for (const v of [b.open, b.high, b.low, b.close]) {
        if (!isFinite(v)) continue;
        for (let n = dec; n < 6; n++) { if (Math.abs(Math.round(v * Math.pow(10, n)) - v * Math.pow(10, n)) < 1e-7) break; dec = n + 1; }
      }
    }
    pipVal = 10 * Math.pow(10, -dec);
    return pipVal;
  }
  // Label berbentuk kotak kecil berlatar warna (TP hijau, SL merah, RR gelap). Hanya angka, tanpa kata "pips".
  const LBL_TP = '#10b981', LBL_SL = '#ef4444', LBL_RR = '#26332d';
  const LBL_TXT_COL = '#ffffff';
  function drawLabel(c, txt, x, y, base, bg, hr, vr) {
    const padX = Math.round(6 * hr), padY = Math.round(3 * vr), fs = Math.round(11 * hr);
    const w = Math.round(c.measureText(txt).width) + padX * 2, h = fs + padY * 2, rad = Math.round(4 * hr);
    const x0 = Math.round(x - w / 2), y0 = base === 'bottom' ? y - h : y;
    c.beginPath();
    if (c.roundRect) c.roundRect(x0, y0, w, h, rad); else c.rect(x0, y0, w, h);
    c.fillStyle = bg; c.fill();
    c.textBaseline = 'middle'; c.fillStyle = LBL_TXT_COL;
    c.fillText(txt, x, y0 + h / 2 + Math.round(0.5 * vr));
  }
  // Satu posisi = 3 label: TP (di atas garis TP), SL (di bawah garis SL), RR (di atas garis Entry). Dihitung dari harga, jadi ikut berubah saat digeser.
  function drawLabels(c, sc, n, rd, prices, from, rrCol) {   // rrCol(i) = warna label RR (ikut zona tujuan garis proyeksi), kosong = LBL_RR   // from = indeks pertama yang diberi label
    const hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, auto = pipSize(), gap = Math.round(4 * vr);
    c.font = '600 ' + Math.round(11 * hr) + 'px "Plus Jakarta Sans", system-ui, sans-serif';
    c.textAlign = 'center';
    for (let i = from; i < n; i++) {
      const pr = prices(i); if (!pr) continue;
      const pip = pr[3] || auto;   // pr[3] = ukuran 1 pip kustom milik posisi ini (kosong = otomatis)
      const sd = pr[4], tp = sd ? (pr[1] - pr[0]) / pip : (pr[0] - pr[1]) / pip, sl = sd ? (pr[1] - pr[2]) / pip : (pr[2] - pr[1]) / pip;   // Short: TP di bawah entry, SL di atas
      if (!isFinite(tp + sl)) continue;
      const cxp = Math.round((rd(i, 0) + rd(i, 1)) / 2 * hr);
      const yt = Math.round(rd(i, 2) * vr), ye = Math.round(rd(i, 3) * vr), ys = Math.round(rd(i, 4) * vr);
      const tT = sd ? sl : tp, tB = sd ? tp : sl;   // label garis atas / bawah layar
      drawLabel(c, (tT >= 0 ? '+' : '') + tT.toFixed(1), cxp, yt - gap, 'bottom', sd ? LBL_SL : LBL_TP, hr, vr);
      drawLabel(c, (tB >= 0 ? '+' : '') + tB.toFixed(1), cxp, ys + gap, 'top', sd ? LBL_TP : LBL_SL, hr, vr);
      if (Math.abs(sl) > 1e-9) drawLabel(c, '1 : ' + parseFloat((Math.abs(tp) / Math.abs(sl)).toFixed(2)), cxp, ye - gap, 'bottom', (rrCol && rrCol(i)) || LBL_RR, hr, vr);
    }
  }
  function compute() {
    const W = paneW(), H = paneH();
    if (buf.length < C.positions.length * 5) buf = new Float32Array(C.positions.length * 5 + 256);
    nVis = 0;
    let m = null, gotM = false;   // peta waktu hanya dihitung kalau ada posisi LAIN yang ikut digambar (sama dengan rectangle)
    for (let i = 0; i < C.positions.length; i++) {
      const o = C.positions[i]; if (o === C.sel) continue;
      if (!gotM) { m = tmap(); gotM = true; }
      if (!m) break;
      const b = geo(o, m);
      if (!b || b.x2 < 0 || b.x1 > W || b.yS < 0 || b.yT > H) continue;
      const j = nVis * 5; buf[j] = b.x1; buf[j + 1] = b.x2; buf[j + 2] = b.yT; buf[j + 3] = b.yE; buf[j + 4] = b.yS;
      vis[nVis++] = o;
    }
    vis.length = nVis;
  }
  // Satu posisi = 2 isi + 3 garis datar (solid, jadi cukup fillRect). Digambar per kelompok warna: 5 kali set warna untuk SEMUA posisi.
  function drawAll(sc) {
    const c = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio;
    const sb = C.sel && geo(C.sel);
    const n = nVis + (sb ? 1 : 0);
    const rd = (i, k) => i < nVis ? buf[i * 5 + k] : (k === 0 ? sb.x1 : k === 1 ? sb.x2 : k === 2 ? sb.yT : k === 3 ? sb.yE : sb.yS);
    // Proyeksi hasil trade (radar) dihitung di js/13-position-proyeksi.js; kalau file itu tidak ada, posisi tetap jalan tanpa proyeksi.
    const P = window.pipsPositionProj, mm = P && n > 0 ? ((C.live && C.live.m) || tmap()) : null;
    const hs = mm ? P.compute({ n: n, nVis: nVis, vis: vis, sel: C.sel, sb: sb, live: C.live, mm: mm, bars: candle.data(), toX: toX, toL: toL, toP: toP, Y: Y }) : [];
    c.save();
    for (let pass = 0; pass < 5; pass++) {
      if (pass === 2 && mm) P.band(c, hs, n, rd, hr, vr, i => { const o = i < nVis ? vis[i] : C.sel, s = stOf(o); return o.sd ? s.sf : s.tf; }, i => { const o = i < nVis ? vis[i] : C.sel, s = stOf(o); return o.sd ? s.tf : s.sf; });   // zona ATAS entry / BAWAH entry (Short: atas = SL, bawah = TP)   // pita isi zona yang dipertebal (warna per posisi)
      let cur = '';   // warna dipasang ulang hanya kalau berbeda dari posisi sebelumnya
      for (let i = 0; i < n; i++) {
        const oi = i < nVis ? vis[i] : C.sel, st = stOf(oi), sd = oi.sd;   // Short: zona/garis atas = SL (merah), bawah = TP (hijau)
        const col = pass === 0 ? (sd ? st.sf : st.tf) : pass === 1 ? (sd ? st.tf : st.sf) : pass === 2 ? (sd ? st.sl : st.tl) : pass === 3 ? EN_LINE : (sd ? st.tl : st.sl);
        if (col !== cur) { c.fillStyle = col; cur = col; }
        const x = Math.round(rd(i, 0) * hr), w = Math.round((rd(i, 1) - rd(i, 0)) * hr);
        const yt = Math.round(rd(i, 2) * vr), ye = Math.round(rd(i, 3) * vr), ys = Math.round(rd(i, 4) * vr);
        if (pass === 0) c.fillRect(x, yt, w, ye - yt);
        else if (pass === 1) c.fillRect(x, ye, w, ys - ye);
        else { const lh = Math.max(1, Math.round(st.w * vr)); c.fillRect(x, (pass === 2 ? yt : pass === 3 ? ye : ys) - Math.floor(lh / 2), w, lh); }   // garis TP/Entry/SL: solid, tebal = gaya Long
      }
    }
    if (mm) P.line(c, hs, n, rd, hr, vr);   // garis putus-putus hasil trade
    if (sb) drawLabels(c, sc, n, rd, i => {   // label HANYA untuk posisi terpilih (muncul bersama pegangan resize)
      if (i < nVis) { const o = vis[i]; return [o.pt, o.pe, o.ps, o.pip, o.sd]; }
      const a = toP(sb.yT), e = toP(sb.yE), b = toP(sb.yS);
      if (a === null || e === null || b === null) return null;
      return C.sel.sd ? [b, e, a, C.sel.pip, 1] : [a, e, b, C.sel.pip, 0];   // [TP, entry, SL, pip, short?]
    }, nVis, i => {   // warna label RR: garis proyeksi menuju zona TP -> warna TP, menuju zona SL -> warna SL; tidak ada garis / persis di entry -> abu gelap bawaan
      const q = hs[i]; if (!q) return null;
      const ye = rd(i, 3); if (Math.abs(q.ye2 - ye) < 0.5) return null;
      const o = i < nVis ? vis[i] : C.sel, s = stOf(o), up = q.ye2 < ye;   // garis di atas entry = zona atas (Long: TP, Short: SL)
      return up ? (o.sd ? s.sl : s.tl) : (o.sd ? s.tl : s.sl);
    });
    if (sb && !isLk(C.sel)) {   // pegangan bulat (disembunyikan saat terkunci): gaya sama dengan rectangle (isi putih, garis biru tua 1,5px, jari-jari 5)
      const hls = handles(sb), hq = C.gd && C.gd.hi !== undefined ? hls[C.gd.hi] : null;
      if (hq) {   // crosshair handle (POS-7b): garis putus-putus horizontal + vertikal tepat di pusat handle yang diseret, se-frame dengan handle; labelnya di DOM (C.hxDraw)
        const px = Math.round(hq[0] * hr) + 0.5, py = Math.round(hq[1] * vr) + 0.5;
        c.strokeStyle = '#5f7a6e'; c.lineWidth = Math.max(1, Math.round(hr)); c.setLineDash([Math.round(4 * hr), Math.round(3 * hr)]);
        c.beginPath(); c.moveTo(px, 0); c.lineTo(px, sc.bitmapSize.height); c.moveTo(0, py); c.lineTo(sc.bitmapSize.width, py); c.stroke();
        c.setLineDash([]);
        C.hxDraw(hq[0], hq[1]);
      }
      c.fillStyle = '#fff'; c.strokeStyle = '#0d2c4a'; c.lineWidth = 1.5 * hr;
      for (const q of hls) { c.beginPath(); c.arc(q[0] * hr, q[1] * vr, 5 * hr, 0, 6.2832); c.fill(); c.stroke(); }
    }
    c.restore();
  }
  function makePrim(isLine) {
    const p = {
      attached(a) { p.req = a.requestUpdate; }, detached() {},
      updateAllViews() { if (isLine === C.lineMode && !C.gd) compute(); C.kick(); },   // saat digeser, posisi lain diam: pakai hasil compute sebelumnya
      paneViews: () => isLine === C.lineMode ? [view] : []
    };
    const view = { zOrder: () => 'normal', renderer: () => ({ draw(t) { t.useBitmapCoordinateSpace(sc => drawAll(sc)); } }) };
    return p;
  }
  const p1 = makePrim(false), p2 = makePrim(true);
  candle.attachPrimitive(p1); lineS.attachPrimitive(p2);
  const req = () => { if (p1.req) p1.req(); if (p2.req) p2.req(); };
  document.getElementById('chartTypeSel').addEventListener('change', e => { C.lineMode = e.target.value === 'line'; req(); });
  /* Dibagikan ke file 11a/11b/11c */
  Object.assign(C, { pipSize, req });
})();
