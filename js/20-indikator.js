/* ================================================================
   POPUP INDIKATOR
   - Ketuk tombol Indikator di top bar -> popup daftar indikator (baris) muncul di tengah layar.
   - Tutup: tombol X, ketuk area gelap di luar kartu, atau ESC.
   - Tiap baris = simbol + nama + toggle on/off. Ketuk simbol = pengaturan indikator (Grid: halaman Grid, js/21-grid.js; indikator lain belum punya halaman pengaturan).
     Ketuk di bagian lain baris = toggle on/off. Status dibaca ulang tiap popup dibuka.
   - Grid: window.pipsGrid (js/22-grid-garis.js). SnR: window.pipsSnr (js/26-snr.js). Supertrend, RSI, MACD, Bollinger: tampilan saja (status hanya di memori, belum ada logika).
   Cari kode "IND-n": IND-1 buka/tutup popup, IND-2 baris + toggle.
================================================================ */
(function () {
  'use strict';

  /* ---------- IND-1: buka / tutup popup ---------- */
  const btn = document.getElementById('btn-indikator');
  const pop = document.getElementById('ind-pop');
  const x = document.getElementById('ind-close');
  if (!btn || !pop) return;

  function setOpen(on) {
    if (on) refresh();
    pop.classList.toggle('hidden', !on);
    document.body.classList.toggle('ind-open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
  }

  /* ---------- IND-2: baris + toggle on/off ---------- */
  const rows = Array.from(pop.querySelectorAll('.ind-row'));
  const mem = {};   // status indikator yang belum punya logika (hanya di memori)
  const api = {
    grid: { get: () => !!(window.pipsGrid && window.pipsGrid.isOn()), set: (v) => { if (window.pipsGrid) window.pipsGrid.setOn(v); } },
    snr:  { get: () => !!(window.pipsSnr && window.pipsSnr.isOn()),  set: (v) => { if (window.pipsSnr) window.pipsSnr.setOn(v); } }
  };
  const getOn = (k) => api[k] ? api[k].get() : !!mem[k];
  function paintRow(r) {
    const on = getOn(r.dataset.ind), sw = r.querySelector('.ind-sw');
    r.classList.toggle('on', on);
    if (sw) sw.setAttribute('aria-checked', on ? 'true' : 'false');
  }
  function refresh() { rows.forEach(paintRow); }
  rows.forEach((r) => r.addEventListener('click', (e) => {
    if (e.target.closest('.ind-ic')) return;   // simbol = pengaturan (dipasang di file indikator masing-masing)
    const k = r.dataset.ind, v = !getOn(k);
    if (api[k]) api[k].set(v); else mem[k] = v;
    paintRow(r);
  }));

  btn.addEventListener('click', () => setOpen(pop.classList.contains('hidden')));
  if (x) x.addEventListener('click', () => setOpen(false));
  pop.addEventListener('click', (e) => { if (e.target === pop) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !pop.classList.contains('hidden')) setOpen(false);
  });
})();
