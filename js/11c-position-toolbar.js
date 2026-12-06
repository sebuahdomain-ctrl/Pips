/* Pips position (bagian 4/4) — TOOLBAR (geser, pensil, salin, kunci, hapus) + undo/redo + tombol Short (POS-10). Variabel bersama lewat window.pipsPositionCore. */
(function () {
  const C = window.pipsPositionCore; if (!C) return;
  const { wrap, btn, trigOn, setSt, paneW, paneH, tmap, geo, commit, locks, lid, isLk, save, req, layout, select, deselect, remove, setOn } = C;
  /* ---------- POS-10: Toolbar (gaya & perilaku sama dengan toolbar rectangle) + undo/redo ---------- */
  // Toolbar muncul hanya saat posisi terpilih. Isi: pegangan geser, pensil (pengaturan, baru tombol), salin, hapus.
  const TB_KEY = 'pipsLongTbPos', TB_KEY_RECT = 'pipsRectTbPos3', TB_MARGIN = 4, TB_GAP = 6;
  let tbPos = null, tbDrag = null, tbKey = '';
  const tb = document.createElement('div');
  tb.id = 'pos-tb';
  tb.innerHTML =
    '<button class="tb-i g" aria-label="Geser panel"><svg viewBox="0 0 16 20"><circle cx="5" cy="4" r="1.3"/><circle cx="11" cy="4" r="1.3"/><circle cx="5" cy="10" r="1.3"/><circle cx="11" cy="10" r="1.3"/><circle cx="5" cy="16" r="1.3"/><circle cx="11" cy="16" r="1.3"/></svg></button>' +
    '<button class="tb-i e" aria-label="Ubah"><svg viewBox="0 0 24 24"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg></button>' +
    '<button class="tb-i c" aria-label="Salin"><svg viewBox="0 0 24 24"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h8"/></svg></button>' +
    '<button class="tb-i l" aria-label="Kunci objek" aria-pressed="false"><svg class="lk-off" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg><svg class="lk-on" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></button>' +
    '<button class="tb-i d" aria-label="Hapus"><svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/></svg></button>';
  tb.style.cssText = 'position:absolute;z-index:6;display:none';
  wrap.appendChild(tb);
  // posisi awal: ikut posisi toolbar rectangle kalau pernah digeser; selanjutnya diingat sendiri
  try {
    const t = JSON.parse(localStorage.getItem(TB_KEY) || localStorage.getItem(TB_KEY_RECT) || 'null');
    if (t && isFinite(t.x) && isFinite(t.y)) tbPos = { x: t.x, y: t.y };
  } catch (e) {}
  const saveTb = () => { try { if (tbPos) localStorage.setItem(TB_KEY, JSON.stringify(tbPos)); } catch (e) {} };
  function hideTb() { tb.style.display = 'none'; tbKey = ''; }
  function layoutTb() {
    const W = paneW(), H = paneH();
    const sub = document.getElementById('sub-bar'), subH = (sub && !document.body.classList.contains('fs-land')) ? sub.offsetHeight : 0;
    const open = document.body.classList.contains('subbar-open');
    const k = W + '|' + H + '|' + subH + '|' + open + '|' + (tbPos ? tbPos.x + ',' + tbPos.y : 'def');
    if (k === tbKey && tb.style.display === 'flex') return;
    tbKey = k; tb.style.display = 'flex';
    const tw = tb.offsetWidth || 110, th = tb.offsetHeight || 44;
    const p = tbPos || { x: (W - tw) / 2, y: subH + TB_GAP };
    const minY = open ? subH + TB_MARGIN : TB_MARGIN;
    const x = Math.max(TB_MARGIN, Math.min(W - tw - TB_MARGIN, p.x));
    const y = Math.max(minY, Math.min(H - th - TB_MARGIN, p.y));
    if (tbDrag) tbPos = { x, y };
    tb.style.left = x + 'px'; tb.style.top = y + 'px';
  }
  tb.addEventListener('pointerdown', e => {   // geser dari ikon titik-titik atau area kosong toolbar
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
  function syncLk() { const v = isLk(C.sel); tb.classList.toggle('locked', v); lkBtn.setAttribute('aria-pressed', v ? 'true' : 'false'); lkBtn.setAttribute('aria-label', v ? 'Buka kunci objek' : 'Kunci objek'); }
  lkBtn.addEventListener('click', e => {   // kunci / buka kunci posisi terpilih (tidak dicatat di undo/redo)
    e.stopPropagation(); if (!C.sel || C.gd) return;
    const id = lid(C.sel); if (locks.has(id)) locks.delete(id); else locks.add(id);
    syncLk(); C.lastKey = ''; layout(); save(); req();
  });
  tb.querySelector('.d').addEventListener('click', e => { e.stopPropagation(); remove(); });
  tb.querySelector('.c').addEventListener('click', e => { e.stopPropagation(); copySel(); });
  // Pensil (pengaturan): halaman pengaturan dibuka oleh js/12-position-modal.js (listener sendiri di tombol ini)
  tb.querySelector('.e').addEventListener('click', e => { e.stopPropagation(); });

  function copySel() {   // sama dengan rectangle: gandakan posisi terpilih, geser 24px (ke kanan-bawah, kalau mentok ke kiri-atas), salinan langsung terpilih
    if (!C.sel || C.gd) return;
    const m = tmap(); if (!m) return;
    const o = C.sel, b = geo(o, m); if (!b) return;
    const W = paneW(), H = paneH(), OFF = 24;
    const dx = b.x2 + OFF <= W ? OFF : -OFF, dy = b.yS + OFF <= H ? OFF : -OFF;
    const L = { x1: b.x1 + dx, x2: b.x2 + dx, yT: b.yT + dy, yE: b.yE + dy, yS: b.yS + dy };
    const n = { l1: 0, l2: 0, pe: 0, pt: 0, ps: 0 };
    if (o.sd) n.sd = 1;
    if (!commit(n, L, m)) return;
    if (o.pip) n.pip = o.pip;
    if (o.bt) n.bt = 1;
    if (o.kz) n.kz = 1;
    if (o.tc) setSt(n, o);   // salinan membawa gaya aslinya
    C.positions.push(n); select(n); save(); record(); req();
  }

  // Undo / redo: riwayat dikelola js/10-history.js (satu riwayat bersama rectangle). Di Prototipe tidak ada -> dilewati.
  function record() { if (window.pipsHistory && window.pipsHistory.record) window.pipsHistory.record(); }
  if (window.pipsHistory && window.pipsHistory.addSource) {
    window.pipsHistory.addSource('position', {
      get: () => C.positions.map(o => { lid(o); return Object.assign({}, o); }),
      restore: s => { deselect(); C.gd = null; C.live = null; C.positions = (s || []).map(o => Object.assign({}, o)); C.lastKey = ''; save(); req(); },
      canOperate: () => !C.gd
    });
  }
  // Tool dimatikan dari luar (mis. bar replay memilih bar, ganti data) -> crosshair ikut mati
  new MutationObserver(() => { if (C.on && !trigOn()) setOn(false); }).observe(btn, { attributes: true, attributeFilter: ['class'] });
  // Short Position (tombol mode Analisis data-tool="short"): mesin yang sama dengan Long, objek diberi flag sd=1 (zona TP/SL dibalik) + bt=1 (logika backtest)
  const shortBtn = document.querySelector('#sub-bar .tool-btn[data-tool="short"]');
  if (shortBtn) window.pipsPosition.addTrigger(shortBtn, { bt: 1, sd: 1 });
  req();
  /* Dibagikan ke file 11a/11b/11c */
  Object.assign(C, { hideTb, layoutTb, syncLk, record });
})();
