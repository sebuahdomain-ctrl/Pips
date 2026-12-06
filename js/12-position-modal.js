/* Pengaturan Position (Long/Short) — logika PRESISI (Entry, TP, SL, RR), PARAMETER (Pips, Jarak TP, Jarak SL), dan GAYA (Warna TP, Warna SL, Border) seperti rectangle.
   GAYA: klik bulatan -> popup pemilih warna (warna + opacity isi zona; garis TP/SL tetap warna penuh); slider border = ketebalan garis 1-3 px (kelipatan 0,5), garis Entry ikut tebalnya.
   SIMPAN: posisi terpilih berubah + jadi pengaturan terakhir untuk posisi baru (posisi lama lain tidak berubah).
   Draft mode seperti rectangle: chart baru berubah saat SIMPAN. Kembali / ESC = batal.
   Harga (TP/Entry/SL) adalah sumber utama; jarak pips selalu dihitung dari harga.
     - ubah harga          -> jarak pips ikut berubah
     - ubah jarak pips     -> harga TP / SL ikut berubah (entry tetap)
     - ubah RR             -> harga TP berubah (entry & SL tetap), RR = jarak TP / jarak SL
     - ubah "Pips" (ukuran 1 pip) -> harga tetap, jarak pips dihitung ulang
   Ukuran 1 pip yang sama dengan otomatis (dari desimal data) tidak disimpan -> posisi tetap mengikuti data. */
(function () {
  const page = document.getElementById('pm-page');
  const tb = document.getElementById('pos-tb');
  const L = window.pipsPosition;
  if (!page || !tb || !L || !L.getSelected) return;

  const $ = (id) => document.getElementById(id);
  const el = { tp: $('pm-tp'), en: $('pm-en'), sl: $('pm-sl'), rr: $('pm-rr'), tpp: $('pm-tpp'), slp: $('pm-slp'), pip: $('pm-pip') };
  const body = page.querySelector('.rs-body');
  const heading = page.querySelector('.rs-head h2');
  let draft = null, dec = 5, auto = 0.0001;

  /* ---------- Logika candle masuk: Default / Kustom ---------- */
  const swD = $('pm-kz0'), swK = $('pm-kz1');
  function paintKz() {
    if (!draft) return;
    swD.classList.toggle('on', !draft.kz); swD.setAttribute('aria-pressed', draft.kz ? 'false' : 'true');
    swK.classList.toggle('on', !!draft.kz); swK.setAttribute('aria-pressed', draft.kz ? 'true' : 'false');
  }
  swD.addEventListener('click', () => { if (draft) { draft.kz = 0; paintKz(); } });
  swK.addEventListener('click', () => { if (draft) { draft.kz = 1; paintKz(); } });

  /* ---------- Gaya: warna + border ---------- */
  const CP = () => window.pipsColorPicker;
  const dotTp = $('pm-dot-tp'), dotSl = $('pm-dot-sl'), slider = $('pm-bd'), pct = page.querySelector('.pm-bd .rs-pct');
  const W_MIN = 1, W_MAX = 3, W_STEP = 0.5, W_PAD = 10, W_N = Math.round((W_MAX - W_MIN) / W_STEP);   // 5 titik: 1, 1.5, 2, 2.5, 3 px (sama dengan rectangle)
  const snapW = (w) => Math.max(W_MIN, Math.min(W_MAX, Math.round((isFinite(w) ? w : W_MIN) / W_STEP) * W_STEP));
  const stepPos = (k) => 'calc(' + W_PAD + 'px + (100% - ' + (2 * W_PAD) + 'px) * ' + (k / W_N) + ')';
  slider.innerHTML = '<u></u>';
  const sDots = [];
  for (let k = 0; k <= W_N; k++) { const d = document.createElement('i'); d.style.left = stepPos(k); slider.appendChild(d); sDots.push(d); }
  const knob = document.createElement('b'); slider.appendChild(knob);
  function paintStyle() {
    if (!draft) return;
    const st = draft.st, w = snapW(st.w), k = Math.round((w - W_MIN) / W_STEP);
    dotTp.style.background = st.tc; dotSl.style.background = st.sc;
    knob.style.left = stepPos(k); sDots.forEach((d, i) => { d.style.visibility = i === k ? 'hidden' : 'visible'; });
    pct.textContent = w + 'px';
  }
  function pickColor(ck, ak) {
    if (!draft || !CP()) return;
    CP().open({
      color: draft.st[ck], opacity: draft.st[ak],
      onOk: (c, a) => { if (!draft) return; draft.st[ck] = c.toLowerCase(); draft.st[ak] = Math.round(a * 100) / 100; paintStyle(); }
    });
  }
  [[dotTp, 'tc', 'to'], [dotSl, 'sc', 'so']].forEach(([d, ck, ak]) => {
    d.addEventListener('click', () => pickColor(ck, ak));
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickColor(ck, ak); } });
  });
  let sliding = false;
  function setFromX(x) {
    if (!draft) return;
    const r = slider.getBoundingClientRect();
    const v = Math.max(0, Math.min(1, (x - r.left - W_PAD) / Math.max(1, r.width - 2 * W_PAD)));
    draft.st.w = W_MIN + Math.round(v * W_N) * W_STEP;   // nempel ke titik
    paintStyle();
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

  /* ---------- Toast ---------- */
  const toast = $('pips-toast'); let toastT = null;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  /* ---------- Format ---------- */
  // 1 pip = 10 poin, jadi jumlah desimal harga = -log10(pip otomatis) + 1 (0.0001 -> 5 desimal)
  const decOf = (p) => Math.max(0, Math.min(6, Math.round(-Math.log10(p)) + 1));
  const rnd = (v) => Number(v.toFixed(dec));
  const fmtPip = (p) => String(+p.toPrecision(8));
  const fmtRR = (v) => String(+v.toFixed(2));
  function setV(inp, v) { if (inp !== document.activeElement) inp.value = v; }
  function sync() {
    const d = draft; if (!d) return;
    setV(el.tp, d.pt.toFixed(dec)); setV(el.en, d.pe.toFixed(dec)); setV(el.sl, d.ps.toFixed(dec));
    const dt = d.sd ? d.pe - d.pt : d.pt - d.pe, ds = d.sd ? d.ps - d.pe : d.pe - d.ps;   // jarak TP / SL (Short: TP di bawah entry, SL di atas)
    setV(el.tpp, (dt / d.pip).toFixed(1)); setV(el.slp, (ds / d.pip).toFixed(1));
    setV(el.rr, fmtRR(dt / ds));
    setV(el.pip, fmtPip(d.pip));
  }

  /* ---------- Isian: valid -> draft berubah & kolom lain ikut; tidak valid -> garis merah, draft tetap ---------- */
  // fn(v) mengembalikan bagian draft yang berubah, atau null kalau nilainya tidak valid
  function bind(inp, msg, fn) {
    inp.addEventListener('input', () => {
      if (!draft) return;
      const v = inp.value === '' ? NaN : parseFloat(inp.value);
      const next = isFinite(v) ? fn(v) : null;
      if (!next) { inp.classList.add('bad'); return; }
      inp.classList.remove('bad');
      Object.assign(draft, next); sync();
    });
    inp.addEventListener('blur', () => {   // selesai mengetik: kalau masih salah, kembalikan ke nilai terakhir yang valid
      if (inp.classList.contains('bad')) { inp.classList.remove('bad'); say(typeof msg === 'function' ? msg() : msg); }
      sync();
    });
  }
  // Long: SL < entry < TP. Short (draft.sd): TP < entry < SL (TP > 0). dr = arah TP dari entry (+1 naik, -1 turun)
  const dr = () => draft.sd ? -1 : 1;
  bind(el.tp, () => draft.sd ? 'Take profit harus di bawah entry dan lebih dari 0' : 'Take profit harus di atas entry', v => { v = rnd(v); return (draft.sd ? v > 0 && v < draft.pe : v > draft.pe) ? { pt: v } : null; });
  bind(el.en, () => 'Entry harus di antara stop loss dan take profit', v => { v = rnd(v); return (draft.sd ? v > draft.pt && v < draft.ps : v > draft.ps && v < draft.pt) ? { pe: v } : null; });
  bind(el.sl, () => draft.sd ? 'Stop loss harus di atas entry' : 'Stop loss harus di bawah entry dan lebih dari 0', v => { v = rnd(v); return (draft.sd ? v > draft.pe : v > 0 && v < draft.pe) ? { ps: v } : null; });
  bind(el.tpp, 'Jarak TP harus lebih dari 0 (dan TP tetap di atas 0)', v => { const t = rnd(draft.pe + dr() * v * draft.pip); return v > 0 && t > 0 && (draft.sd ? t < draft.pe : t > draft.pe) ? { pt: t } : null; });
  bind(el.slp, 'Jarak SL harus lebih dari 0 dan stop loss tetap di atas 0', v => { const s = rnd(draft.pe - dr() * v * draft.pip); return v > 0 && s > 0 && (draft.sd ? s > draft.pe : s < draft.pe) ? { ps: s } : null; });
  bind(el.rr, 'RR harus lebih dari 0 (dan TP tetap di atas 0)', v => { const t = rnd(draft.pe + dr() * v * Math.abs(draft.pe - draft.ps)); return v > 0 && t > 0 && (draft.sd ? t < draft.pe : t > draft.pe) ? { pt: t } : null; });
  bind(el.pip, 'Ukuran 1 pip harus lebih dari 0', v => v > 0 ? { pip: v } : null);

  /* ---------- Buka / tutup / simpan ---------- */
  function open() {
    const s = L.getSelected();
    if (!s) return;
    auto = L.autoPip(); dec = decOf(auto);
    draft = { pe: s.pe, pt: s.pt, ps: s.ps, sd: s.sd ? 1 : 0, pip: s.pip || auto, st: Object.assign({}, s.st), kz: s.kz ? 1 : 0 };
    if (heading) heading.textContent = draft.sd ? 'Short Position' : 'Long Position';
    page.setAttribute('aria-label', draft.sd ? 'Pengaturan Short Position' : 'Pengaturan Long Position');   // salinan: chart tidak berubah sebelum SIMPAN
    draft.st.w = snapW(draft.st.w);   // tampil di titik terdekat; data posisi baru berubah saat SIMPAN
    Object.keys(el).forEach(k => el[k].classList.remove('bad'));
    sync(); paintStyle(); paintKz();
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
    const d = draft;
    const same = Math.abs(d.pip - auto) <= auto * 1e-9;   // sama dengan otomatis -> simpan 0 (ikut data)
    if (!L.applySelected({ pe: d.pe, pt: d.pt, ps: d.ps, pip: same ? 0 : d.pip, st: d.st, kz: d.kz })) { say('Gagal menyimpan'); return; }
    close();
  }

  const pencil = tb.querySelector('.e');
  if (pencil) pencil.addEventListener('click', open);   // tombol pensil di toolbar posisi
  $('pm-save').addEventListener('click', save);
  $('pm-back').addEventListener('click', close);   // batal: draft dibuang
  // capture: popup warna menutup dirinya sendiri lebih dulu; ESC saat popup terbuka cuma menutup popup, bukan halaman ini
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !page.classList.contains('hidden') && !(CP() && CP().isOpen())) close(); }, true);
})();
