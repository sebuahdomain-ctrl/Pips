/* ================================================================
   GARIS HORIZONTAL MANUAL (v66) — tombol `data-tool="hline"` di sub-bar
   - Alur (v77, sama dengan Buy/Sell): nyalakan tombol -> crosshair muncul di tengah chart -> geser jari menggerakkan crosshair (relatif) -> ketuk sekali -> garis jadi di harga titik CROSSHAIR, langsung terpilih (tombol mati lagi).
   - Garis = price line bawaan chart (lightweight-charts) di kedua seri, jadi garis + label harga di skala kanan ikut chart tanpa kode gambar sendiri.
   - Terpilih: garis lebih tebal + SATU handle di titik 80% dari kiri chart. Menekan handle = crosshair VERTIKAL (garis putus-putus + label waktu) muncul,
     hanya selama jari menyentuh handle. Garis digeser (naik-turun = harga) dengan menyentuh DI MANA SAJA pada garis (zona +-10 px), tanpa harus kena handle.
   - Ketuk garis yang tidak terpilih (toleransi sama) = pilih. Ketuk tempat lain di chart = batal pilih. Tombol Delete/Backspace (keyboard) = hapus garis terpilih.
   - Undo/redo lewat pipsHistory.addSource('hline'). Tersimpan di localStorage 'pipsHLines' (harga saja). API: window.pipsHLine.
   - Tidak memakai pipsPositionCore (itu khusus file 11*). Gaya: css/17-hline.css.
   Cari kode "HL-n": HL-1 state & simpan, HL-2 price line, HL-3 elemen & posisi, HL-4 buat garis, HL-5 geser + handle + crosshair, HL-6 pilih/batal pilih, HL-7 riwayat & API.
================================================================ */
(function () {
  'use strict';
  const chart = window.pipsChart, ser = window.pipsSeries;
  if (!chart || !ser) return;
  const candle = ser[0], lineS = ser[1], ts = chart.timeScale();
  const wrap = document.getElementById('chartWrap');
  const btn = document.querySelector('#sub-bar .tool-btn[data-tool="hline"]');
  if (!wrap || !btn) return;

  /* ---------- HL-1: state & simpan ---------- */
  const KEY = 'pipsHLines';
  const TOL = 10;            // toleransi sentuh: +-10 px dari garis (zona total 20 px)
  const HX = 0.8;            // posisi awal handle: 80% lebar chart dari kiri (setelah itu bisa digeser kiri-kanan)
  const TAP_MOVE = 8, TAP_MS = 500;   // ketukan = jari bergeser <= 8 px dan <= 0,5 dtk
  const COL = '#10b981', COL_SEL = '#34d399';
  let lines = [];            // [{ id, p, k (terkunci), st (gaya), pl: [priceLine candle, priceLine line] }]
  let sel = null;            // id garis terpilih
  let nid = 0;
  let on = false;            // tombol gambar menyala
  let lineMode = false;      // chart tipe line (seri aktif = lineS)
  let cross = false;         // crosshair vertikal tampil (jari di handle)
  let hxf = HX;              // posisi X handle + crosshair (pecahan lebar chart, 0..1); bisa digeser kiri-kanan lewat handle, kembali ke HX saat garis tidak terpilih
  let drag = null;
  const num = (v) => typeof v === 'number' && isFinite(v);
  /* gaya per garis (v72, halaman pengaturan js/24-hline-modal.js): c warna, o opacity 0..1, w tebal 1-4 px, s gaya (0 solid, 1 putus-putus, 2 titik), lb label harga di skala kanan (1/0) */
  const DEF_ST = { c: COL, o: 1, w: 1, s: 0, lb: 1 }, ST_KEY = 'pipsHLineStyleDef';
  function normSt(o) {
    o = o && typeof o === 'object' ? o : {};
    return {
      c: typeof o.c === 'string' && /^#[0-9a-f]{6}$/i.test(o.c) ? o.c.toLowerCase() : DEF_ST.c,
      o: num(o.o) ? Math.max(0, Math.min(1, o.o)) : 1,
      w: num(o.w) ? Math.max(1, Math.min(4, Math.round(o.w))) : 1,
      s: o.s === 1 || o.s === 2 ? o.s : 0,
      lb: o.lb === 0 || o.lb === false ? 0 : 1
    };
  }
  function styleDef() { try { return normSt(JSON.parse(localStorage.getItem(ST_KEY) || 'null')); } catch (e) { return normSt(null); } }   // gaya terakhir yang di-SIMPAN = gaya garis BARU
  function setStyleDef(st) { try { localStorage.setItem(ST_KEY, JSON.stringify(st)); } catch (e) {} }
  const cur = () => lines.find((l) => l.id === sel) || null;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(lines.map((l) => ({ id: l.id, p: l.p, k: l.k ? 1 : 0, st: l.st })))); } catch (e) {}
  }
  function loadSaved() {
    let a = null;
    try { a = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { a = null; }
    if (!Array.isArray(a)) return [];
    return a.filter((o) => o && num(o.p)).map((o) => ({ id: ++nid, p: o.p, k: !!o.k, st: normSt(o.st), pl: null }));
  }

  /* ---------- HL-2: price line (garis + label harga di skala kanan) ---------- */
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgba = (hex, a) => { const c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  const txtOn = (hex) => { const c = rgb(hex); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 110 ? '#04120d' : '#ffffff'; };   // teks label harga terbaca di warna apa pun
  const LS = [0, 2, 1];   // gaya kita (0 solid, 1 putus-putus, 2 titik) -> lineStyle chart (0 solid, 2 dashed, 1 dotted)
  function plOpts(l) {
    const t = l.st;   // terpilih/tidak terlihat SAMA; satu-satunya tanda terpilih = handle
    return { price: l.p, color: rgba(t.c, t.o), lineWidth: t.w, lineStyle: LS[t.s], lineVisible: true, axisLabelVisible: !!t.lb, title: '', axisLabelColor: t.c, axisLabelTextColor: txtOn(t.c) };
  }
  function addPL(l) { l.pl = [candle.createPriceLine(plOpts(l)), lineS.createPriceLine(plOpts(l))]; }
  function refPL(l) { if (!l.pl) return; const o = plOpts(l); l.pl.forEach((x) => x.applyOptions(o)); }
  function delPL(l) {
    if (!l.pl) return;
    try { candle.removePriceLine(l.pl[0]); lineS.removePriceLine(l.pl[1]); } catch (e) {}
    l.pl = null;
  }

  /* ---------- HL-3: elemen sentuh + posisi (diperbarui tiap chart menggambar ulang) ---------- */
  const psw = () => { try { return chart.priceScale('right').width() || 60; } catch (e) { return 60; } };
  const tsH = () => { try { return (ts.height && ts.height()) || 26; } catch (e) { return 26; } };
  const paneW = () => Math.max(0, wrap.clientWidth - psw());
  const paneH = () => Math.max(0, wrap.clientHeight - tsH());
  const yOf = (p) => candle.priceToCoordinate(p);
  const mk = (id, extra) => { const d = document.createElement('div'); d.id = id; if (extra) d.style.cssText = extra; wrap.appendChild(d); return d; };
  // gaya wajib ditaruh inline juga (kalau CSS belum ikut terganti, zona tetap tidak jadi "stiker")
  const dz = mk('hl-draw', 'position:absolute;left:0;top:0;display:none;z-index:4;touch-action:none;cursor:crosshair;user-select:none;-webkit-user-select:none');
  // v77: crosshair saat menggambar (sama dengan #pos-draw milik Buy/Sell): garis putus-putus horizontal + vertikal, titik hijau, label harga & waktu
  dz.innerHTML = '<div class="lg-v"></div><div class="lg-h"></div><div class="lg-p"></div><div class="lg-t"></div><div class="lg-d"></div>';
  const cvL = dz.children[0], chL = dz.children[1], cpL = dz.children[2], ctL = dz.children[3], cdL = dz.children[4];
  cdL.style.cssText = 'position:absolute;left:0;top:0;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#10b981;pointer-events:none;will-change:transform';
  const hit = mk('hline-hit', 'position:absolute;left:0;top:0;display:none;z-index:4;touch-action:none');
  const handle = mk('hline-handle', 'position:absolute;left:-18px;top:-18px;width:36px;height:36px;display:none;z-index:5;touch-action:none');
  const vx = mk('hl-vx', 'position:absolute;left:0;top:0;display:none;z-index:5;pointer-events:none');
  vx.innerHTML = '<div class="vl"></div><div class="lt"></div>';
  const vl = vx.children[0], lt = vx.children[1];

  /* HL-3b: panel pengaturan (#hl-tb) — baru TOMBOL, belum ada fungsinya (klik belum melakukan apa-apa). Tampil hanya saat garis terpilih. Isi sama dengan toolbar objek lain: geser, pensil, salin, kunci, hapus. */
  const tb = document.createElement('div');
  tb.id = 'hl-tb';
  tb.innerHTML =
    '<button class="tb-i g" aria-label="Geser panel"><svg viewBox="0 0 16 20"><circle cx="5" cy="4" r="1.3"/><circle cx="11" cy="4" r="1.3"/><circle cx="5" cy="10" r="1.3"/><circle cx="11" cy="10" r="1.3"/><circle cx="5" cy="16" r="1.3"/><circle cx="11" cy="16" r="1.3"/></svg></button>' +
    '<button class="tb-i e" aria-label="Pengaturan"><svg viewBox="0 0 24 24"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg></button>' +
    '<button class="tb-i c" aria-label="Salin"><svg viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h8"/></svg></button>' +
    '<button class="tb-i l" aria-label="Kunci objek" aria-pressed="false"><svg class="lk-off" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg><svg class="lk-on" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></button>' +
    '<button class="tb-i d" aria-label="Hapus"><svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/></svg></button>';
  tb.style.cssText = 'position:absolute;z-index:6;display:none';
  wrap.appendChild(tb);
  tb.addEventListener('contextmenu', (e) => e.preventDefault());
  /* HL-3c: fungsi tombol panel. Kunci = garis tidak bisa digeser harganya & tidak bisa dihapus (handle/crosshair kiri-kanan tetap jalan; tidak dicatat di undo/redo).
     Salin = garis baru 24 px di bawah (di atas kalau mentok), langsung terpilih. Hapus = hapus garis terpilih (diblokir kalau terkunci). Pensil (pengaturan) dibuka oleh js/24-hline-modal.js (listener sendiri di tombol ini). */
  const lkBtn = tb.querySelector('.l');
  function syncLk(l) {
    const v = !!(l && l.k);
    tb.classList.toggle('locked', v);
    lkBtn.setAttribute('aria-pressed', v ? 'true' : 'false');
    lkBtn.setAttribute('aria-label', v ? 'Buka kunci objek' : 'Kunci objek');
  }
  lkBtn.addEventListener('click', (e) => {
    e.stopPropagation(); const l = cur(); if (!l || drag) return;
    l.k = !l.k; save(); sync();
  });
  tb.querySelector('.d').addEventListener('click', (e) => {
    e.stopPropagation(); const l = cur(); if (!l || l.k || drag) return;
    remove(l.id);
  });
  tb.querySelector('.c').addEventListener('click', (e) => {
    e.stopPropagation(); const l = cur(); if (!l || drag) return;
    const y0 = yOf(l.p); if (y0 === null || !isFinite(y0)) return;
    const OFF = 24, H = paneH(), y = y0 + OFF <= H ? y0 + OFF : y0 - OFF;
    const p = candle.coordinateToPrice(Math.max(0, Math.min(H, y)));
    if (p === null || !isFinite(p)) return;
    const n = { id: ++nid, p, k: false, st: Object.assign({}, l.st), pl: null };
    lines.push(n); addPL(n); select(n.id); save(); rec(); sync();
  });
  function layoutTb() {   // posisi default sama dengan toolbar objek lain: tengah atas chart (di bawah sub-bar kalau terbuka)
    const sub = document.getElementById('sub-bar'), subH = (sub && !document.body.classList.contains('fs-land')) ? sub.offsetHeight : 0;
    tb.style.display = 'flex';
    const tw = tb.offsetWidth || 110, W = paneW();
    tb.style.left = Math.max(4, Math.round((W - tw) / 2)) + 'px';
    tb.style.top = (subH + 6) + 'px';
  }
  [dz, hit, handle].forEach((el) => el.addEventListener('contextmenu', (e) => e.preventDefault()));

  const pad = (n) => (n < 10 ? '0' : '') + n;
  function fmtTime(sec) {   // UTC, sama seperti bar replay
    const d = new Date(sec * 1000);
    return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + String(d.getUTCFullYear()).slice(2) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  }
  function timeAt(x) {
    const L = ts.coordinateToLogical(x); if (L === null) return '';
    const d = window.pipsData && window.pipsData.full ? window.pipsData.full() : null;
    const i = Math.round(L);
    return d && i >= 0 && i < d.length ? fmtTime(d[i].time) : '';
  }
  function hideSel() { hit.style.display = 'none'; handle.style.display = 'none'; vx.style.display = 'none'; tb.style.display = 'none'; }
  let lastSel = null;
  function sync() {
    if (sel !== lastSel) { lastSel = sel; hxf = HX; }   // v71: ganti/batal pilih garis -> handle + crosshair kembali ke tempat awal (80%)
    const l = cur();
    if (!l || on) { hideSel(); return; }
    const W = paneW(), H = paneH(), y = yOf(l.p);
    if (y === null || !isFinite(y) || y < -TOL || y > H + TOL) { hideSel(); return; }   // garis di luar layar
    layoutTb(); syncLk(l);
    hit.style.pointerEvents = l.k ? 'none' : '';   // terkunci: zona geser tidak menangkap sentuhan (chart di bawahnya tetap bisa digeser)
    const hx = Math.round(W * hxf);
    hit.style.display = 'block'; hit.style.width = W + 'px'; hit.style.height = (TOL * 2) + 'px';
    hit.style.transform = 'translate(0,' + Math.round(y - TOL) + 'px)';
    handle.style.display = 'block'; handle.style.transform = 'translate(' + hx + 'px,' + Math.round(y) + 'px)';
    if (cross) {   // crosshair vertikal di x handle
      vx.style.display = 'block';
      vl.style.height = H + 'px'; vl.style.transform = 'translate(' + hx + 'px,0)';
      const tx = timeAt(hx);
      if (tx) {
        lt.textContent = tx; lt.style.display = '';
        const w = lt.offsetWidth, x2 = Math.max(0, Math.min(wrap.clientWidth - w, hx - w / 2));
        lt.style.transform = 'translate(' + Math.round(x2) + 'px,' + (H + 3) + 'px)';
      } else lt.style.display = 'none';
    } else vx.style.display = 'none';
  }
  // hook ke siklus gambar chart: tiap chart menggambar ulang (geser/zoom/skala harga) zona & handle ikut di frame yang sama
  function makePrim(isLine) {
    const p = {
      attached(a) { p.req = a.requestUpdate; }, detached() {},
      updateAllViews() { if (isLine === lineMode) sync(); },
      paneViews: () => [{ zOrder: () => 'normal', renderer: () => ({ draw() {} }) }]
    };
    return p;
  }
  candle.attachPrimitive(makePrim(false)); lineS.attachPrimitive(makePrim(true));
  const chartSel = document.getElementById('chartTypeSel');
  if (chartSel) chartSel.addEventListener('change', (e) => { lineMode = e.target.value === 'line'; sync(); });
  new ResizeObserver(() => { if (on) { fitZone(); cx = clampX(cx); cy = clampY(cy); reqX(); } sync(); }).observe(wrap);
  window.addEventListener('pips:data-reload', () => { if (on) reqX(); sync(); });

  /* ---------- HL-4: buat garis (tombol menyala -> crosshair dulu -> ketuk sekali) ----------
     v77: cara menggambar SAMA dengan proyeksi Buy/Sell (POS-6 di js/11b-position-interaksi.js): tombol menyala -> muncul crosshair di tengah chart ->
     geser jari = crosshair bergerak RELATIF (seperti trackpad, jari tidak menutupi titiknya) -> lepas = crosshair diam -> ketuk sekali (jari nyaris tidak
     bergerak, singkat) = garis jadi di HARGA titik crosshair (bukan titik ketukan). */
  let cx = 0, cy = 0, cd = null, craf = null;   // crosshair: posisi (px, relatif #chartWrap) + sentuhan yang sedang jalan + frame animasi
  const clampX = (x) => Math.max(0, Math.min(paneW(), x));
  const clampY = (y) => Math.max(0, Math.min(paneH(), y));
  function fitZone() { dz.style.right = psw() + 'px'; dz.style.bottom = tsH() + 'px'; }
  function fmtPrice(p) {
    try { const f = candle.priceFormatter(); if (f && f.format) return f.format(p); } catch (e) {}
    return p.toFixed(5);
  }
  // Menggambar crosshair (garis, titik, label harga & waktu) di titik (x, y)
  function drawCross(x, y) {
    const W = paneW(), H = paneH();
    cvL.style.transform = 'translate(' + Math.round(x) + 'px,0)';
    chL.style.transform = 'translate(0,' + Math.round(y) + 'px)';
    cdL.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    const p = candle.coordinateToPrice(y);
    if (p !== null && isFinite(p)) { cpL.textContent = fmtPrice(p); cpL.style.display = ''; cpL.style.transform = 'translate(' + (W + 1) + 'px,' + Math.round(y) + 'px)'; }
    else cpL.style.display = 'none';
    const tx = timeAt(x);
    if (tx) {
      ctL.textContent = tx; ctL.style.display = '';
      const w = ctL.offsetWidth, tx2 = Math.max(0, Math.min(wrap.clientWidth - w, x - w / 2));
      ctL.style.transform = 'translate(' + Math.round(tx2) + 'px,' + (H + 3) + 'px)';
    } else ctL.style.display = 'none';
  }
  function paintX() { craf = null; if (!on) return; drawCross(cx, cy); }
  function reqX() { if (craf === null) craf = requestAnimationFrame(paintX); }
  function setOn(v) {
    if (v === on) return;
    on = v; cd = null;
    if (on) { select(null); fitZone(); dz.style.display = 'block'; cx = paneW() / 2; cy = paneH() / 2; reqX(); }   // mulai dari tengah area chart
    else dz.style.display = 'none';
    sync();
  }
  new MutationObserver(() => setOn(btn.classList.contains('selected'))).observe(btn, { attributes: true, attributeFilter: ['class'] });   // 01-chart.js mengatur kelas .selected; di sini tinggal dibaca
  dz.addEventListener('pointerdown', (e) => {
    if (!on || cd || !e.isPrimary) return;
    e.preventDefault(); fitZone();
    try { dz.setPointerCapture(e.pointerId); } catch (err) {}
    cd = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x0: cx, y0: cy, t: performance.now(), moved: false };
  });
  dz.addEventListener('pointermove', (e) => {
    if (!cd || e.pointerId !== cd.id) return;
    if (Math.hypot(e.clientX - cd.sx, e.clientY - cd.sy) > TAP_MOVE) cd.moved = true;   // sudah menggeser = bukan ketukan
    cx = clampX(cd.x0 + (e.clientX - cd.sx));
    cy = clampY(cd.y0 + (e.clientY - cd.sy));
    reqX();
  });
  dz.addEventListener('pointerup', (e) => {   // geser lalu lepas = crosshair diam di tempatnya; hanya KETUKAN yang membuat garis
    if (!cd || e.pointerId !== cd.id) return;
    const tapped = !cd.moved && Math.hypot(e.clientX - cd.sx, e.clientY - cd.sy) <= TAP_MOVE && performance.now() - cd.t <= TAP_MS;
    cd = null;
    if (tapped) createAt(cy);
  });
  dz.addEventListener('pointercancel', (e) => { if (cd && e.pointerId === cd.id) cd = null; });
  function createAt(y) {   // y = posisi crosshair (px dari atas area chart)
    const p = candle.coordinateToPrice(Math.max(0, Math.min(paneH(), y)));
    if (p === null || !isFinite(p)) return;
    const l = { id: ++nid, p, k: false, st: styleDef(), pl: null };
    lines.push(l); sel = l.id; addPL(l);
    document.querySelectorAll('#sub-bar .tool-btn.selected').forEach((x) => x.classList.remove('selected'));
    setOn(false); save(); rec(); sync();
  }

  /* ---------- HL-5: geser garis (sentuh di mana saja pada garis) + handle + crosshair vertikal ---------- */
  function dragStart(e, viaHandle) {
    if (!e.isPrimary || drag) return;
    const l = cur(), y0 = l ? yOf(l.p) : null; if (!l || y0 === null) return;
    e.preventDefault(); e.stopPropagation();
    drag = { pid: e.pointerId, sy: e.clientY, y0, p0: l.p, sx: e.clientX, hx0: hxf * paneW(), via: viaHandle, el: e.currentTarget };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    cross = viaHandle;   // crosshair HANYA kalau yang disentuh handle
    sync();
  }
  function dragMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const l = cur(); if (!l) return;
    if (drag.via) {   // HL-5b: geser kiri-kanan lewat handle = crosshair (dan handle) ikut bergeser
      const W = paneW();
      if (W > 0) hxf = Math.max(0, Math.min(1, (drag.hx0 + (e.clientX - drag.sx)) / W));
    }
    if (l.k) { sync(); return; }   // terkunci: hanya crosshair kiri-kanan, harga tidak berubah
    const y = Math.max(0, Math.min(paneH(), drag.y0 + (e.clientY - drag.sy)));
    const p = candle.coordinateToPrice(y);
    if (p === null || !isFinite(p)) return;
    l.p = p; refPL(l); sync();
  }
  function dragEnd(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const l = cur(), moved = l && l.p !== drag.p0;
    drag = null; cross = false;
    if (moved) { save(); rec(); }
    sync();
  }
  [[hit, false], [handle, true]].forEach(([el, viaHandle]) => {
    el.addEventListener('pointerdown', (e) => dragStart(e, viaHandle));
    el.addEventListener('pointermove', dragMove);
    el.addEventListener('pointerup', dragEnd);
    el.addEventListener('pointercancel', dragEnd);
    el.addEventListener('lostpointercapture', dragEnd);
  });

  /* ---------- HL-6: pilih / batal pilih (ketuk chart) + hapus ---------- */
  function select(id) {
    if (id === sel) { sync(); return; }
    const old = cur(); sel = id;
    if (old) refPL(old);
    const n = cur(); if (n) refPL(n);
    sync();
  }
  function remove(id) {
    const l = lines.find((x) => x.id === id); if (!l) return;
    delPL(l); lines = lines.filter((x) => x !== l);
    if (sel === id) sel = null;
    save(); rec(); sync();
  }
  let tap = null;   // hanya sentuhan yang mulai di kanvas chart (zona objek lain tidak ikut)
  wrap.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) { tap = null; return; }
    if (on || !e.target.closest || !e.target.closest('#lwChart')) { tap = null; return; }
    tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  });
  wrap.addEventListener('pointerup', (e) => {
    if (!tap || e.pointerId !== tap.id) return;
    const tapped = Math.hypot(e.clientX - tap.x, e.clientY - tap.y) <= TAP_MOVE && performance.now() - tap.t <= TAP_MS;
    tap = null;
    if (!tapped || on) return;
    const r = wrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = TOL + 1;
    if (x >= 0 && x <= paneW()) {
      lines.forEach((l) => { const ly = yOf(l.p); if (ly === null) return; const d = Math.abs(ly - y); if (d < bd) { bd = d; best = l; } });
    }
    select(best ? best.id : null);
  });
  wrap.addEventListener('pointercancel', () => { tap = null; });
  document.addEventListener('keydown', (e) => {
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || sel === null || drag) return;
    { const c = cur(); if (c && c.k) return; }   // terkunci: tidak bisa dihapus
    const t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (t && t.isContentEditable)) return;
    e.preventDefault(); remove(sel);
  });

  /* ---------- HL-7: riwayat (undo/redo) + API ---------- */
  const rec = () => { if (window.pipsHistory && window.pipsHistory.record) window.pipsHistory.record(); };
  function snapGet() { return lines.map((l) => ({ id: l.id, p: l.p, st: Object.assign({}, l.st) })); }
  function snapSet(a) {
    const kOld = new Map(lines.map((l) => [l.id, l.k]));   // kunci tidak ikut undo/redo
    lines.forEach(delPL);
    lines = (Array.isArray(a) ? a : []).filter((o) => o && num(o.p)).map((o) => ({ id: o.id, p: o.p, k: !!kOld.get(o.id), st: normSt(o.st), pl: null }));
    nid = lines.reduce((m, l) => Math.max(m, l.id), nid);
    if (!lines.some((l) => l.id === sel)) sel = null;
    lines.forEach(addPL);
    drag = null; cross = false;
    save(); sync();
  }
  if (window.pipsHistory && window.pipsHistory.addSource) window.pipsHistory.addSource('hline', { get: snapGet, restore: snapSet, canOperate: () => !drag });
  window.pipsHLine = {
    count: () => lines.length,
    getAll: () => lines.map((l) => ({ id: l.id, price: l.p })),
    getSelected: () => { const l = cur(); return l ? { id: l.id, price: l.p, k: !!l.k, st: Object.assign({}, l.st) } : null; },
    applySelected(o) {   // dipakai halaman pengaturan (24-hline-modal.js): { price, st }. Harga diabaikan kalau garis terkunci. Gaya yang disimpan jadi gaya garis BARU
      const l = cur(); if (!l || !o) return false;
      const st = normSt(o.st); let p = l.p;
      if (!l.k && o.price !== undefined) { if (!num(o.price) || o.price <= 0) return false; p = o.price; }
      const changed = p !== l.p || JSON.stringify(st) !== JSON.stringify(l.st);
      l.p = p; l.st = st; refPL(l); setStyleDef(st);
      if (changed) { save(); rec(); }
      sync(); return true;
    },
    clearDrawings() { lines.forEach(delPL); lines = []; sel = null; drag = null; cross = false; save(); sync(); }   // hapus semua garis TANPA reset riwayat (dipakai menu tong sampah, 09-csv.js)
  };

  // muat garis tersimpan
  lines = loadSaved();
  lines.forEach(addPL);
  sync();
})();
