/* ================================================================
   HALAMAN PENGATURAN SnR — TAMPILAN SAJA
   - Dibuka dengan menyentuh simbol SnR di popup Indikator (.ind-ic[data-set="snr"]).
   - Pengaturan TAMPILAN (v85): switch Resistance & Support, warna + opasitas (pemilih warna bersama), bentuk Titik/Garis, ukuran 1-4 px.
     SIMPAN = kirim ke indikator lewat pipsSnr.setStyle (js/26-snr.js, tersimpan di localStorage 'pipsSnr'), halaman menutup.
     Kembali / ESC = buang perubahan, tutup halaman dan balik ke daftar indikator. Setiap halaman dibuka, form dibaca ulang dari pipsSnr.getStyle.
   - Periode fractal (angka bebas 1-999, bawaan 2 = 5 bar) ikut dikirim lewat setStyle; indikator menghitung ulang levelnya saat SIMPAN.
   Cari kode "SNP-n": SNP-1 buka/tutup, SNP-2 fractal (input angka) & bentuk, SNP-3 level (switch + warna), SNP-4 ukuran.
================================================================ */
(function () {
  'use strict';
  const page = document.getElementById('sn-page');
  const tile = document.querySelector('.ind-ic[data-set="snr"]');
  if (!page || !tile) return;
  const $ = (id) => document.getElementById(id);

  /* ---------- SNP-1: buka / tutup ---------- */
  const isOpen = () => !page.classList.contains('hidden');
  function open() {
    const x = $('ind-close'); if (x) x.click();   // tutup popup daftar dulu
    load();
    page.classList.remove('hidden');
  }
  function close(backToList) {
    page.classList.add('hidden');
    if (backToList) { const b = $('btn-indikator'); if (b) b.click(); }   // popup tertutup -> klik = buka lagi
  }
  tile.addEventListener('click', open);
  $('sn-back').addEventListener('click', () => close(true));
  $('sn-save').addEventListener('click', () => { save(); close(false); });
  let escCp = false;   // pemilih warna menutup dirinya duluan saat ESC; catat dulu (fase capture) supaya halaman tidak ikut tertutup
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') escCp = !!(window.pipsColorPicker && window.pipsColorPicker.isOpen()); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen() && !escCp) close(true); });

  /* ---------- SNP-2: jumlah candle fractal (input angka bebas, min 1) dan bentuk (Titik/Garis) ---------- */
  function pick(seg, attr, onPick) {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-' + attr + ']'); if (!b || !seg.contains(b)) return;
      const items = Array.from(seg.children);
      items.forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
      seg.dataset.i = String(items.indexOf(b));
      if (onPick) onPick(b.dataset[attr]);
    });
  }
  const fr = $('sn-fr'), frSub = $('sn-fr-sub');
  let F = 2;   // nilai sah terakhir
  const frShow = () => { fr.value = String(F); frSub.textContent = 'Total ' + (2 * F + 1) + ' candle per fractal'; };
  function frSet(v) { const n = Math.floor(Number(v)); F = (isFinite(n) && n >= 1) ? Math.min(n, 999) : F; frShow(); }
  fr.addEventListener('input', () => { const n = Math.floor(Number(fr.value)); if (isFinite(n) && n >= 1) { F = Math.min(n, 999); frSub.textContent = 'Total ' + (2 * F + 1) + ' candle per fractal'; } });
  fr.addEventListener('change', () => frSet(fr.value));
  fr.addEventListener('blur', () => frSet(fr.value));
  fr.addEventListener('keydown', (e) => { if (e.key === 'Enter') { frSet(fr.value); fr.blur(); } });
  $('sn-fr-min').addEventListener('click', () => frSet(F - 1));
  $('sn-fr-plus').addEventListener('click', () => frSet(F + 1));
  frShow();
  pick($('sn-bt'), 'bt', (v) => { $('sn-sz-lb').textContent = v === 'garis' ? 'Tebal garis' : 'Ukuran titik'; });

  /* ---------- SNP-3: switch Resistance / Support + warna (pemilih warna bersama, js/08-color-picker.js) ---------- */
  function setSwitch(sw, row, on) { sw.classList.toggle('on', on); sw.setAttribute('aria-checked', on ? 'true' : 'false'); row.classList.toggle('off', !on); }
  function bindSwitch(sw, row) {
    const toggle = () => setSwitch(sw, row, !sw.classList.contains('on'));
    sw.addEventListener('click', toggle);
    sw.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });
  }
  bindSwitch($('sn-sw-r'), $('sn-row-r'));
  bindSwitch($('sn-sw-s'), $('sn-row-s'));

  const col = { r: { c: '#ff0000', o: 1, v: '--rc' }, s: { c: '#0000ff', o: 1, v: '--sc' } };
  function bindColor(dot, k) {
    const run = () => {
      const cp = window.pipsColorPicker; if (!cp) return;
      cp.open({ color: col[k].c, opacity: col[k].o, onOk: (c, a) => { col[k].c = c.toLowerCase(); col[k].o = a; page.style.setProperty(col[k].v, col[k].c); } });
    };
    dot.addEventListener('click', run);
    dot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
  }
  bindColor($('sn-dot-r'), 'r');
  bindColor($('sn-dot-s'), 's');

  /* ---------- SNP-4: ukuran 1-4 px (slider langkah 1 px, sama seperti slider Grid) ---------- */
  const S_MIN = 1, S_MAX = 4, S_PAD = 10, S_N = S_MAX - S_MIN;
  const stepPos = (k) => 'calc(' + S_PAD + 'px + (100% - ' + (2 * S_PAD) + 'px) * ' + (k / S_N) + ')';
  const sz = $('sn-sz'), pct = $('sn-sz-pct');
  let S = 2, drag = false;
  sz.innerHTML = '<u></u>';
  const dots = [];
  for (let k = 0; k <= S_N; k++) { const d = document.createElement('i'); d.style.left = stepPos(k); sz.appendChild(d); dots.push(d); }
  const knob = document.createElement('b'); sz.appendChild(knob);
  function paint() {
    const k = S - S_MIN;
    knob.style.left = stepPos(k);
    dots.forEach((d, i) => { d.style.visibility = i === k ? 'hidden' : 'visible'; });
    pct.textContent = S + 'px';
  }
  function setX(x) {
    const r = sz.getBoundingClientRect();
    const v = Math.max(0, Math.min(1, (x - r.left - S_PAD) / Math.max(1, r.width - 2 * S_PAD)));
    S = S_MIN + Math.round(v * S_N); paint();
  }
  sz.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; e.preventDefault(); drag = true; try { sz.setPointerCapture(e.pointerId); } catch (_) {} setX(e.clientX); });
  sz.addEventListener('pointermove', (e) => { if (drag) setX(e.clientX); });
  ['pointerup', 'pointercancel'].forEach((n) => sz.addEventListener(n, () => { drag = false; }));
  paint();

  /* ---------- SNP-5: baca dari / simpan ke indikator (pipsSnr, js/26-snr.js) ---------- */
  function setShape(v) {
    const seg = $('sn-bt'), items = Array.from(seg.children);
    items.forEach((x) => { const on = x.dataset.bt === v; x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
    seg.dataset.i = v === 'garis' ? '1' : '0';
    $('sn-sz-lb').textContent = v === 'garis' ? 'Tebal garis' : 'Ukuran titik';
  }
  function load() {
    const api = window.pipsSnr; if (!api || !api.getStyle) return;
    const o = api.getStyle();
    col.r.c = o.cR; col.r.o = o.oR; col.s.c = o.cS; col.s.o = o.oS;
    page.style.setProperty('--rc', o.cR); page.style.setProperty('--sc', o.cS);
    setSwitch($('sn-sw-r'), $('sn-row-r'), o.rOn); setSwitch($('sn-sw-s'), $('sn-row-s'), o.sOn);
    setShape(o.shape);
    S = o.size; paint();
    frSet(o.fractal);
  }
  function save() {
    const api = window.pipsSnr; if (!api || !api.setStyle) return;
    api.setStyle({
      rOn: $('sn-sw-r').classList.contains('on'), sOn: $('sn-sw-s').classList.contains('on'),
      cR: col.r.c, oR: col.r.o, cS: col.s.c, oS: col.s.o,
      shape: $('sn-bt').dataset.i === '1' ? 'garis' : 'titik', size: S, fractal: F
    });
  }
  load();
})();
