/* ================================================================
   HALAMAN PENGATURAN GRID
   - Dibuka dengan menyentuh simbol Grid di popup Indikator (.ind-ic[data-set="grid"]). Garis di chart digambar oleh js/22-grid-garis.js.
   - File ini = interaksi halaman: switch aktif, mode Koordinat/Pips, warna (pemilih warna bersama + opasitas), slider tebal, jenis garis + API baca/isi form (window.pipsGridUI).
   - Kembali / ESC = tutup halaman dan balik ke daftar indikator (perubahan tanpa SIMPAN dibuang). SIMPAN = 22-grid-garis.js memvalidasi + menyimpan, lalu halaman tertutup.
   Cari kode "GR-n": GR-1 buka/tutup, GR-2 switch & mode, GR-3 gaya garis, GR-4 API form.
================================================================ */
(function () {
  'use strict';
  const page = document.getElementById('gr-page');
  const tile = document.querySelector('.ind-ic[data-set="grid"]');
  if (!page || !tile) return;
  const $ = (id) => document.getElementById(id);

  /* ---------- GR-1: buka / tutup ---------- */
  const isOpen = () => !page.classList.contains('hidden');
  function open() {
    const x = $('ind-close'); if (x) x.click();   // tutup popup daftar dulu
    page.classList.remove('hidden');
  }
  function close(backToList) {
    page.classList.add('hidden');
    if (backToList) { const b = $('btn-indikator'); if (b) b.click(); }   // popup tertutup -> klik = buka lagi
  }
  tile.addEventListener('click', open);
  $('gr-back').addEventListener('click', () => close(true));
  $('gr-save').addEventListener('click', () => close(false));
  let escCp = false;   // pemilih warna menutup dirinya duluan saat ESC; catat dulu (fase capture) supaya halaman tidak ikut tertutup
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') escCp = !!(window.pipsColorPicker && window.pipsColorPicker.isOpen()); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen() && !escCp) close(true); });

  /* ---------- GR-2: switch aktif + mode Koordinat / Pips ---------- */
  const sw = $('gr-sw'), grp = $('gr-grp'), mode = $('gr-mode');
  function toggleSw() {
    const on = sw.classList.toggle('on');
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
    grp.classList.toggle('off', !on);
  }
  sw.addEventListener('click', toggleSw);
  sw.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggleSw(); } });
  mode.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    mode.dataset.m = b.dataset.m;
    mode.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', x === b));
    page.querySelectorAll('[data-pane]').forEach((x) => x.classList.toggle('inv', x.dataset.pane !== b.dataset.m));
  });

  /* ---------- GR-3: gaya garis (warna, ketebalan 1-3 px, jenis garis) ---------- */
  const W_MIN = 1, W_MAX = 3, W_STEP = 0.5, W_PAD = 10, W_N = Math.round((W_MAX - W_MIN) / W_STEP);
  const stepPos = (k) => 'calc(' + W_PAD + 'px + (100% - ' + (2 * W_PAD) + 'px) * ' + (k / W_N) + ')';
  const th = $('gr-th'), pct = $('gr-pct'), dot = $('gr-dot'), ls = $('gr-ls');
  let W = 1, drag = false, COL = '#10b981', OP = 1;   // warna + opasitas dari pemilih warna bersama (js/08-color-picker.js), sama seperti objek lain
  th.innerHTML = '<u></u>';
  const dots = [];
  for (let k = 0; k <= W_N; k++) { const d = document.createElement('i'); d.style.left = stepPos(k); th.appendChild(d); dots.push(d); }
  const knob = document.createElement('b'); th.appendChild(knob);
  function paint() {
    const k = Math.round((W - W_MIN) / W_STEP);
    page.style.setProperty('--gc', COL);
    knob.style.left = stepPos(k);
    dots.forEach((d, i) => { d.style.visibility = i === k ? 'hidden' : 'visible'; });
    pct.textContent = W + 'px';
  }
  function setX(x) {
    const r = th.getBoundingClientRect();
    const v = Math.max(0, Math.min(1, (x - r.left - W_PAD) / Math.max(1, r.width - 2 * W_PAD)));
    W = W_MIN + Math.round(v * W_N) * W_STEP; paint();
  }
  th.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; e.preventDefault(); drag = true; try { th.setPointerCapture(e.pointerId); } catch (_) {} setX(e.clientX); });
  th.addEventListener('pointermove', (e) => { if (drag) setX(e.clientX); });
  ['pointerup', 'pointercancel'].forEach((n) => th.addEventListener(n, () => { drag = false; }));
  const CP = () => window.pipsColorPicker;
  const openColor = () => {
    if (!CP()) return;
    CP().open({ color: COL, opacity: OP, onOk: (c, a) => { COL = c.toLowerCase(); OP = a; paint(); } });
  };
  dot.addEventListener('click', openColor);
  dot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openColor(); } });
  ls.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ls]'); if (!b) return;
    ls.querySelectorAll('[data-ls]').forEach((x) => x.classList.toggle('on', x === b));
  });
  paint();

  /* ---------- GR-4: API baca / isi form (dipakai js/22-grid-garis.js yang menggambar garis di chart) ---------- */
  const inp = (label) => page.querySelector('input[aria-label="' + label + '"]');
  function setMode(m) {
    mode.dataset.m = m;
    mode.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('on', x.dataset.m === m));
    page.querySelectorAll('[data-pane]').forEach((x) => x.classList.toggle('inv', x.dataset.pane !== m));
  }
  window.pipsGridUI = {
    get() {
      const ls1 = ls.querySelector('[data-ls].on');
      return {
        on: sw.classList.contains('on'), mode: mode.dataset.m,
        k1: parseFloat(inp('Koordinat 1').value), k2: parseFloat(inp('Koordinat 2').value),
        mid: parseFloat(inp('Titik tengah').value), pips: parseFloat(inp('Jarak per garis (pips)').value),
        n: parseInt(inp('Jumlah garis').value, 10), col: COL, op: OP, w: W, ls: ls1 ? ls1.dataset.ls : 'solid'
      };
    },
    set(s) {
      sw.classList.toggle('on', !!s.on); sw.setAttribute('aria-checked', s.on ? 'true' : 'false'); grp.classList.toggle('off', !s.on);
      setMode(s.mode === 'pips' ? 'pips' : 'koor');
      inp('Koordinat 1').value = s.k1; inp('Koordinat 2').value = s.k2; inp('Titik tengah').value = s.mid;
      inp('Jarak per garis (pips)').value = s.pips; inp('Jumlah garis').value = s.n;
      COL = s.col; OP = isFinite(s.op) ? s.op : 1; W = Math.max(W_MIN, Math.min(W_MAX, Math.round(s.w / W_STEP) * W_STEP));
      ls.querySelectorAll('[data-ls]').forEach((x) => x.classList.toggle('on', x.dataset.ls === s.ls));
      paint();
    }
  };
})();
