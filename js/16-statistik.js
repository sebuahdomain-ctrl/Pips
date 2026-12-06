/* ================================================================
   HALAMAN STATISTIK: switch Kotak | Posisi (cuma ganti tampilan; hitungan Posisi di 17-statistik-hitung.js, tampilan angka di 18-statistik-tampil.js)
   - Kotak  = #btp-body (diisi 06-backtest.js, tidak diubah)
   - Posisi = #btp-pos  (isinya dibuat 18-statistik-tampil.js saat tombol Posisi diketuk)
   Setiap halaman dibuka lewat ikon statistik, selalu mulai dari Kotak.
================================================================ */
(function () {
  const b1 = document.getElementById('btp-s1'), b2 = document.getElementById('btp-s2');
  const kotak = document.getElementById('btp-body'), pos = document.getElementById('btp-pos');
  const open = document.getElementById('bt-prob');
  if (!b1 || !b2 || !kotak || !pos) return;

  function show(k) {
    kotak.classList.toggle('hidden', k !== 1);
    pos.classList.toggle('hidden', k !== 2);
    b1.classList.toggle('on', k === 1); b1.setAttribute('aria-pressed', k === 1 ? 'true' : 'false');
    b2.classList.toggle('on', k === 2); b2.setAttribute('aria-pressed', k === 2 ? 'true' : 'false');
    (k === 1 ? kotak : pos).scrollTop = 0;
  }
  b1.addEventListener('click', () => show(1));
  b2.addEventListener('click', () => show(2));
  if (open) open.addEventListener('click', () => show(1));
})();
