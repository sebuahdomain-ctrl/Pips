/* Pips rectangle — v05 */
/* ═══════════════════════════════════════════════════════════════
   OBJEK: RECTANGLE
   Rectangle menempel ke HARGA & WAKTU (ikut geser/zoom chart), tapi
   sisinya BEBAS: tidak snap ke tengah candle.

   Cara kerja HIBRID (supaya ringan & mulus):
   - Saat jari menggambar / menggeser / menarik sudut: semuanya
     dihitung di PIKSEL ("live"), tanpa bertanya ke chart.
   - Saat jari diangkat: piksel diubah SEKALI jadi waktu & harga
     (commit) dan disimpan.
   - Saat diam / chart digeser / di-zoom: digambar dari waktu & harga.

   Daftar isi — cari kode "RECT-n" untuk lompat ke bagian:
   RECT-1   Konfigurasi & state
   RECT-2   Elemen DOM (zona gambar, zona sentuh, toolbar)
   RECT-3   Helper koordinat (waktu/harga <-> piksel, tanpa snap)
   RECT-4   Simpan / muat (rectangle & posisi toolbar)
   RECT-5   Render di kanvas chart
   RECT-6   Pilih / batal pilih / hapus
   RECT-7   Toolbar: posisi mandiri, geser, ingat posisi
   RECT-8   Mode gambar (hibrid: piksel dulu, commit saat jari diangkat)
   RECT-9   Geser & ubah ukuran rectangle (hibrid)
   RECT-10  Tap untuk memilih
   RECT-11  API untuk modul lain
   RECT-12  Undo / Redo (riwayat snapshot, maks 50 langkah)
   ═══════════════════════════════════════════════════════════════ */
(function () {

  /* ---------- RECT-1: Konfigurasi & state ---------- */
  const chart = window.pipsChart, candle = window.pipsSeries[0], lineS = window.pipsSeries[1];
  const ts = chart.timeScale(), wrap = document.getElementById('chartWrap');
  const btn = document.querySelector('#sub-bar .tool-btn[data-tool="rectangle"]');
  const KEY = 'pipsRects';             // data rectangle (waktu & harga)
  const TB_KEY = 'pipsRectTbPos3';     // posisi terakhir toolbar (kunci baru = posisi lama direset sekali)
  const HIT = 22, GRAB = 26, FILL = 'rgba(30,136,229,0.36)';
  const TB_MARGIN = 4, TB_GAP = 6;    // jarak toolbar dari tepi & jarak posisi awal di bawah menu objek (sub-bar)
  let lineMode = false, rects = [], sel = null, drawMode = false, drag = null, drawing = null, raf = null, lastKey = '';
  let tbPos = null, tbDrag = null, tbKey = '';
  // RECT-LOCK: kunci objek. Status kunci disimpan di Set berdasarkan id objek (bukan di dalam objek), jadi undo/redo tidak ikut membuka/mengunci.
  // id ikut tersalin ke snapshot riwayat (lid() dipanggil saat snapshot). Disimpan ke localStorage lewat blob() (field lk:1).
  let uid = 0; const locks = new Set();
  const lid = o => o.id || (o.id = ++uid), isLk = o => !!o && locks.has(o.id);
  let live = null;   // posisi piksel sementara selama jari menyentuh: { o, x1, y1, x2, y2, m }
  let buf = new Float32Array(4096), bk = new Uint8Array(1024), nVis = 0;
  // Jenis kotak: r = rectangle biasa, t = True, f = False, n = Netral (backtest)
  const KINDS = ['r', 't', 'f', 'n'], KI = { r: 0, t: 1, f: 2, n: 3 };
  const BT_KEY = 'pipsBtColors', BT_DEF = { t: '#3b82f6', f: '#ef4444', n: '#94a3b8' };
  let btColors = Object.assign({}, BT_DEF), drawKind = 'r';
  try { const c = JSON.parse(localStorage.getItem(BT_KEY) || 'null'); if (c) ['t', 'f', 'n'].forEach(k => { if (/^#[0-9a-f]{6}$/i.test(c[k])) btColors[k] = c[k]; }); } catch (e) {}
  const hexA = (h, a) => 'rgba(' + parseInt(h.slice(1, 3), 16) + ',' + parseInt(h.slice(3, 5), 16) + ',' + parseInt(h.slice(5, 7), 16) + ',' + a + ')';
  const fillOf = k => (k === 't' || k === 'f' || k === 'n') ? hexA(btColors[k], 0.36) : FILL;
  // ---- Gaya rectangle (backward-compatible: field kosong = pakai nilai bawaan) ----
  const LSTY = ['solid', 'dashed', 'dotted'], SD_KEY = 'pipsRectStyleDef', SDS_KEY = 'pipsRectStyleDefs';
  // "Default Baru" PER JENIS: r = rectangle mode Default, t/f/n = True/False/Netral (mode Backtest). Masing-masing terpisah.
  const mkDef = c => ({ fill: true, color: c, opacity: 0.36, lineStyle: 'solid', width: 1.5 });
  const styleDefs = { r: mkDef('#1e88e5'), t: mkDef(BT_DEF.t), f: mkDef(BT_DEF.f), n: mkDef(BT_DEF.n) };
  let vis = [], vst = [];   // vst = gaya siap pakai (di-cache) untuk tiap kotak di vis
  function applyStyle(o, s) {
    if (!s || typeof s !== 'object') return;
    if (typeof s.name === 'string') o.name = s.name.slice(0, 40);
    if (typeof s.fill === 'boolean') o.fill = s.fill;
    if (/^#[0-9a-f]{6}$/i.test(s.color)) o.color = s.color.toLowerCase();
    if (isFinite(s.opacity) && s.opacity !== null) o.opacity = Math.max(0, Math.min(1, +s.opacity));
    if (LSTY.indexOf(s.lineStyle) >= 0) o.lineStyle = s.lineStyle;
    if (typeof s.width === 'number' && isFinite(s.width)) o.width = Math.max(0.5, Math.min(8, Math.round(s.width * 2) / 2));   // ketebalan border (px)
  }
  const blob = o => { const s = {}; ['name', 'fill', 'color', 'opacity', 'lineStyle', 'width'].forEach(f => { if (o[f] !== undefined) s[f] = o[f]; }); if (isLk(o)) s.lk = 1; return s; };
  function styleOf(o) {
    const k = o.k || 'r';
    return {
      fill: o.fill !== undefined ? o.fill : true,
      color: o.color || (k === 'r' ? '#1e88e5' : btColors[k]),
      opacity: o.opacity !== undefined ? o.opacity : 0.36,
      lineStyle: o.lineStyle || 'solid',
      width: o.width !== undefined ? o.width : 1.5
    };
  }
  // Gaya siap pakai per kotak, disimpan di WeakMap. Dicek ulang lewat field mentahnya, jadi kalau warna/isi/garis
  // diubah (atau warna True/False/Netral diganti) otomatis dihitung ulang. Saat chart digeser gayanya tidak berubah,
  // jadi tidak perlu bikin objek + mengurai warna lagi untuk tiap kotak di tiap frame.
  const stCache = new WeakMap();
  function stOf(o) {
    const k = o.k || 'r', bc = btColors[k];
    let e = stCache.get(o);
    if (e && e.rf === o.fill && e.rc === o.color && e.ro === o.opacity && e.rl === o.lineStyle && e.rw === o.width && e.rb === bc) return e;
    const s = styleOf(o);
    e = { rf: o.fill, rc: o.color, ro: o.opacity, rl: o.lineStyle, rw: o.width, rb: bc,
          fill: s.fill, col: hexA(s.color, s.opacity), ls: s.lineStyle, width: s.width,
          hr: 0, lw: 1, dash: [], cap: 'butt', dk: '' };
    stCache.set(o, e);
    return e;
  }
  function stHr(e, hr) {   // bagian yang bergantung pada pixel ratio layar (ketebalan, pola putus-putus)
    const lw = Math.max(1, Math.round(e.width * hr));
    e.hr = hr; e.lw = lw;
    e.dash = e.ls === 'dashed' ? [Math.max(6 * hr, lw * 3), Math.max(4 * hr, lw * 2)] : e.ls === 'dotted' ? [0.1, Math.max(3.5 * hr, lw * 1.6)] : [];
    e.cap = e.ls === 'dotted' ? 'round' : 'butt';
    e.dk = e.ls + '|' + lw;
  }
  function stampDef(o) {   // rectangle baru mengambil pengaturan terakhir yang disimpan untuk JENISNYA
    const d = styleDefs[o.k || 'r'] || styleDefs.r;
    o.fill = d.fill; o.color = d.color; o.opacity = d.opacity; o.lineStyle = d.lineStyle; o.width = d.width;
  }
  const saveDefs = () => { try { localStorage.setItem(SDS_KEY, JSON.stringify(styleDefs)); } catch (e) {} };
  try { applyStyle(styleDefs.r, JSON.parse(localStorage.getItem(SD_KEY) || 'null')); } catch (e) {}   // data lama (satu default) -> jadi default rectangle mode Default
  try { const q = JSON.parse(localStorage.getItem(SDS_KEY) || 'null'); if (q) KINDS.forEach(k => applyStyle(styleDefs[k], q[k])); } catch (e) {}
  KINDS.forEach(k => { if (styleDefs[k].width > 3) styleDefs[k].width = 3; });   // batas ketebalan sekarang 3px: pengaturan bawaan lama yang lebih tebal dipangkas (kotak lama tidak berubah)

  /* ---------- RECT-2: Elemen DOM ---------- */
  const mk = (t, id, html) => { const e = document.createElement(t); e.id = id; if (html) e.innerHTML = html; wrap.appendChild(e); return e; };
  const dz = mk('div', 'rect-draw'), hz = mk('div', 'rect-hit');
  // ikon kategori = cincin berisi simbol (True centang, False silang, Netral strip); warna lewat CSS (--ck)
  const IK = { t: '<polyline class="gl" points="8 12.4 10.9 15.2 16 9.2"/>', f: '<path class="gl" d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6"/>', n: '<path class="gl" d="M8.6 12h6.8"/>' };
  const KM_LB = { t: 'True', f: 'False', n: 'Netral' }, KM_SUB = { t: 'Setup berhasil', f: 'Setup gagal', n: 'Belum dinilai' };
  const ikSvg = k => '<svg class="ik ik-' + k + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.25"/>' + IK[k] + '</svg>';
  const tb = mk('div', 'rect-tb',
    '<button class="tb-i g" aria-label="Geser panel"><svg viewBox="0 0 16 20"><circle cx="5" cy="4" r="1.3"/><circle cx="11" cy="4" r="1.3"/><circle cx="5" cy="10" r="1.3"/><circle cx="11" cy="10" r="1.3"/><circle cx="5" cy="16" r="1.3"/><circle cx="11" cy="16" r="1.3"/></svg></button>' +
    '<button class="tb-i k" aria-label="Ganti kategori" aria-haspopup="menu" aria-expanded="false">' + ikSvg('t') + ikSvg('f') + ikSvg('n') + '</button>' +
    '<button class="tb-i e" aria-label="Ubah"><svg viewBox="0 0 24 24"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg></button>' +
    '<button class="tb-i c" aria-label="Salin"><svg viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h8"/></svg></button>' +
    '<button class="tb-i l" aria-label="Kunci objek" aria-pressed="false"><svg class="lk-off" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg><svg class="lk-on" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></button>' +
    '<button class="tb-i d" aria-label="Hapus"><svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/></svg></button>');

  // menu list ganti kategori (muncul di bawah tombol .k; elemen terpisah karena toolbar overflow:hidden)
  const km = mk('div', 'rect-km', '<div class="km-h">Kategori</div>' + ['t', 'f', 'n'].map(k => '<button class="km-i" role="menuitem" data-k="' + k + '">' + ikSvg(k) + '<span class="km-tx"><b>' + KM_LB[k] + '</b><small>' + KM_SUB[k] + '</small></span><i class="dot"></i></button>').join(''));
  km.setAttribute('role', 'menu');
  let kmOpen = false, kmFor = null;

  /* ---------- RECT-3: Helper koordinat (waktu/harga <-> piksel, tanpa snap) ---------- */
  const psw = () => { try { return chart.priceScale('right').width() || 60; } catch (e) { return 60; } };
  const tsH = () => { try { return (ts.height && ts.height()) || 26; } catch (e) { return 26; } };
  const paneW = () => Math.max(0, wrap.clientWidth - psw());
  const paneH = () => Math.max(0, wrap.clientHeight - tsH());
  const X = l => ts.logicalToCoordinate(l), Y = p => candle.priceToCoordinate(p);
  // Peta waktu <-> piksel dibuat SENDIRI dari dua candle acuan (bilangan bulat) di tepi kiri & kanan layar.
  // Library cuma ditanya untuk candle bulat; nilai pecahan dihitung di sini, jadi tidak snap ke candle.
  function tmap() {
    const w = paneW(); if (w < 20) return null;
    let la = ts.coordinateToLogical(0), lb = ts.coordinateToLogical(w);
    if (la === null || lb === null) return null;
    la = Math.round(la); lb = Math.round(lb);
    if (!(lb - la >= 2)) return null;
    const xa = X(la), xb = X(lb);
    if (xa === null || xb === null || !isFinite(xa) || !isFinite(xb) || xb === xa) return null;
    return { la, xa, s: (xb - xa) / (lb - la) };
  }
  const toX = (l, m) => m.xa + (l - m.la) * m.s;                 // waktu -> piksel
  const toL = (x, m) => { m = m || tmap(); return m ? m.la + (x - m.xa) / m.s : null; };   // piksel -> waktu
  const toP = y => candle.coordinateToPrice(y);
  const pos = e => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cl = a => [Math.max(0, Math.min(paneW(), a[0])), Math.max(0, Math.min(paneH(), a[1]))];
  function box(o, m) {
    if (live && live.o === o) return [Math.min(live.x1, live.x2), Math.min(live.y1, live.y2), Math.max(live.x1, live.x2), Math.max(live.y1, live.y2)];
    m = m || tmap(); if (!m) return null;
    const a = toX(o.l1, m), b = toX(o.l2, m), c = Y(o.p1), d = Y(o.p2);
    if (c === null || d === null || !isFinite(a + b + c + d)) return null;
    return [Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d)];
  }
  function pts(b) {   // 8 pegangan: [x, y, kolom(0/.5/1), baris(0/.5/1)]
    const mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2;
    return [[b[0], b[1], 0, 0], [mx, b[1], .5, 0], [b[2], b[1], 1, 0], [b[0], my, 0, .5], [b[2], my, 1, .5], [b[0], b[3], 0, 1], [mx, b[3], .5, 1], [b[2], b[3], 1, 1]];
  }

  // Piksel sementara -> waktu & harga (dipanggil sekali saat jari diangkat)
  function commit(o, L, m) {
    const l1 = toL(L.x1, m), l2 = toL(L.x2, m), p1 = toP(L.y1), p2 = toP(L.y2);
    if ([l1, l2, p1, p2].some(v => v === null || !isFinite(v))) return false;
    o.l1 = l1; o.l2 = l2; o.p1 = p1; o.p2 = p2; return true;
  }

  /* ---------- RECT-4: Simpan / muat ---------- */
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(rects.map(o => [o.l1, o.p1, o.l2, o.p2, o.k || 'r', blob(o)]))); } catch (e) {} };
  const saveTb = () => { try { if (tbPos) localStorage.setItem(TB_KEY, JSON.stringify(tbPos)); } catch (e) {} };
  try { (JSON.parse(localStorage.getItem(KEY) || '[]') || []).forEach(a => { if (a.length >= 4 && a.slice(0, 4).every(isFinite) && Math.abs(a[0]) < 1e5 && Math.abs(a[2]) < 1e5) { const o = { l1: a[0], p1: a[1], l2: a[2], p2: a[3], k: KI[a[4]] !== undefined ? a[4] : 'r' }; applyStyle(o, a[5]); if (a[5] && a[5].lk === 1) locks.add(lid(o)); rects.push(o); } }); } catch (e) {}
  try { const t = JSON.parse(localStorage.getItem(TB_KEY) || 'null'); if (t && isFinite(t.x) && isFinite(t.y)) tbPos = { x: t.x, y: t.y }; } catch (e) {}

  /* ---------- RECT-5: Render di kanvas chart (semua rectangle satu path, satu fill) ---------- */
  function compute() {
    const W = paneW(), H = paneH();
    let m = null, gotM = false;
    if (buf.length < rects.length * 4) buf = new Float32Array(rects.length * 4 + 1024);
    nVis = 0;
    for (let i = 0; i < rects.length; i++) {
      const o = rects[i]; if (o === sel) continue;
      if (!gotM) { m = tmap(); gotM = true; }
      const b = box(o, m);
      if (!b || b[2] < 0 || b[0] > W || b[3] < 0 || b[1] > H) continue;
      buf.set(b, nVis * 4); vis[nVis] = o; vst[nVis] = stOf(o); nVis++;
    }
    vis.length = nVis; vst.length = nVis;
  }
  // Menggambar satu kotak. 'ps' = status kanvas terakhir, supaya warna/ketebalan/pola yang sama tidak dipasang ulang
  // untuk setiap kotak. Isi + border SOLID berwarna sama = satu blok warna, jadi cukup satu fillRect
  // (hasil pikselnya sama persis dengan isi-dalam + strokeRect).
  function paintRect(c, x, y, w, h, e, hr, ps) {
    if (e.hr !== hr) stHr(e, hr);
    const lw = e.lw;
    if (e.fill) {
      if (ps.f !== e.col) { c.fillStyle = e.col; ps.f = e.col; }
      if (e.ls === 'solid' || w <= 2 * lw || h <= 2 * lw) { c.fillRect(x, y, w, h); return; }   // solid / kotak sangat kecil: satu blok
      c.fillRect(x + lw, y + lw, w - 2 * lw, h - 2 * lw);   // putus-putus / titik-titik: isi hanya di bagian dalam, border digambar terpisah
    }
    if (ps.s !== e.col) { c.strokeStyle = e.col; ps.s = e.col; }
    if (ps.lw !== lw) { c.lineWidth = lw; ps.lw = lw; }
    if (ps.dk !== e.dk) { c.lineCap = e.cap; c.setLineDash(e.dash); ps.dk = e.dk; }
    c.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
  }
  function drawAll(sc) {
    const c = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio;
    const ps = { f: null, s: null, lw: -1, dk: null };
    c.save();
    for (let i = 0; i < nVis; i++) {
      const j = i * 4;
      paintRect(c, Math.round(buf[j] * hr), Math.round(buf[j + 1] * vr), Math.round((buf[j + 2] - buf[j]) * hr), Math.round((buf[j + 3] - buf[j + 1]) * vr), vst[i], hr, ps);
    }
    const b = sel && box(sel);
    if (b) {
      paintRect(c, Math.round(b[0] * hr), Math.round(b[1] * vr), Math.round((b[2] - b[0]) * hr), Math.round((b[3] - b[1]) * vr), stOf(sel), hr, ps);
      if (isLk(sel)) { c.restore(); return; }   // terkunci: pegangan resize disembunyikan
      c.setLineDash([]); c.lineCap = 'butt';   // pegangan bulat digambar dengan garis biasa
      c.fillStyle = '#fff'; c.strokeStyle = '#0d2c4a'; c.lineWidth = 1.5 * hr;
      const hrad = 4.5 + (Math.max(1, Math.min(3, styleOf(sel).width)) - 1);   // pegangan ikut ketebalan border: 1px = 4.5, 2px = 5.5, 3px = 6.5
      for (const q of pts(b)) { c.beginPath(); c.arc(q[0] * hr, q[1] * vr, hrad * hr, 0, 6.2832); c.fill(); c.stroke(); }
    }
    c.restore();
  }
  function makePrim(isLine) {
    const p = {
      attached(a) { p.req = a.requestUpdate; }, detached() {},
      updateAllViews() { if (isLine === lineMode) compute(); kick(); },
      paneViews: () => isLine === lineMode ? [view] : []
    };
    const view = { zOrder: () => 'normal', renderer: () => ({ draw(t) { t.useBitmapCoordinateSpace(sc => drawAll(sc)); } }) };
    return p;
  }
  const p1 = makePrim(false), p2 = makePrim(true);
  candle.attachPrimitive(p1); lineS.attachPrimitive(p2);
  const req = () => { if (p1.req) p1.req(); if (p2.req) p2.req(); };
  document.getElementById('chartTypeSel').addEventListener('change', e => { lineMode = e.target.value === 'line'; req(); });

  /* ---------- RECT-6: Pilih / batal pilih / hapus ---------- */
  function layout() {
    if (!sel || drawing) { hz.style.display = tb.style.display = 'none'; tbKey = ''; return; }
    syncLk();
    if (isLk(sel)) { hz.style.display = 'none'; lastKey = ''; }   // terkunci: tidak ada zona geser/resize, sentuhan tembus ke chart (tap tetap memilih / batal pilih)
    else if (!drag) {   // zona sentuh mengikuti rectangle, dipotong sebatas area chart (tidak menutupi skala harga/waktu)
      const b = box(sel), W = paneW(), H = paneH(), k = b ? b.join(',') + '|' + W + '|' + H : '';
      if (!b) { hz.style.display = 'none'; lastKey = ''; }
      else if (k !== lastKey) {
        lastKey = k;
        const x0 = Math.max(0, b[0] - HIT), y0 = Math.max(0, b[1] - HIT), x1 = Math.min(W, b[2] + HIT), y1 = Math.min(H, b[3] + HIT);
        if (x1 > x0 && y1 > y0) hz.style.cssText = 'display:block;left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px';
        else hz.style.display = 'none';
      }
    }
    const kk = sel.k || 'r';   // jenis kotak terpilih -> tombol kategori & menu ikut
    if (tb.dataset.k !== kk) { tb.dataset.k = kk; tbKey = ''; syncKm(); }
    if (kmOpen && kmFor !== sel) closeKm();
    layoutTb();    // toolbar TIDAK bergantung pada rectangle
  }
  // Posisi zona sentuh & toolbar TIDAK lagi dihitung tiap frame terus-menerus. Sekarang hanya saat ada kabar perubahan:
  // chart digambar ulang (geser/zoom/skala/ukuran), kelas <body> berubah, atau layar diputar/diubah ukurannya.
  // 'beat' = jaring pengaman ringan (4x per detik) kalau ada perubahan yang terlewat; murah karena layout() punya pengecekan kunci.
  let dirty = false, hb = null;
  function loop() { raf = null; if (!sel) return; if (dirty) { dirty = false; layout(); } }
  function kick() { if (!sel) return; dirty = true; if (raf === null) raf = requestAnimationFrame(loop); }
  function beat() { hb = null; if (!sel) return; layout(); hb = setTimeout(beat, 250); }
  function select(o) { sel = o; lastKey = ''; tbKey = ''; kick(); if (hb === null) hb = setTimeout(beat, 250); req(); }
  function deselect() { const had = !!sel; sel = null; drag = null; live = null; hz.style.display = tb.style.display = 'none'; tbKey = ''; closeKm(); if (hb !== null) { clearTimeout(hb); hb = null; } if (had) req(); }
  window.addEventListener('resize', kick); window.addEventListener('orientationchange', kick);
  new MutationObserver(kick).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  function remove() { if (!sel || isLk(sel)) return; const i = rects.indexOf(sel); if (i >= 0) rects.splice(i, 1); deselect(); save(); record(); }
  function copySel() {   // gandakan rectangle terpilih, geser sedikit, salinan langsung terpilih
    if (!sel || drawing || drag) return;
    const m = tmap(); if (!m) return;
    const o = sel, b = box(o, m); if (!b) return;
    const W = paneW(), H = paneH(), OFF = 24;
    const dx = b[2] + OFF <= W ? OFF : -OFF, dy = b[3] + OFF <= H ? OFF : -OFF;
    const L = { x1: toX(o.l1, m) + dx, y1: Y(o.p1) + dy, x2: toX(o.l2, m) + dx, y2: Y(o.p2) + dy };
    const n = { l1: 0, p1: 0, l2: 0, p2: 0, k: o.k || 'r' };
    if (!commit(n, L, m)) return;
    ['fill', 'color', 'opacity', 'lineStyle', 'width'].forEach(f => { if (o[f] !== undefined) n[f] = o[f]; });
    rects.push(n); select(n); save(); record();
  }
  document.addEventListener('keydown', e => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); remove(); }
  });

  /* ---------- RECT-7: Toolbar (posisi mandiri, geser, ingat posisi) ---------- */
  function layoutTb() {
    const W = paneW(), H = paneH();
    // Menu objek (#sub-bar) menimpa bagian atas area chart, jadi toolbar harus turun sejauh tingginya.
    const sub = document.getElementById('sub-bar'), subH = (sub && !document.body.classList.contains('fs-land')) ? sub.offsetHeight : 0;
    const open = document.body.classList.contains('subbar-open');
    const k = W + '|' + H + '|' + subH + '|' + open + '|' + (tbPos ? tbPos.x + ',' + tbPos.y : 'def');
    if (k === tbKey && tb.style.display === 'flex') return;
    tbKey = k; tb.style.display = 'flex';
    const tw = tb.offsetWidth || 140, th = tb.offsetHeight || 36;
    const p = tbPos || { x: (W - tw) / 2, y: subH + TB_GAP };   // posisi awal: tengah, tepat di bawah menu objek
    const minY = open ? subH + TB_MARGIN : TB_MARGIN;           // saat menu objek terbuka, toolbar tidak boleh tertutup
    const x = Math.max(TB_MARGIN, Math.min(W - tw - TB_MARGIN, p.x));
    const y = Math.max(minY, Math.min(H - th - TB_MARGIN, p.y));
    if (tbDrag) tbPos = { x, y };
    tb.style.left = x + 'px'; tb.style.top = y + 'px';
    placeKm();
  }
  tb.addEventListener('pointerdown', e => {      // geser dari ikon titik-titik atau area kosong toolbar
    if (!e.isPrimary || tbDrag || e.target.closest('.tb-i:not(.g)')) return;
    e.preventDefault();
    const r = tb.getBoundingClientRect();
    tbDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    tb.setPointerCapture(e.pointerId); tb.classList.add('dragging');
  });
  tb.addEventListener('pointermove', e => {
    if (!tbDrag) return;
    const w = wrap.getBoundingClientRect();
    tbPos = { x: e.clientX - w.left - tbDrag.dx, y: e.clientY - w.top - tbDrag.dy };
    tbKey = ''; layoutTb();
  });
  const endTbDrag = () => { if (!tbDrag) return; tbDrag = null; tb.classList.remove('dragging'); saveTb(); };
  tb.addEventListener('pointerup', endTbDrag); tb.addEventListener('pointercancel', endTbDrag);
  const lkBtn = tb.querySelector('.l');
  function syncLk() { const v = isLk(sel); tb.classList.toggle('locked', v); lkBtn.setAttribute('aria-pressed', v ? 'true' : 'false'); lkBtn.setAttribute('aria-label', v ? 'Buka kunci objek' : 'Kunci objek'); }
  lkBtn.addEventListener('click', e => {   // kunci / buka kunci rectangle terpilih (tidak dicatat di undo/redo)
    e.stopPropagation(); if (!sel || drawing || drag) return;
    const id = lid(sel); if (locks.has(id)) locks.delete(id); else locks.add(id);
    syncLk(); lastKey = ''; layout(); save(); req();
  });
  tb.querySelector('.d').addEventListener('click', e => { e.stopPropagation(); remove(); });     // tombol Hapus
  tb.querySelector('.c').addEventListener('click', e => { e.stopPropagation(); copySel(); });
  // Pensil: buka halaman pengaturan untuk semua rectangle (default, True, False, Netral).
  tb.querySelector('.e').addEventListener('click', e => {
    e.stopPropagation();
    if (!sel) return;
    if (window.pipsRectPage) window.pipsRectPage.open();   // semua jenis rectangle: buka halaman pengaturan (tampilan saja)
  });     // tombol Salin

  /* ---------- RECT-7b: Ganti kategori kotak backtest (True / False / Netral) lewat menu di bawah tombol ---------- */
  const kBtn = tb.querySelector('.k');
  function syncKm() { const kk = sel ? (sel.k || 'r') : ''; km.querySelectorAll('.km-i').forEach(b => { const on = b.dataset.k === kk; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
  function placeKm() {
    if (!kmOpen) return;
    // lebar & posisi kiri menu = persis toolbar (diukur langsung, jadi ikut berubah kalau toolbar berubah)
    const w = wrap.getBoundingClientRect(), tr = tb.getBoundingClientRect();
    km.style.width = tr.width + 'px';
    const mh = km.offsetHeight || 166;
    let y = tr.bottom - w.top + 4;
    if (y + mh > wrap.clientHeight - TB_MARGIN) y = Math.max(TB_MARGIN, tr.top - w.top - mh - 4);   // tidak muat di bawah -> buka ke atas
    km.style.left = (tr.left - w.left) + 'px'; km.style.top = y + 'px';
  }
  function openKm() { if (!sel || !tb.dataset.k || tb.dataset.k === 'r') return; kmOpen = true; kmFor = sel; syncKm(); km.classList.add('open'); kBtn.setAttribute('aria-expanded', 'true'); placeKm(); }
  function closeKm() { if (!kmOpen) return; kmOpen = false; kmFor = null; km.classList.remove('open'); kBtn.setAttribute('aria-expanded', 'false'); }
  // "ganti tas": jenis berganti -> warna, isi, opacity, garis ikut pengaturan jenis baru; posisi & ukuran & nama manual tetap
  function setKind(k) {
    if (!sel || !IK[k] || (sel.k || 'r') === 'r') return;
    if (sel.k !== k) { sel.k = k; stampDef(sel); tbKey = ''; lastKey = ''; save(); record(); req(); }   // TAHAP 4: touch() -> record()
    closeKm();
  }
  kBtn.addEventListener('click', e => { e.stopPropagation(); kmOpen ? closeKm() : openKm(); });
  km.addEventListener('click', e => { const it = e.target.closest('.km-i'); if (!it) return; e.stopPropagation(); setKind(it.dataset.k); });
  document.addEventListener('pointerdown', e => { if (kmOpen && !e.target.closest('#rect-km, #rect-tb .k')) closeKm(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && kmOpen) closeKm(); });

  /* ---------- RECT-8: Mode gambar (tombol hijau, lalu tahan-geser) — piksel dulu, commit saat jari diangkat ---------- */
  function setDraw(on) {
    drawMode = on; dz.style.display = on ? 'block' : 'none';
    if (on) { deselect(); dz.style.right = psw() + 'px'; dz.style.bottom = tsH() + 'px'; }
  }
  document.querySelectorAll('#sub-bar .tool-btn').forEach(b => b.addEventListener('click', () => {
    const on = btn.classList.contains('selected');   // tombol Rectangle (mode Analisis) aktif -> kotak lahir Netral (logika backtest); kategori diganti lewat toolbar kotak
    drawKind = on ? 'n' : 'r';
    setDraw(on);
  }));
  dz.addEventListener('pointerdown', e => {
    if (drawing || !e.isPrimary) return;
    e.preventDefault(); dz.style.right = psw() + 'px'; dz.style.bottom = tsH() + 'px';
    const m = tmap(); if (!m) return;
    const a = cl(pos(e));
    dz.setPointerCapture(e.pointerId);
    drawing = { l1: 0, p1: 0, l2: 0, p2: 0, k: drawKind };
    live = { o: drawing, x1: a[0], y1: a[1], x2: a[0], y2: a[1], x0: a[0], y0: a[1], m };
    stampDef(drawing); rects.push(drawing); sel = drawing; req();   // gaya terakhir langsung dipasang saat mulai menggambar (bukan baru setelah jari diangkat)
  });
  dz.addEventListener('pointermove', e => {
    if (!drawing || !live) return;
    const a = cl(pos(e)); live.x2 = a[0]; live.y2 = a[1]; req();
  });
  const endDraw = e => {
    if (!drawing || !live) return;
    const a = cl(pos(e)), o = drawing, L = live; drawing = null; live = null;
    L.x2 = a[0]; L.y2 = a[1];
    if (Math.abs(L.x2 - L.x0) < 6 || Math.abs(L.y2 - L.y0) < 6 || !commit(o, L, L.m)) { rects.pop(); sel = null; req(); return; }
    stampDef(o);
    document.querySelectorAll('#sub-bar .tool-btn.selected').forEach(x => x.classList.remove('selected'));
    drawKind = 'r'; setDraw(false); select(o); save(); record();
  };
  dz.addEventListener('pointerup', endDraw); dz.addEventListener('pointercancel', endDraw);

  /* ---------- RECT-9: Geser & ubah ukuran rectangle (pegangan bulat) — piksel dulu, commit saat jari diangkat ---------- */
  // Batas geser (selisih piksel) untuk SATU sumbu. L = lebar/tinggi area chart.
  // - Kotak masih utuh di dalam area chart: tetap tidak boleh keluar (seperti dulu).
  // - Kotak sudah melewati tepi (mis. panjangnya melebihi layar): bebas digeser, minimal MINV px tetap kelihatan.
  // Rentang selalu memuat 0, jadi kotak tidak pernah melompat saat mulai digeser.
  const MINV = 40;
  function moveRange(a, b, L) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo >= 0 && hi <= L) return [-lo, L - hi];
    const keep = Math.min(MINV, hi - lo);
    return [Math.min(0, keep - hi), Math.max(0, L - keep - lo)];
  }
  hz.addEventListener('pointerdown', e => {
    if (!sel || isLk(sel) || !e.isPrimary || drag) return;
    e.preventDefault();
    const m = tmap(); if (!m) return;
    const a = pos(e), b = box(sel, m); if (!b) return;
    // Aturan: sentuh DEKAT titik bulat = ubah ukuran; sentuh di bagian dalam kotak = geser.
    // Di dalam kotak, jari-jari pegangan mengecil mengikuti ukuran kotak (kotak kecil tetap punya area geser).
    const inside = a[0] >= b[0] && a[0] <= b[2] && a[1] >= b[1] && a[1] <= b[3];
    // Ukuran kotak yang dipakai untuk jari-jari pegangan = bagian yang TERLIHAT di layar (kotak yang melewati tepi tidak dianggap besar).
    const vw = Math.min(b[2], paneW()) - Math.max(b[0], 0), vh = Math.min(b[3], paneH()) - Math.max(b[1], 0);
    const gr = inside ? Math.max(10, Math.min(GRAB, Math.min(vw, vh) * 0.3)) : GRAB;
    let best = null, bd = gr;
    for (const q of pts(b)) {
      if (q[0] < 0 || q[0] > paneW() || q[1] < 0 || q[1] > paneH()) continue;   // pegangan di luar layar tidak bisa diraih
      const d = Math.hypot(q[0] - a[0], q[1] - a[1]); if (d < bd) { bd = d; best = q; }
    }
    if (!best && !inside) { deselect(); return; }
    hz.setPointerCapture(e.pointerId);
    const o = sel, px = { x1: toX(o.l1, m), y1: Y(o.p1), x2: toX(o.l2, m), y2: Y(o.p2) };
    live = { o, x1: px.x1, y1: px.y1, x2: px.x2, y2: px.y2, m };
    drag = { o, s: px, sx: a[0], sy: a[1], rx: moveRange(px.x1, px.x2, paneW()), ry: moveRange(px.y1, px.y2, paneH()) };
    if (best) {
      drag.ox = best[0] - a[0]; drag.oy = best[1] - a[1];   // selisih jari ke pegangan: sisi ikut jari tanpa loncat
      const lf = px.x1 <= px.x2, tp = px.y1 <= px.y2;
      drag.kx = best[2] === 0 ? (lf ? 'x1' : 'x2') : best[2] === 1 ? (lf ? 'x2' : 'x1') : null;
      drag.ky = best[3] === 0 ? (tp ? 'y1' : 'y2') : best[3] === 1 ? (tp ? 'y2' : 'y1') : null;
    }
  });
  hz.addEventListener('pointermove', e => {
    if (!drag || !live) return;
    const s = drag.s;
    if (drag.kx === undefined) {   // geser seluruh rectangle (batas: moveRange)
      const a = pos(e);
      const dx = Math.max(drag.rx[0], Math.min(drag.rx[1], a[0] - drag.sx));
      const dy = Math.max(drag.ry[0], Math.min(drag.ry[1], a[1] - drag.sy));
      live.x1 = s.x1 + dx; live.x2 = s.x2 + dx; live.y1 = s.y1 + dy; live.y2 = s.y2 + dy;
    } else {                       // tarik pegangan
      const p = pos(e), a = cl([p[0] + drag.ox, p[1] + drag.oy]);
      if (drag.kx) live[drag.kx] = a[0];
      if (drag.ky) live[drag.ky] = a[1];
    }
    req();
  });
  const endDrag = () => {
    if (!drag) return;
    const L = live; live = null;
    if (L) commit(drag.o, L, L.m);   // sekali saja: piksel -> waktu & harga
    drag = null; lastKey = ''; layout(); save(); record(); req();   // TAHAP 3: ganti touch() jadi record()
  };
  hz.addEventListener('pointerup', endDrag); hz.addEventListener('pointercancel', endDrag);

  /* ---------- RECT-10: Tap rectangle untuk memilih, tap kosong untuk batal pilih ---------- */
  let tap = null;
  wrap.addEventListener('pointerdown', e => {
    if (drawMode || e.target.closest('#rect-hit,#rect-draw,#rect-tb,#rect-km')) { tap = null; return; }
    if (tap) { tap.bad = true; return; }
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), bad: false };
  }, true);
  wrap.addEventListener('pointerup', e => {
    if (!tap || e.pointerId !== tap.id) return;
    const t = tap; tap = null;
    if (t.bad || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8 || performance.now() - t.t > 500) return;
    const a = pos(e); if (a[0] > paneW() || a[1] > paneH()) return;
    const m = tmap();
    for (let i = rects.length - 1; i >= 0; i--) {
      const b = box(rects[i], m);
      if (b && a[0] >= b[0] && a[0] <= b[2] && a[1] >= b[1] && a[1] <= b[3]) { select(rects[i]); return; }
    }
    deselect();
  }, true);
  wrap.addEventListener('pointercancel', () => { tap = null; }, true);

  /* ---------- RECT-12: Undo / Redo (dipisah ke js/10-history.js) ---------- */
  function record() { if (window.pipsHistory) window.pipsHistory.record(); }
  function touch() { if (window.pipsHistory) window.pipsHistory.touch(); }
  function resetHist() { if (window.pipsHistory) window.pipsHistory.reset(); }
  
  if (window.pipsHistory) {
    window.pipsHistory.init({
      getSnapshot: () => rects.map(o => { lid(o); return Object.assign({}, o); }),
      restore: (s) => {
        deselect(); drawing = null; drag = null; live = null;
        rects = s.map(o => Object.assign({}, o));
        lastKey = ''; save(); req();
      },
      canOperate: () => !(drawing || drag)
    });
  }

  /* ---------- RECT-11: API untuk modul lain (dipanggil bar replay) ---------- */
  // nama bawaan (dihitung ulang, tidak disimpan): Rectangle biasa = "Rectangle N";
  // backtest = "<Jenis> <nomor per jenis>_<nomor urut semua kotak backtest>", mis. True 1_1, False 1_2, Netral 1_3
  const BT_LB = { t: 'True', f: 'False', n: 'Netral' };
  function defName(o) {
    const kk = o.k || 'r';
    if (kk === 'r') return 'Rectangle ' + (rects.indexOf(o) + 1);
    let a = 0, b = 0;
    for (const x of rects) { const xk = x.k || 'r'; if (xk === 'r') continue; b++; if (xk === kk) a++; if (x === o) break; }
    return BT_LB[kk] + ' ' + a + '_' + b;
  }
  window.pipsTools = {
    prepareReplayPick() { document.querySelectorAll('#sub-bar .tool-btn.selected').forEach(x => x.classList.remove('selected')); drawKind = 'r'; setDraw(false); deselect(); },
    // urutan jenis semua kotak backtest (t/f/n) menurut urutan digambar; dipakai halaman probabilitas
    getSeq() { return rects.filter(o => o.k === 't' || o.k === 'f' || o.k === 'n').map(o => o.k); },
    getSelected() {
      if (!sel) return null;
      const s = styleOf(sel);
      const nm = sel.name || defName(sel);
      return { name: nm, l1: sel.l1, p1: sel.p1, l2: sel.l2, p2: sel.p2, k: sel.k || 'r', fill: s.fill, color: s.color, opacity: s.opacity, lineStyle: s.lineStyle, width: s.width };
    },
    applySelected(d) {
      if (!sel || !d || ![d.l1, d.p1, d.l2, d.p2].every(isFinite)) return false;
      sel.l1 = d.l1; sel.p1 = d.p1; sel.l2 = d.l2; sel.p2 = d.p2;
      applyStyle(sel, { name: (String(d.name || '').trim() === defName(sel) ? '' : String(d.name || '').trim()), fill: d.fill, color: d.color, opacity: d.opacity, lineStyle: d.lineStyle, width: d.width });
      const st = styleOf(sel);   // simpan sebagai pengaturan terakhir untuk JENIS kotak ini saja (kotak lain yang sudah ada tidak berubah)
      styleDefs[sel.k || 'r'] = { fill: st.fill, color: st.color, opacity: st.opacity, lineStyle: st.lineStyle, width: st.width };
      saveDefs();
      lastKey = ''; save(); record(); req();   // TAHAP 4: touch() -> record()
      return true;
    },
    count() { return rects.length; },
    // hapus semua kotak (dipakai saat data chart diganti)
    // hapus semua kotak TANPA reset riwayat (dipakai menu tong sampah "Hapus semua gambar"; pemanggil yang memanggil pipsHistory.record() supaya bisa di-undo)
    clearDrawings() { rects = []; drawing = null; drag = null; live = null; deselect(); lastKey = ''; save(); req(); },
    clearAll() { rects = []; locks.clear(); drawing = null; drag = null; live = null; deselect(); lastKey = ''; save(); resetHist(); req(); },
    undo() { return window.pipsHistory ? window.pipsHistory.undo() : false; },
    redo() { return window.pipsHistory ? window.pipsHistory.redo() : false; },
    histInfo() { return window.pipsHistory ? window.pipsHistory.info() : { steps: 0, at: 0, canUndo: false, canRedo: false }; },
    getStats() { const s = { t: 0, f: 0, n: 0 }; rects.forEach(o => { if (s[o.k] !== undefined) s[o.k]++; }); return s; },
    getColors() { return Object.assign({}, btColors); },
    defaultColors() { return Object.assign({}, BT_DEF); },
    setColors(c) {
      ['t', 'f', 'n'].forEach(k => { if (c && /^#[0-9a-f]{6}$/i.test(c[k])) btColors[k] = c[k]; });
      try { localStorage.setItem(BT_KEY, JSON.stringify(btColors)); } catch (e) {}
      req();
    }
  };
  req();
})();
