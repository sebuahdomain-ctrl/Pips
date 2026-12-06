/* Pips position (bagian 3/4) — INTERAKSI: pilih/batal/hapus, crosshair & buat Long, geser/resize, tap, API window.pipsPosition (POS-5 s/d POS-9). Variabel bersama lewat window.pipsPositionCore. */
(function () {
  const C = window.pipsPositionCore; if (!C) return;
  const { candle, ts, wrap, trig, trigOn, ST_KEY, cleanSt, stRaw, setSt, psw, tsH, paneW, paneH, tmap, pos, cl, clampX, clampY, geo, handles, commit, locks, isLk, save, pipSize, req } = C;
  /* ---------- POS-5: Pilih / batal pilih / hapus + zona sentuh ---------- */
  /* Milik bagian ini (dulu di POS-1): ukuran sentuh, ukuran awal posisi, state crosshair & elemen DOM zona sentuh */
  const HIT = 22, GRAB = 26, GAP = 6, MINW = 16, MINV = 40;
  const TP_R = 0.12, SL_R = 0.08, W_R = 0.25;   // ukuran awal: TP naik 12% tinggi chart, SL turun 8%, lebar 1/4 chart
  const LW_R = 0.14, LTP_R = 0.21, LSL_R = 0.14;   // LANDSCAPE (lebar chart > tinggi chart): lebar 14%, TP naik 21%, SL turun 14%. Portrait tetap angka di atas.
  let cx = 0, cy = 0, cd = null, craf = null;   // crosshair
  let dirty = false, raf = null, hb = null;
  const dz = document.createElement('div');
  dz.id = 'pos-draw';
  dz.innerHTML = '<div class="lg-v"></div><div class="lg-h"></div><div class="lg-p"></div><div class="lg-t"></div><div class="lg-d"></div>';
  // Gaya yang WAJIB ada ditaruh inline juga: kalau file CSS belum ikut terganti, zona sentuh tetap menutupi chart (bukan jadi "stiker")
  dz.style.cssText = 'position:absolute;left:0;top:0;display:none;touch-action:none;z-index:4;cursor:crosshair;user-select:none;-webkit-user-select:none';
  wrap.appendChild(dz);
  const vL = dz.children[0], hL = dz.children[1], pL = dz.children[2], tL = dz.children[3], dL = dz.children[4];
  // titik bulat hijau kecil di tengah crosshair (indikator presisi)
  dL.style.cssText = 'position:absolute;left:0;top:0;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#10b981;pointer-events:none;will-change:transform';
  const hz = document.createElement('div');
  hz.id = 'pos-hit';
  hz.style.cssText = 'position:absolute;display:none;touch-action:none;z-index:4;cursor:move';
  wrap.appendChild(hz);
  // POS-7b: crosshair KHUSUS handle: tampil hanya saat sebuah handle diseret. Garis putus-putus horizontal + vertikal digambar di KANVAS chart,
  // satu frame dengan handle-nya (11a-position-gambar.js), jadi menempel persis di pusat handle; handle sendiri jadi titiknya (tanpa titik hijau).
  // #pos-hx hanya memuat label harga (skala kanan) & waktu (skala bawah), posisinya diperbarui dari dalam proses gambar kanvas (C.hxDraw).
  const hx = document.createElement('div');
  hx.id = 'pos-hx';
  hx.innerHTML = '<div class="lg-p"></div><div class="lg-t"></div>';   // hanya LABEL harga & waktu; garisnya digambar di kanvas chart (11a-position-gambar.js) bersama handle
  hx.style.cssText = 'position:absolute;left:0;top:0;display:none;pointer-events:none;z-index:5';
  wrap.appendChild(hx);
  const Gh = { p: hx.children[0], t: hx.children[1] };

  function layout() {   // zona sentuh mengikuti posisi terpilih (dipotong sebatas area chart)
    if (!C.sel) { hz.style.display = 'none'; C.lastKey = ''; C.hideTb(); return; }
    if (C.gd) return;
    C.syncLk();
    C.layoutTb();
    if (isLk(C.sel)) { hz.style.display = 'none'; C.lastKey = ''; return; }   // terkunci: tidak ada zona geser/resize, sentuhan tembus ke chart (tap tetap memilih / batal pilih)
    const b = geo(C.sel), W = paneW(), H = paneH(), k = b ? b.x1 + ',' + b.x2 + ',' + b.yT + ',' + b.yS + '|' + W + '|' + H : '';
    if (!b) { hz.style.display = 'none'; C.lastKey = ''; return; }
    if (k === C.lastKey) return;
    C.lastKey = k;
    const x0 = Math.max(0, b.x1 - HIT), y0 = Math.max(0, b.yT - HIT), x1 = Math.min(W, b.x2 + HIT), y1 = Math.min(H, b.yS + HIT);
    if (x1 > x0 && y1 > y0) { const z = hz.style; z.left = x0 + 'px'; z.top = y0 + 'px'; z.width = (x1 - x0) + 'px'; z.height = (y1 - y0) + 'px'; z.display = 'block'; }
    else hz.style.display = 'none';
  }
  // Zona sentuh dihitung ulang hanya saat ada kabar perubahan (chart digambar ulang, layar berubah) + jaring pengaman ringan 4x/detik.
  function loop() { raf = null; if (!C.sel) return; if (dirty) { dirty = false; layout(); } }
  function kick() { if (!C.sel) return; dirty = true; if (raf === null) raf = requestAnimationFrame(loop); }
  function beat() { hb = null; if (!C.sel) return; layout(); hb = setTimeout(beat, 250); }
  function select(o) { C.sel = o; C.lastKey = ''; layout(); kick(); if (hb === null) hb = setTimeout(beat, 250); req(); }
  function deselect() { const had = !!C.sel; C.sel = null; C.gd = null; C.live = null; hz.style.display = 'none'; hxHide(); C.lastKey = ''; C.hideTb(); if (hb !== null) { clearTimeout(hb); hb = null; } if (had) req(); }
  window.addEventListener('resize', kick); window.addEventListener('orientationchange', kick);
  new MutationObserver(kick).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  function remove() { if (!C.sel || isLk(C.sel)) return; const i = C.positions.indexOf(C.sel); if (i >= 0) C.positions.splice(i, 1); deselect(); save(); C.record(); }
  document.addEventListener('keydown', e => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && C.sel && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); remove(); }
  });

  /* ---------- POS-6: Crosshair interaktif + membuat posisi saat chart diketuk sekali ---------- */
  function fitZone() { dz.style.right = psw() + 'px'; dz.style.bottom = tsH() + 'px'; }
  const pad = n => (n < 10 ? '0' : '') + n;
  function fmtTime(sec) {   // UTC, sama seperti bar replay
    const d = new Date(sec * 1000);
    return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + String(d.getUTCFullYear()).slice(2) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  }
  function fmtPrice(p) {
    try { const f = candle.priceFormatter(); if (f && f.format) return f.format(p); } catch (e) {}
    return p.toFixed(5);
  }
  function timeAt(x) {
    const L = ts.coordinateToLogical(x); if (L === null) return '';
    const d = window.pipsData && window.pipsData.full ? window.pipsData.full() : null;
    const i = Math.round(L);
    return d && i >= 0 && i < d.length ? fmtTime(d[i].time) : '';
  }
  // Menggambar satu crosshair (garis, titik, label harga & waktu) di titik (x, y). g = { v, h, p, t, d } = elemen-elemennya.
  // Dipakai crosshair saat membuat posisi (#pos-draw) dan crosshair handle (#pos-hx).
  function drawCross(g, x, y) {
    const W = paneW(), H = paneH();
    if (g.v) g.v.style.transform = 'translate(' + Math.round(x) + 'px,0)';
    if (g.h) g.h.style.transform = 'translate(0,' + Math.round(y) + 'px)';
    if (g.d) g.d.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    const p = candle.coordinateToPrice(y);
    if (p !== null && isFinite(p)) { g.p.textContent = fmtPrice(p); g.p.style.display = ''; g.p.style.transform = 'translate(' + (W + 1) + 'px,' + Math.round(y) + 'px)'; }
    else g.p.style.display = 'none';
    const tx = timeAt(x);
    if (tx) {
      g.t.textContent = tx; g.t.style.display = '';
      const w = g.t.offsetWidth, tx2 = Math.max(0, Math.min(wrap.clientWidth - w, x - w / 2));
      g.t.style.transform = 'translate(' + Math.round(tx2) + 'px,' + (H + 3) + 'px)';
    } else g.t.style.display = 'none';
  }
  function paintX() {
    craf = null; if (!C.on) return;
    drawCross({ v: vL, h: hL, p: pL, t: tL, d: dL }, cx, cy);
  }
  const reqX = () => { if (craf === null) craf = requestAnimationFrame(paintX); };

  dz.addEventListener('pointerdown', e => {   // gerak RELATIF (seperti trackpad): jari tidak menutupi titiknya
    if (!C.on || cd || !e.isPrimary) return;
    e.preventDefault(); fitZone();
    try { dz.setPointerCapture(e.pointerId); } catch (err) {}
    cd = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: cx, y0: cy, t: performance.now(), moved: false };
  });
  dz.addEventListener('pointermove', e => {
    if (!cd || e.pointerId !== cd.id) return;
    if (Math.hypot(e.clientX - cd.sx, e.clientY - cd.sy) > 8) cd.moved = true;   // sudah menggeser = bukan ketukan
    cx = clampX(cd.x0 + (e.clientX - cd.sx));
    cy = clampY(cd.y0 + (e.clientY - cd.sy));
    reqX();
  });
  dz.addEventListener('pointerup', e => {   // geser lalu lepas = crosshair diam di tempatnya; hanya KETUKAN (jari nyaris tidak bergerak, singkat) yang membuat posisi
  if (!cd || e.pointerId !== cd.id) return;
  const tapped = !cd.moved && Math.hypot(e.clientX - cd.sx, e.clientY - cd.sy) <= 8 && performance.now() - cd.t <= 500;
  cd = null;
  if (tapped) createAtCrosshair();
});
  dz.addEventListener('pointercancel', e => { if (cd && e.pointerId === cd.id) cd = null; });

  function createAtCrosshair() {   // ketukan sekali -> posisi muncul di titik CROSSHAIR (bukan di titik ketukan), jadi entry; TP/SL awal tidak perlu pas
    const W = paneW(), H = paneH(), m = tmap(); if (!m || W < 40 || H < 40) return;
    const land = W > H, wr = land ? LW_R : W_R, tr = land ? LTP_R : TP_R, sr = land ? LSL_R : SL_R;
    const w = Math.max(40, W * wr);
    let x1 = cx, x2 = cx + w; if (x2 > W) { x2 = W; x1 = Math.max(0, W - w); }
    const tg = trig.find(t => t.el.classList.contains('selected')), sd = tg && tg.sd ? 1 : 0;
    const up = sd ? sr : tr, dn = sd ? tr : sr;   // jarak ke garis ATAS / BAWAH layar (Short: atas = SL, bawah = TP)
    const yE = Math.max(H * up, Math.min(H - H * dn, cy));
    const L = { x1, x2, yT: yE - H * up, yE, yS: yE + H * dn };
    const o = { l1: 0, l2: 0, pe: 0, pt: 0, ps: 0 };
    if (sd) o.sd = 1;
    if (!commit(o, L, m)) return;
    setSt(o, C.stDef);   // posisi baru ikut pengaturan terakhir
    if (tg && tg.bt) o.bt = 1;   // dibuat lewat tombol Buy backtest (flag untuk statistik nanti; tetap tampil di kedua mode)
    C.positions.push(o);
    document.querySelectorAll('#sub-bar .tool-btn.selected').forEach(x => x.classList.remove('selected'));
    setOn(false); select(o); save(); C.record();
  }
  function setOn(v) {
    if (v === C.on) return;
    C.on = v; cd = null;
    dz.style.display = v ? 'block' : 'none';
    if (v) { deselect(); fitZone(); cx = paneW() / 2; cy = paneH() / 2; reqX(); }   // mulai dari tengah area chart
  }
  // Urutan listener: 01-chart.js sudah mengatur kelas .selected lebih dulu, di sini tinggal dibaca.
  document.querySelectorAll('#sub-bar .tool-btn').forEach(b => b.addEventListener('click', () => {
    const v = trigOn();
    if (!v) deselect();   // pilih tool lain -> posisi terpilih dilepas
    setOn(v);
  }));
  new ResizeObserver(() => { if (!C.on) return; fitZone(); cx = clampX(cx); cy = clampY(cy); reqX(); }).observe(wrap);
  window.addEventListener('pips:data-reload', () => { if (C.on) reqX(); req(); });

  /* ---------- POS-7: Geser & ubah ukuran (6 pegangan) — piksel dulu, commit saat jari diangkat ---------- */
  // Batas geser untuk SATU sumbu (sama dengan rectangle): kotak utuh tidak boleh keluar area chart; kotak yang sudah melewati tepi
  // bebas digeser asal minimal MINV px kelihatan. Rentang selalu memuat 0 supaya tidak melompat.
  // Crosshair handle: garisnya di kanvas (11a), label harga & waktu di #pos-hx (digambar ulang tiap frame kanvas lewat C.hxDraw)
  function hxShow() { hx.style.right = psw() + 'px'; hx.style.bottom = tsH() + 'px'; hx.style.display = 'block'; }
  function hxHide() { hx.style.display = 'none'; }
  C.hxDraw = (x, y) => { if (hx.style.display !== 'none') drawCross(Gh, x, y); };
  function moveRange(a, b, L) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo >= 0 && hi <= L) return [-lo, L - hi];
    const keep = Math.min(MINV, hi - lo);
    return [Math.min(0, keep - hi), Math.max(0, L - keep - lo)];
  }
  hz.addEventListener('pointerdown', e => {
    if (!C.sel || isLk(C.sel) || !e.isPrimary || C.gd) return;
    e.preventDefault();
    const m = tmap(); if (!m) return;
    const a = pos(e), b = geo(C.sel, m); if (!b) return;
    // Sentuh DEKAT titik bulat = ubah ukuran; sentuh di bagian dalam = geser. Di dalam kotak kecil, jari-jari pegangan mengecil.
    const inside = a[0] >= b.x1 && a[0] <= b.x2 && a[1] >= b.yT && a[1] <= b.yS;
    const vw = Math.min(b.x2, paneW()) - Math.max(b.x1, 0), vh = Math.min(b.yS, paneH()) - Math.max(b.yT, 0);
    const gr = inside ? Math.max(10, Math.min(GRAB, Math.min(vw, vh) * 0.3)) : GRAB;
    let best = null, bd = gr, bi = -1;
    const hl = handles(b);
    for (let i = 0; i < hl.length; i++) {
      const q = hl[i];
      if (q[0] < 0 || q[0] > paneW() || q[1] < 0 || q[1] > paneH()) continue;   // pegangan di luar layar tidak bisa diraih
      const d = Math.hypot(q[0] - a[0], q[1] - a[1]); if (d < bd) { bd = d; best = q; bi = i; }
    }
    if (!best && !inside) { deselect(); return; }
    try { hz.setPointerCapture(e.pointerId); } catch (err) {}
    const o = C.sel;
    C.live = { o, x1: b.x1, x2: b.x2, yT: b.yT, yE: b.yE, yS: b.yS, m };
    C.gd = { o, s: { x1: b.x1, x2: b.x2, yT: b.yT, yE: b.yE, yS: b.yS }, sx: a[0], sy: a[1], rx: moveRange(b.x1, b.x2, paneW()), ry: moveRange(b.yT, b.yS, paneH()) };
    if (best) { C.gd.ox = best[0] - a[0]; C.gd.oy = best[1] - a[1]; C.gd.kx = best[2]; C.gd.ky = best[3]; C.gd.hi = bi; hxShow(); req(); }   // hi = nomor handle yang diseret (dipakai 11a untuk menggambar crosshair di pusat handle itu)
  });
  hz.addEventListener('pointermove', e => {
    if (!C.gd || !C.live) return;
    const s = C.gd.s;
    if (C.gd.kx === undefined) {   // geser seluruh posisi
      const a = pos(e);
      const dx = Math.max(C.gd.rx[0], Math.min(C.gd.rx[1], a[0] - C.gd.sx));
      const dy = Math.max(C.gd.ry[0], Math.min(C.gd.ry[1], a[1] - C.gd.sy));
      C.live.x1 = s.x1 + dx; C.live.x2 = s.x2 + dx; C.live.yT = s.yT + dy; C.live.yE = s.yE + dy; C.live.yS = s.yS + dy;
    } else {                     // tarik pegangan
      const p = pos(e), a = cl([p[0] + C.gd.ox, p[1] + C.gd.oy]);
      if (C.gd.kx) C.live[C.gd.kx] = a[0];
      if (C.gd.ky) C.live[C.gd.ky] = a[1];
      if (C.gd.kx === 'x1') C.live.x1 = Math.min(C.live.x1, C.live.x2 - MINW);
      if (C.gd.kx === 'x2') C.live.x2 = Math.max(C.live.x2, C.live.x1 + MINW);
      if (C.gd.ky === 'yT') C.live.yT = Math.min(C.live.yT, C.live.yE - GAP);
      if (C.gd.ky === 'yS') C.live.yS = Math.max(C.live.yS, C.live.yE + GAP);
      if (C.gd.ky === 'yE') C.live.yE = Math.max(C.live.yT + GAP, Math.min(C.live.yS - GAP, C.live.yE));
    }
    req();
  });
  const endGd = () => {
    if (!C.gd) return;
    const L = C.live; C.live = null; hxHide();
    const o = C.gd.o, b4 = [o.l1, o.l2, o.pe, o.pt, o.ps];
    const ok = L ? commit(o, L, L.m) : false;   // sekali saja: piksel -> waktu & harga (waktu snap ke candle)
    const af = [o.l1, o.l2, o.pe, o.pt, o.ps];
    const changed = ok && af.some((v, i) => Math.abs(v - b4[i]) > (i < 2 ? 1e-9 : Math.abs(b4[i]) * 1e-6 + 1e-12));
    C.gd = null; C.lastKey = ''; layout(); save(); if (changed) C.record(); req();
  };
  hz.addEventListener('pointerup', endGd); hz.addEventListener('pointercancel', endGd);

  /* ---------- POS-8: Tap posisi untuk memilih, tap kosong untuk batal pilih ---------- */
  let tap = null;
  wrap.addEventListener('pointerdown', e => {
    if (C.on || e.target.closest('#pos-hit,#pos-draw,#pos-tb')) { tap = null; return; }
    if (tap) { tap.bad = true; return; }
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), bad: false };
  }, true);
  wrap.addEventListener('pointerup', e => {
    if (!tap || e.pointerId !== tap.id) return;
    const t = tap; tap = null;
    if (t.bad || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8 || performance.now() - t.t > 500) return;
    const a = pos(e); if (a[0] > paneW() || a[1] > paneH()) return;
    const m = tmap();
    for (let i = C.positions.length - 1; i >= 0; i--) {
      const b = geo(C.positions[i], m);
      if (b && a[0] >= b.x1 && a[0] <= b.x2 && a[1] >= b.yT && a[1] <= b.yS) { if (C.positions[i] !== C.sel) select(C.positions[i]); return; }
    }
    deselect();
  }, true);
  wrap.addEventListener('pointercancel', () => { tap = null; }, true);

  /* ---------- POS-9: API untuk modul lain ---------- */
  window.pipsPosition = {
    count() { return C.positions.length; },
    addTrigger(el, o) {   // daftarkan tombol lain sebagai pemicu gambar posisi (dipakai js/14-bt-buysell.js). o.bt=1 -> posisi yang lahir diberi flag backtest; o.sd=1 -> yang lahir adalah Short
      if (!el || trig.some(t => t.el === el)) return;
      trig.push({ el, bt: o && o.bt ? 1 : 0, sd: o && o.sd ? 1 : 0 });
      new MutationObserver(() => { if (C.on && !trigOn()) setOn(false); }).observe(el, { attributes: true, attributeFilter: ['class'] });
    },
    clearDrawings() { C.positions = []; C.gd = null; C.live = null; deselect(); save(); req(); },   // hapus semua posisi TANPA reset riwayat (menu tong sampah "Hapus semua gambar"; pemanggil yang record() supaya bisa di-undo)
    clearAll() { C.positions = []; locks.clear(); C.gd = null; C.live = null; deselect(); save(); if (window.pipsHistory) window.pipsHistory.reset(); req(); },   // dipakai saat data chart diganti
    // nanti untuk backtest otomatis: harga entry / TP / SL semua posisi
    getAll() { return C.positions.map(o => ({ l1: o.l1, l2: o.l2, entry: o.pe, tp: o.pt, sl: o.ps, bt: !!o.bt, side: o.sd ? 'short' : 'long', pip: o.pip || 0, kz: o.kz ? 1 : 0 })); },
    // untuk halaman pengaturan posisi (js/12-position-modal.js): baca / terapkan posisi terpilih
    autoPip() { return pipSize(); },   // ukuran 1 pip otomatis (dari desimal data)
    getSelected() { return C.sel ? { pe: C.sel.pe, pt: C.sel.pt, ps: C.sel.ps, pip: C.sel.pip || 0, st: stRaw(C.sel), sd: C.sel.sd ? 1 : 0, kz: C.sel.kz ? 1 : 0 } : null; },   // pip 0 = otomatis
    applySelected(d) {   // harga entry/TP/SL + ukuran 1 pip kustom (0 = otomatis). Posisi waktu tidak berubah.
      if (!C.sel || !d || ![d.pe, d.pt, d.ps].every(isFinite)) return false;
      if (C.sel.sd ? !(d.pt < d.pe && d.pe < d.ps && d.pt > 0) : !(d.ps < d.pe && d.pe < d.pt)) return false;   // Long: SL < entry < TP. Short: TP < entry < SL
      const st = d.st ? cleanSt(d.st) : null;   // gaya (warna + border): dipakai posisi terpilih + jadi pengaturan terakhir untuk posisi baru
      C.sel.pe = d.pe; C.sel.pt = d.pt; C.sel.ps = d.ps;
      if (st) { setSt(C.sel, st); C.stDef = st; try { localStorage.setItem(ST_KEY, JSON.stringify(st)); } catch (e) {} }
      if (d.pip > 0 && isFinite(d.pip)) C.sel.pip = d.pip; else delete C.sel.pip;
      if (d.kz) C.sel.kz = 1; else delete C.sel.kz;   // Kustom (1) / Default (0): cara hitung candle masuk
      C.live = null; C.lastKey = ''; dirty = true; layout(); kick(); req(); save(); C.record();
      return true;
    }
  };
  /* Dibagikan ke file 11a/11b/11c */
  Object.assign(C, { layout, kick, select, deselect, remove, setOn });
})();
