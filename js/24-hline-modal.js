/* Pengaturan garis horizontal (v72) — halaman #hm-page, dibuka dari tombol pensil di panel #hl-tb (js/23-hline.js).
   Tampilan meniru halaman pengaturan Position (#pm-page): kelas .rs-*, .pm-fld, .pm-bd, .pm-sw dipakai ulang.
   Isi: PRESISI = Harga. GAYA = Warna (+ opacity, lewat pemilih warna bersama), Ketebalan (slider 1-4 px), Gaya garis (Solid | Putus | Titik), Label harga (Tampil | Sembunyi).
   Draft mode seperti objek lain: chart baru berubah saat SIMPAN, Kembali / ESC = batal.
   SIMPAN: garis terpilih berubah + gayanya jadi gaya terakhir untuk garis BARU (garis lain tidak berubah). Garis terkunci: harga tidak bisa diubah (isian mati), gaya tetap bisa.
   Data lewat window.pipsHLine.getSelected() / applySelected({ price, st }). */
(function () {
  const page = document.getElementById('hm-page');
  const tb = document.getElementById('hl-tb');
  const L = window.pipsHLine;
  if (!page || !tb || !L || !L.getSelected || !L.applySelected) return;

  const $ = (id) => document.getElementById(id);
  const body = page.querySelector('.rs-body');
  const inPr = $('hm-pr');
  let draft = null, dec = 5, locked = false;

  /* ---------- Toast ---------- */
  const toast = $('pips-toast'); let toastT = null;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  /* ---------- Harga ---------- */
  // desimal harga sama dengan halaman Position: dari ukuran pip otomatis (0.0001 -> 5 desimal)
  const decOf = (p) => Math.max(0, Math.min(6, Math.round(-Math.log10(p)) + 1));
  const rnd = (v) => Number(v.toFixed(dec));
  function syncPrice() { if (draft && inPr !== document.activeElement) inPr.value = draft.p.toFixed(dec); }
  inPr.addEventListener('input', () => {
    if (!draft) return;
    const v = inPr.value === '' ? NaN : parseFloat(inPr.value);
    if (!isFinite(v) || v <= 0) { inPr.classList.add('bad'); return; }   // tidak valid: garis merah, draft tetap
    inPr.classList.remove('bad'); draft.p = rnd(v);
  });
  inPr.addEventListener('blur', () => {   // selesai mengetik: kalau masih salah, kembalikan ke nilai valid terakhir
    if (inPr.classList.contains('bad')) { inPr.classList.remove('bad'); say('Harga harus lebih dari 0'); }
    syncPrice();
  });

  /* ---------- Warna (+ opacity) ---------- */
  const CP = () => window.pipsColorPicker;
  const dot = $('hm-dot');
  function pickColor() {
    if (!draft || !CP()) return;
    CP().open({
      color: draft.st.c, opacity: draft.st.o,
      onOk: (c, a) => { if (!draft) return; draft.st.c = c.toLowerCase(); draft.st.o = Math.round(a * 100) / 100; paint(); }
    });
  }
  dot.addEventListener('click', pickColor);
  dot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickColor(); } });

  /* ---------- Ketebalan: slider 1-4 px (kelipatan 1; chart menggambar garis harga per piksel utuh) ---------- */
  const slider = $('hm-bd'), pct = page.querySelector('.pm-bd .rs-pct');
  const W_MIN = 1, W_MAX = 4, W_STEP = 1, W_PAD = 10, W_N = Math.round((W_MAX - W_MIN) / W_STEP);
  const snapW = (w) => Math.max(W_MIN, Math.min(W_MAX, Math.round((isFinite(w) ? w : W_MIN) / W_STEP) * W_STEP));
  const stepPos = (k) => 'calc(' + W_PAD + 'px + (100% - ' + (2 * W_PAD) + 'px) * ' + (k / W_N) + ')';
  slider.innerHTML = '<u></u>';
  const sDots = [];
  for (let k = 0; k <= W_N; k++) { const d = document.createElement('i'); d.style.left = stepPos(k); slider.appendChild(d); sDots.push(d); }
  const knob = document.createElement('b'); slider.appendChild(knob);
  let sliding = false;
  function setFromX(x) {
    if (!draft) return;
    const r = slider.getBoundingClientRect();
    const v = Math.max(0, Math.min(1, (x - r.left - W_PAD) / Math.max(1, r.width - 2 * W_PAD)));
    draft.st.w = W_MIN + Math.round(v * W_N) * W_STEP;   // nempel ke titik
    paint();
  }
  slider.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    e.preventDefault(); sliding = true;
    try { slider.setPointerCapture(e.pointerId); } catch (err) {}
    setFromX(e.clientX);
  });
  slider.addEventListener('pointermove', (e) => { if (sliding) setFromX(e.clientX); });
  const endSlide = () => { sliding = false; };
  slider.addEventListener('pointerup', endSlide);
  slider.addEventListener('pointercancel', endSlide);

  /* ---------- Gaya garis + label harga: kapsul pilihan ---------- */
  const swS = [$('hm-s0'), $('hm-s1'), $('hm-s2')];   // 0 solid, 1 putus-putus, 2 titik
  const swL = [$('hm-lb0'), $('hm-lb1')];             // indeks = nilai lb (0 sembunyi, 1 tampil)
  function paintSw(btns, idx) {
    btns.forEach((b, i) => { b.classList.toggle('on', i === idx); b.setAttribute('aria-pressed', i === idx ? 'true' : 'false'); });
  }
  swS.forEach((b, i) => b.addEventListener('click', () => { if (draft) { draft.st.s = i; paint(); } }));
  swL.forEach((b, i) => b.addEventListener('click', () => { if (draft) { draft.st.lb = i; paint(); } }));

  function paint() {
    if (!draft) return;
    const st = draft.st, w = snapW(st.w), k = Math.round((w - W_MIN) / W_STEP);
    dot.style.background = st.c;
    knob.style.left = stepPos(k); sDots.forEach((d, i) => { d.style.visibility = i === k ? 'hidden' : 'visible'; });
    pct.textContent = w + 'px';
    paintSw(swS, st.s); paintSw(swL, st.lb ? 1 : 0);
  }

  /* ---------- Buka / tutup / simpan ---------- */
  function open() {
    const s = L.getSelected();
    if (!s) return;
    const ap = window.pipsPosition && window.pipsPosition.autoPip ? window.pipsPosition.autoPip() : 0.0001;
    dec = decOf(ap > 0 ? ap : 0.0001);
    draft = { p: s.price, st: Object.assign({}, s.st) };   // salinan: chart tidak berubah sebelum SIMPAN
    draft.st.w = snapW(draft.st.w);
    locked = !!s.k;
    inPr.disabled = locked; inPr.classList.remove('bad');
    inPr.title = locked ? 'Garis terkunci: harga tidak bisa diubah' : '';
    syncPrice(); paint();
    page.classList.remove('hidden');
    body.scrollTop = 0;
  }
  function close() {
    page.classList.add('hidden');
    draft = null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function save() {
    if (!draft) return;
    if (inPr.classList.contains('bad')) { inPr.classList.remove('bad'); syncPrice(); say('Harga harus lebih dari 0'); return; }
    if (!L.applySelected({ price: locked ? undefined : draft.p, st: draft.st })) { say('Gagal menyimpan'); return; }
    close();
  }

  const pencil = tb.querySelector('.e');
  if (pencil) pencil.addEventListener('click', open);   // tombol pensil di panel garis horizontal
  $('hm-save').addEventListener('click', save);
  $('hm-back').addEventListener('click', close);   // batal: draft dibuang
  // capture: popup warna menutup dirinya sendiri lebih dulu; ESC saat popup terbuka cuma menutup popup, bukan halaman ini
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !page.classList.contains('hidden') && !(CP() && CP().isOpen())) close(); }, true);
})();
