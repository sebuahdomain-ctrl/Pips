/* ================================================================
   LAYAR PENUH (satu tombol: masuk / keluar)
   Kalau browser tidak mendukung (mis. iPhone Safari), tombol tetap ada
   dan menampilkan pesan singkat.
================================================================ */
(function () {
  const btn = document.getElementById('btn-fullscreen');
  const icoIn = document.getElementById('fs-icon-enter');
  const icoOut = document.getElementById('fs-icon-exit');
  const toast = document.getElementById('pips-toast');
  if (!btn) return;

  const root = document.documentElement;
  const canFs = !!(root.requestFullscreen || root.webkitRequestFullscreen);
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;

  let toastT = null;
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  function sync() {
    const on = !!fsEl();
    icoIn.classList.toggle('hidden', on);
    icoOut.classList.toggle('hidden', !on);
    const label = on ? 'Keluar layar penuh' : 'Layar penuh';
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }

  btn.addEventListener('click', () => {
    if (!canFs) { say('Layar penuh tidak didukung di perangkat ini'); return; }
    try {
      let p;
      if (fsEl()) p = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      if (p && p.catch) p.catch(() => say('Layar penuh tidak didukung di perangkat ini'));
    } catch (err) {
      say('Layar penuh tidak didukung di perangkat ini');
    }
  });

  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  sync();
})();
