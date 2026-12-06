/* Halaman pengaturan rectangle: draft mode. Perubahan baru masuk ke chart saat SIMPAN. */
(function () {
  const page = document.getElementById('rs-page');
  const T = window.pipsTools;
  if (!page || !T || !T.getSelected) return;

  const $ = (id) => document.getElementById(id);
  const el = {
    title: $('rs-title'), name: $('rs-name'),
    d1: $('rs-d1'), d2: $('rs-d2'), p1: $('rs-p1'), p2: $('rs-p2'),
    fillRow: $('rs-fill-row'), chk: $('rs-chk'), prev: $('rs-prev'),
    dot: $('rs-dot'), tools: $('rs-tools'),
    slider: $('rs-slider'), pct: $('rs-pct'), seg: $('rs-seg'),
    dateIn: $('rs-date-input'), body: page.querySelector('.rs-body')
  };
  // Slider ketebalan border: 5 level (1, 1.5, 2, 2.5, 3 px). Titik = level, batang tegak = level yang dipilih.
  const W_MIN = 1, W_MAX = 3, W_STEP = 0.5, W_PAD = 10;
  const W_N = Math.round((W_MAX - W_MIN) / W_STEP);   // jumlah jarak antar titik (4) -> 5 titik
  const snapW = (w) => Math.max(W_MIN, Math.min(W_MAX, Math.round((isFinite(w) ? w : 1.5) / W_STEP) * W_STEP));
  const stepPos = (k) => 'calc(' + W_PAD + 'px + (100% - ' + (2 * W_PAD) + 'px) * ' + (k / W_N) + ')';
  el.slider.innerHTML = '<u></u>';
  const dots = [];
  for (let k = 0; k <= W_N; k++) { const d = document.createElement('i'); d.style.left = stepPos(k); el.slider.appendChild(d); dots.push(d); }
  const knob = document.createElement('b'); el.slider.appendChild(knob);
  let draft = null, dateTarget = 0;

  /* ---------- Toast ---------- */
  const toast = $('pips-toast'); let toastT = null;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  /* ---------- Waktu <-> logical index (tidak snap, boleh pecahan) ---------- */
  const full = () => (window.pipsData ? window.pipsData.full() : []);
  const pad = (n) => String(n).padStart(2, '0');
  function dataInfo(f) {   // aturan sama dengan bar replay
    const m = Math.min(f.length - 1, 200), ds = [];
    for (let i = 1; i <= m; i++) ds.push(f[i].time - f[i - 1].time);
    const first = ds.slice(0, 50);
    const avg = first.length ? first.reduce((a, b) => a + b, 0) / first.length : 0;
    ds.sort((a, b) => a - b);
    return { daily: avg >= 20 * 3600, period: ds[ds.length >> 1] || 86400 };
  }
  function lToTime(l, f, per) {
    const n = f.length;
    if (n < 2 || !isFinite(l)) return NaN;
    if (l <= 0) return f[0].time + l * per;
    if (l >= n - 1) return f[n - 1].time + (l - (n - 1)) * per;
    const i = Math.floor(l);
    return f[i].time + (l - i) * (f[i + 1].time - f[i].time);
  }
  function timeToL(t, f, per) {
    const n = f.length;
    if (n < 2 || !isFinite(t)) return NaN;
    if (t <= f[0].time) return (t - f[0].time) / per;
    if (t >= f[n - 1].time) return (n - 1) + (t - f[n - 1].time) / per;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f[mid].time <= t) lo = mid; else hi = mid; }
    return lo + (t - f[lo].time) / (f[hi].time - f[lo].time);
  }
  function fmtShow(t) {
    if (!isFinite(t)) return '—';
    const d = new Date(t * 1000);
    return d.getUTCFullYear() + '.' + pad(d.getUTCMonth() + 1) + '.' + pad(d.getUTCDate()) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  }
  const hexA = (h, a) => 'rgba(' + parseInt(h.slice(1, 3), 16) + ',' + parseInt(h.slice(3, 5), 16) + ',' + parseInt(h.slice(5, 7), 16) + ',' + a + ')';
  const numStr = (v) => isFinite(v) ? String(parseFloat(v.toFixed(5))) : '';

  /* ---------- Tampilan dari draft ---------- */
  function paint() {
    if (!draft) return;
    const f = full(), per = f.length > 1 ? dataInfo(f).period : 86400;
    el.title.textContent = (el.name.value.trim() || draft.name || 'Rectangle');
    el.d1.textContent = fmtShow(lToTime(draft.l1, f, per));
    el.d2.textContent = fmtShow(lToTime(draft.l2, f, per));
    el.chk.classList.toggle('off', !draft.fill);
    el.chk.setAttribute('aria-checked', draft.fill ? 'true' : 'false');
    el.dot.style.background = draft.color;
    const w = snapW(draft.width !== undefined ? draft.width : 1.5), k = Math.round((w - W_MIN) / W_STEP);
    knob.style.left = stepPos(k); dots.forEach((d, i) => { d.style.visibility = i === k ? 'hidden' : 'visible'; });
    el.pct.textContent = w + 'px';
    el.prev.style.borderColor = hexA(draft.color, draft.opacity);   // border ikut warna + opacity (isi dicentang atau tidak)
    el.prev.style.borderWidth = w + 'px';
    el.prev.style.borderStyle = draft.lineStyle;
    el.prev.style.background = draft.fill ? hexA(draft.color, draft.opacity) : 'transparent';
    el.prev.style.backgroundClip = 'padding-box';   // isi tidak masuk ke bawah border -> tidak numpuk
    el.seg.querySelectorAll('[data-ls]').forEach(b => b.classList.toggle('on', b.dataset.ls === draft.lineStyle));
  }
  function fillForm() {
    draft.width = snapW(draft.width !== undefined ? draft.width : 1.5);   // tampil di titik terdekat; data kotak asli baru berubah saat SIMPAN
    el.name.value = draft.name;
    el.p1.value = numStr(draft.p1);
    el.p2.value = numStr(draft.p2);
    paint();
  }

  /* ---------- Buka / tutup ---------- */
  function open() {
    const s = T.getSelected();
    if (!s) return;
    draft = s;                       // salinan: chart tidak berubah sebelum SIMPAN
    fillForm();
    page.classList.remove('hidden');
    el.body.scrollTop = 0;
  }
  function close() {               // dipakai Kembali / ESC / setelah simpan
    page.classList.add('hidden');
    draft = null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  window.pipsRectPage = { open, close };

  /* ---------- Input teks & harga ---------- */
  el.name.addEventListener('input', paint);
  el.name.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.name.blur(); });
  el.p1.addEventListener('input', () => { if (draft) draft.p1 = parseFloat(el.p1.value); });
  el.p2.addEventListener('input', () => { if (draft) draft.p2 = parseFloat(el.p2.value); });

  /* ---------- Tanggal / waktu ---------- */
  function openDate(n) {
    if (!draft) return;
    const f = full();
    if (f.length < 2) { say('Data chart belum ada'); return; }
    const info = dataInfo(f);
    const t = lToTime(n === 1 ? draft.l1 : draft.l2, f, info.period);
    if (!isFinite(t)) return;
    dateTarget = n;
    el.dateIn.type = info.daily ? 'date' : 'datetime-local';
    const iso = new Date(t * 1000).toISOString();
    el.dateIn.value = info.daily ? iso.slice(0, 10) : iso.slice(0, 16);
    const r = (n === 1 ? el.d1 : el.d2).getBoundingClientRect();
    el.dateIn.style.left = r.left + 'px';
    el.dateIn.style.top = r.bottom + 'px';
    try {
      if (typeof el.dateIn.showPicker === 'function') el.dateIn.showPicker();
      else { el.dateIn.focus(); el.dateIn.click(); }
    } catch (err) { el.dateIn.focus(); el.dateIn.click(); }
  }
  [[el.d1, 1], [el.d2, 2]].forEach(([node, n]) => {
    node.addEventListener('click', () => openDate(n));
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDate(n); } });
  });
  el.dateIn.addEventListener('change', () => {
    if (!draft || !dateTarget) return;
    const m = el.dateIn.value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
    const f = full();
    if (!m || f.length < 2) return;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) / 1000;
    const l = timeToL(t, f, dataInfo(f).period);
    if (!isFinite(l)) return;
    if (dateTarget === 1) draft.l1 = l; else draft.l2 = l;
    paint();
  });

  /* ---------- Isi (toggle) ---------- */
  const toggleFill = () => { if (draft) { draft.fill = !draft.fill; paint(); } };
  el.fillRow.addEventListener('click', toggleFill);
  el.chk.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleFill(); } });

  /* ---------- Warna ---------- */
  const CP = () => window.pipsColorPicker;
  const openColor = () => {
    if (!draft || !CP()) return;
    CP().open({
      color: draft.color, opacity: draft.opacity,
      onOk: (c, a) => { if (!draft) return; draft.color = c.toLowerCase(); draft.opacity = a; paint(); }
    });
  };
  el.dot.addEventListener('click', openColor);
  el.dot.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openColor(); } });

  /* ---------- Slider ketebalan border (pointer events) ---------- */
  let sliding = false;
  function setFromX(x) {
    if (!draft) return;
    const r = el.slider.getBoundingClientRect();
    const v = Math.max(0, Math.min(1, (x - r.left - W_PAD) / Math.max(1, r.width - 2 * W_PAD)));
    draft.width = W_MIN + Math.round(v * W_N) * W_STEP;   // nempel ke titik: 1, 1.5, 2, 2.5, 3 px
    paint();
  }
  el.slider.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    sliding = true;
    try { el.slider.setPointerCapture(e.pointerId); } catch (err) {}
    setFromX(e.clientX);
  });
  el.slider.addEventListener('pointermove', (e) => { if (sliding) setFromX(e.clientX); });
  const endSlide = () => { sliding = false; };
  el.slider.addEventListener('pointerup', endSlide);
  el.slider.addEventListener('pointercancel', endSlide);

  /* ---------- Gaya garis ---------- */
  el.seg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ls]');
    if (!b || !draft) return;
    draft.lineStyle = b.dataset.ls;
    paint();
  });

  /* ---------- SIMPAN / KEMBALI / ESC ---------- */
  function save() {
    if (!draft) return;
    const d = draft;
    d.name = el.name.value.trim();
    if (![d.p1, d.p2, d.l1, d.l2].every(isFinite)) { say('Harga atau waktu belum valid'); return; }
    if (d.p1 === d.p2 || d.l1 === d.l2) { say('Point 1 dan Point 2 tidak boleh sama'); return; }
    if (!T.applySelected(d)) { say('Gagal menyimpan'); return; }
    close();
  }
  $('rs-save').addEventListener('click', save);
  $('rs-back').addEventListener('click', close);   // batal: draft dibuang
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !page.classList.contains('hidden') && !(CP() && CP().isOpen())) close();
  });
})();
