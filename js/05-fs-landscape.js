/* ================================================================
   LAYAR PENUH + LANDSCAPE: bar atas hilang, dibuka lewat tombol pojok.
   Pilih tool gambar -> bar menutup sendiri supaya chart lega.
================================================================ */
(function () {
  const corner = document.getElementById('fs-corner');
  const icoOpen = document.getElementById('fsc-open');
  const icoClose = document.getElementById('fsc-close');
  const toggleBtn = document.getElementById('bar-toggle-btn');
  if (!corner) return;

  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const isLand = () => window.innerWidth > window.innerHeight;
  const body = document.body;

  function syncCorner() {
    const open = body.classList.contains('fs-bar-open');
    icoOpen.classList.toggle('hidden', open);
    icoClose.classList.toggle('hidden', !open);
    corner.setAttribute('aria-expanded', open ? 'true' : 'false');
    const label = open ? 'Sembunyikan menu' : 'Tampilkan menu';
    corner.setAttribute('aria-label', label);
    corner.title = label;
  }

  function closeBars() {
    body.classList.remove('fs-bar-open');
    body.classList.remove('subbar-open');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    syncCorner();
  }

  function update() {
    const on = !!fsEl() && isLand();
    const was = body.classList.contains('fs-land');
    body.classList.toggle('fs-land', on);
    if (on && !was) closeBars();                 // baru masuk: mulai dengan bar tersembunyi
    if (!on && was) { body.classList.remove('fs-bar-open'); syncCorner(); }
    // Ukuran chart & posisi panel menyesuaikan
    window.dispatchEvent(new Event('resize'));
  }

  corner.addEventListener('click', () => {
    if (body.classList.contains('fs-bar-open')) closeBars();
    else { body.classList.add('fs-bar-open'); syncCorner(); }
  });

  // Pilih tool gambar (bukan batal pilih) -> bar menutup sendiri
  document.querySelectorAll('#sub-bar .tool-btn').forEach(b => b.addEventListener('click', () => {
    if (body.classList.contains('fs-land') && !body.classList.contains('bt-mode') && b.classList.contains('selected')) closeBars();   // mode backtest: sidebar full manual
  }));

  const exitBtn = document.getElementById('fs-exit-btn');
  if (exitBtn) exitBtn.addEventListener('click', () => {
    try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (err) {}
  });

  document.addEventListener('fullscreenchange', update);
  document.addEventListener('webkitfullscreenchange', update);
  window.addEventListener('resize', () => {
    // hindari perulangan dari resize buatan sendiri
    const on = !!fsEl() && isLand();
    if (on !== body.classList.contains('fs-land')) update();
  });
  window.addEventListener('orientationchange', () => setTimeout(update, 200));
  update();
})();
