/* ================================================================
   FLOAT BAR REPLAY (select bar, play/pause, step, tanggal, kecepatan, candle terakhir)
================================================================ */
// Float bar replay: tampil/sembunyi, geser, serta logika replay (select bar, play/pause, step).
(function () {
  const btn = document.getElementById('btn-replay');
  const bar = document.getElementById('replay-bar');
  const grip = document.getElementById('replay-grip');
  if (!btn || !bar || !grip) return;

  let positioned = false;
  let startX = 0, startY = 0, baseLeft = 0, baseTop = 0, dragging = false;

  function viewSize() {
    const vv = window.visualViewport;
    return { w: vv ? vv.width : window.innerWidth, h: vv ? vv.height : window.innerHeight };
  }

  // Batas geser: bar boleh menembus price scale (kanan) sampai tepi chart.
  // Hanya sumbu waktu (bawah) yang tetap tidak boleh ditembus.
  function bounds() {
    const r = document.getElementById('chartWrap').getBoundingClientRect();
    const c = window.pipsChart;
    let priceW = 70, timeH = 28;
    try {
      if (c) {
        priceW = c.priceScale('right').width() || priceW;
        if (typeof c.timeScale().height === 'function') timeH = c.timeScale().height() || timeH;
      }
    } catch (err) {}
    const m = 4;
    const minL = r.left + m;
    const minT = r.top + m;
    return {
      minL: minL,
      minT: minT,
      maxL: Math.max(minL, r.right - m - bar.offsetWidth),
      maxT: Math.max(minT, r.bottom - timeH - m - bar.offsetHeight),
      // Batas kanan area plot (tanpa price scale), dipakai hanya untuk posisi awal.
      plotMaxL: Math.max(minL, r.right - priceW - m - bar.offsetWidth)
    };
  }

  const STORE_KEY = 'pips-web.replayBarPos';

  // Posisi awal: di atas, tepat di bawah menu objek (sub-bar).
  function defaultTop() {
    const r = document.getElementById('chartWrap').getBoundingClientRect();
    const sub = document.getElementById('sub-bar');
    return r.top + ((sub && !document.body.classList.contains('fs-land')) ? sub.offsetHeight : 0) + 6;
  }

  // Posisi terakhir disimpan relatif terhadap area chart, supaya tetap
  // benar walau ukuran layar berubah.
  function savePos() {
    try {
      const r = document.getElementById('chartWrap').getBoundingClientRect();
      localStorage.setItem(STORE_KEY, JSON.stringify({ x: bar.offsetLeft - r.left, y: bar.offsetTop - r.top }));
    } catch (err) {}
  }
  function loadPos() {
    try {
      const v = JSON.parse(localStorage.getItem(STORE_KEY));
      if (v && isFinite(v.x) && isFinite(v.y)) return v;
    } catch (err) {}
    return null;
  }

  function clampPos(left, top) {
    const b = bounds();
    return {
      left: Math.max(b.minL, Math.min(b.maxL, left)),
      top: Math.max(b.minT, Math.min(b.maxT, top))
    };
  }

  function place(left, top) {
    const p = clampPos(left, top);
    bar.style.left = p.left + 'px';
    bar.style.top = p.top + 'px';
  }

  function setOpen(open) {
    bar.classList.toggle('hidden', !open);
    document.body.classList.toggle('replay-open', open);
    btn.setAttribute('aria-pressed', open ? 'true' : 'false');
    // Panel ditutup: replay berhenti dan semua candle tampil lagi.
    if (!open) rpExit(true);
    if (open && !positioned) {
      const b = bounds();
      const saved = loadPos();
      if (saved) {
        const r = document.getElementById('chartWrap').getBoundingClientRect();
        place(r.left + saved.x, r.top + saved.y);
      } else {
        place((b.minL + b.plotMaxL) / 2, defaultTop());
      }
      positioned = true;
    }
    if (open) reclamp();
  }

  btn.addEventListener('click', () => setOpen(bar.classList.contains('hidden')));

  grip.addEventListener('pointerdown', (e) => {
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    baseLeft = bar.offsetLeft;
    baseTop = bar.offsetTop;
    grip.setPointerCapture(e.pointerId);
    bar.classList.add('dragging');
    e.preventDefault();
  });
  grip.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    place(baseLeft + (e.clientX - startX), baseTop + (e.clientY - startY));
  });
  const endDrag = () => {
    const wasDragging = dragging;
    dragging = false;
    bar.classList.remove('dragging');
    if (wasDragging) savePos();
  };
  grip.addEventListener('pointerup', endDrag);
  grip.addEventListener('pointercancel', endDrag);

  function reclamp() {
    if (positioned && !bar.classList.contains('hidden')) place(bar.offsetLeft, bar.offsetTop);
    updateLine();
  }

  window.addEventListener('resize', reclamp);
  if (window.ResizeObserver) new ResizeObserver(reclamp).observe(document.getElementById('chartWrap'));
  if (window.pipsChart) {
    window.pipsChart.timeScale().subscribeVisibleLogicalRangeChange(reclamp);
  }
  // Lebar price scale bisa berubah setelah chart di-zoom/digeser vertikal.
  document.getElementById('chartWrap').addEventListener('pointerup', () => setTimeout(reclamp, 60));
  document.getElementById('chartWrap').addEventListener('wheel', () => setTimeout(reclamp, 60), { passive: true });

  // ====== LOGIKA REPLAY: select bar, play/pause, step maju/mundur ======
  const PLAY_MS = 1000; // kecepatan 1x = 1 candle per 1 detik
  const SPEEDS = [1, 2, 5, 10, 0.5]; // urutan ketukan tombol kecepatan
  let speedIdx = 0;
  const lineEl = document.getElementById('rp-line');
  const knobEl = document.getElementById('rp-knob');
  const pickBtn = document.getElementById('rp-pick');
  const backBtn = document.getElementById('rp-back');
  const playBtn = document.getElementById('rp-play');
  const fwdBtn = document.getElementById('rp-fwd');

  const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

  let rpState = 'idle';   // idle | selecting | ready
  let rpIdx = 0;          // indeks candle terakhir yang tampil saat replay
  let selIdx = 0;         // indeks candle di garis pilih
  let timer = null;
  let selFree = true;       // true = garis masih di tengah layar (belum digeser)
  let selMax = 0;           // indeks terbesar yang boleh dipilih
  let selOrigin = 'idle';   // asal mode memilih: idle | ready
  let inReplay = false;     // true = candle yang tampil sedang dipotong (replay aktif)

  function chartRef() { return window.pipsChart; }
  function dataApi() { return window.pipsData; }
  function total() { const d = dataApi(); return d ? d.full().length : 0; }
  function clampIdx(i) { return Math.max(0, Math.min(total() - 1, i)); }

  // Ukuran area plot (tanpa price scale dan sumbu waktu).
  function plotSize() {
    const r = document.getElementById('chartWrap').getBoundingClientRect();
    const c = chartRef();
    let priceW = 70, timeH = 28;
    try {
      if (c) {
        priceW = c.priceScale('right').width() || priceW;
        if (typeof c.timeScale().height === 'function') timeH = c.timeScale().height() || timeH;
      }
    } catch (err) {}
    return { r: r, w: Math.max(1, r.width - priceW), h: Math.max(1, r.height - timeH) };
  }

  // ---- garis pilih bar ----
  function updateLine() {
    if (rpState !== 'selecting' || !chartRef()) return;
    const p = plotSize();
    let x = p.w / 2; // awal: tepat di tengah area plot
    if (!selFree) {
      x = chartRef().timeScale().logicalToCoordinate(selIdx);
      if (x === null || x === undefined) x = p.w / 2;
    }
    x = Math.max(15, Math.min(p.w - 15, x)); // kalau di luar layar, menempel di tepi
    lineEl.style.left = (p.r.left + x) + 'px';
    lineEl.style.top = p.r.top + 'px';
    lineEl.style.height = p.h + 'px';
  }
  function showLine() {
    lineEl.classList.remove('hidden');
    // Saat memilih bar: tool gambar dimatikan & objek tidak menangkap sentuhan,
    // supaya ketuk di chart cuma untuk memulai replay.
    document.body.classList.add('rp-selecting');
    if (window.pipsTools) window.pipsTools.prepareReplayPick();
    updateLine();
  }
  function hideLine() {
    lineEl.classList.add('hidden');
    document.body.classList.remove('rp-selecting');
  }

  knobEl.addEventListener('pointerdown', (e) => {
    knobEl.setPointerCapture(e.pointerId);
    knobEl.dataset.drag = '1';
    e.preventDefault();
  });
  knobEl.addEventListener('pointermove', (e) => {
    if (knobEl.dataset.drag !== '1' || rpState !== 'selecting' || !chartRef()) return;
    const r = document.getElementById('chartWrap').getBoundingClientRect();
    const l = chartRef().timeScale().coordinateToLogical(e.clientX - r.left);
    if (l === null || l === undefined) return;
    selFree = false;
    selIdx = Math.max(1, Math.min(selMax, Math.round(l)));
    updateLine();
  });
  const endKnob = () => { knobEl.dataset.drag = '0'; };
  knobEl.addEventListener('pointerup', endKnob);
  knobEl.addEventListener('pointercancel', endKnob);

  // ---- tampilan data ----
  // Ganti data yang tampil tanpa mengubah posisi geser/zoom chart.
  function setKeepView(data) {
    const ts = chartRef().timeScale();
    const vr = ts.getVisibleLogicalRange();
    dataApi().set(data);
    if (vr) ts.setVisibleLogicalRange(vr);
  }

  // Chart menggeser diri kalau candle terbaru keluar dari layar.
  function follow() {
    const ts = chartRef().timeScale();
    const vr = ts.getVisibleLogicalRange();
    if (!vr) return;
    const w = vr.to - vr.from;
    if (rpIdx > vr.to - 2 || rpIdx < vr.from + 1) {
      const to = rpIdx + Math.max(3, Math.round(w * 0.25));
      ts.setVisibleLogicalRange({ from: to - w, to: to });
    }
  }

  function updateUI() {
    const n = total();
    const ready = rpState === 'ready';
    backBtn.disabled = !(ready && rpIdx > 0);
    fwdBtn.disabled = !(ready && rpIdx < n - 1);
    playBtn.disabled = !(ready && (timer !== null || rpIdx < n - 1));
    playBtn.innerHTML = timer !== null ? ICON_PAUSE : ICON_PLAY;
    const label = timer !== null ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-label', label);
    playBtn.title = label;
    const selecting = rpState === 'selecting';
    pickBtn.classList.toggle('active', selecting);
    pickBtn.setAttribute('aria-pressed', selecting ? 'true' : 'false');
  }

  // ---- play / step ----
  function stopPlay() {
    if (timer !== null) { clearInterval(timer); timer = null; }
  }
  function stepForward() {
    if (rpState !== 'ready' || rpIdx >= total() - 1) return;
    rpIdx++;
    dataApi().push(dataApi().full()[rpIdx]);
    follow();
    updateUI();
  }
  function stepBack() {
    if (rpState !== 'ready' || rpIdx <= 0) return;
    rpIdx--;
    setKeepView(dataApi().full().slice(0, rpIdx + 1));
    follow();
    updateUI();
  }
  function startPlay() {
    if (rpState !== 'ready' || timer !== null || rpIdx >= total() - 1) return;
    timer = setInterval(() => {
      stepForward();
      if (rpIdx >= total() - 1) { stopPlay(); updateUI(); }
    }, Math.round(PLAY_MS / SPEEDS[speedIdx]));
    updateUI();
  }

  // ---- select bar ----
  // Garis MEMOTONG: candle yang dilewati garis dan semua sesudahnya disembunyikan.
  // Contoh candle A B C D E, garis di C -> yang tampil tinggal A B.
  // Jadi selIdx = candle pertama yang disembunyikan; rpIdx = candle terakhir yang tampil.
  function startSelect() {
    const n = total();
    if (n < 2 || !chartRef()) return;
    stopPlay();
    if (rpState === 'ready') {
      // Replay sedang aktif: candle masa depan tetap tersembunyi.
      // Garis muncul di titik potong sekarang dan hanya bisa digeser mundur.
      selOrigin = 'ready';
      selMax = rpIdx + 1;
      selIdx = rpIdx + 1;
      selFree = false;
    } else {
      selOrigin = 'idle';
      selMax = n - 1;
      selIdx = n - 1;
      selFree = true;
    }
    rpState = 'selecting';
    showLine();
    updateUI();
  }

  // Bendera diketuk lagi saat garis aktif: garis dimatikan, replay tidak dimulai.
  function cancelSelect() {
    hideLine();
    rpState = selOrigin === 'ready' ? 'ready' : 'idle';
    updateUI();
  }

  // Ketuk chart: replay mulai dari bar di garis (dalam keadaan pause).
  function confirmSelect() {
    let idx = selIdx;
    if (selFree) {
      const p = plotSize();
      const l = chartRef().timeScale().coordinateToLogical(p.w / 2);
      idx = (l === null || l === undefined) ? selMax : Math.round(l);
    }
    idx = Math.max(1, Math.min(selMax, idx)); // minimal 1 candle tetap tampil
    rpIdx = idx - 1;                          // candle di garis ikut terpotong
    rpState = 'ready';
    inReplay = true;
    hideLine();
    setKeepView(dataApi().full().slice(0, idx));
    follow();
    updateUI();
  }

  // Keluar dari replay: berhenti, garis hilang, (opsional) semua candle tampil lagi.
  function rpExit(restore) {
    stopPlay();
    const wasInReplay = inReplay;
    rpState = 'idle';
    inReplay = false;
    hideLine();
    if (restore && wasInReplay && chartRef() && dataApi()) setKeepView(dataApi().full());
    updateUI();
  }

  // Deteksi "ketuk" di chart (bukan geser/zoom) saat garis aktif.
  const wrapEl = document.getElementById('chartWrap');
  let tapInfo = null;
  wrapEl.addEventListener('pointerdown', (e) => {
    if (rpState !== 'selecting' || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) {
      tapInfo = null; // multi-touch atau bukan mode memilih
      return;
    }
    tapInfo = { x: e.clientX, y: e.clientY, t: Date.now() };
  }, true);
  wrapEl.addEventListener('pointermove', (e) => {
    if (tapInfo && Math.hypot(e.clientX - tapInfo.x, e.clientY - tapInfo.y) > 8) tapInfo = null;
  }, true);
  wrapEl.addEventListener('pointerup', () => {
    const t = tapInfo;
    tapInfo = null;
    if (t && rpState === 'selecting' && Date.now() - t.t < 600) confirmSelect();
  }, true);
  wrapEl.addEventListener('pointercancel', () => { tapInfo = null; }, true);

  pickBtn.addEventListener('click', () => {
    if (rpState === 'selecting') cancelSelect();
    else startSelect();
  });
  playBtn.addEventListener('click', () => {
    if (timer !== null) { stopPlay(); updateUI(); } else startPlay();
  });

  // Step: aksi jalan saat jari menyentuh (tanpa menunggu 'click'), jadi ketukan cepat
  // beruntun tidak ada yang hilang. Ditahan = berulang, makin lama makin cepat.
  function bindStep(btn, fn) {
    let holdT = null;
    let t0 = 0;
    const stopHold = () => { if (holdT !== null) { clearTimeout(holdT); holdT = null; } };
    const doStep = () => { stopPlay(); fn(); updateUI(); };
    const loop = () => {
      if (btn.disabled) { stopHold(); return; }
      doStep();
      holdT = setTimeout(loop, Date.now() - t0 > 1800 ? 35 : 70);
    };
    btn.addEventListener('pointerdown', (e) => {
      if (btn.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      stopHold();
      t0 = Date.now();
      doStep();
      holdT = setTimeout(loop, 350);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => btn.addEventListener(t, stopHold));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    // Keyboard (Enter/Spasi) tetap jalan; ketukan jari/mouse sudah ditangani di pointerdown.
    btn.addEventListener('click', (e) => { if (e.detail === 0) doStep(); });
  }
  bindStep(fwdBtn, stepForward);
  bindStep(backBtn, stepBack);


  // ---- kecepatan: ketuk untuk ganti 1x -> 2x -> 5x -> 10x -> 0.5x -> 1x ----
  const speedBtn = document.getElementById('rp-speed');
  speedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % SPEEDS.length;
    speedBtn.textContent = SPEEDS[speedIdx] + 'x';
    speedBtn.title = 'Kecepatan ' + SPEEDS[speedIdx] + 'x';
    if (timer !== null) { stopPlay(); startPlay(); } // langsung berlaku saat sedang play
  });

  // ---- tanggal/waktu: replay mulai dari waktu pilihan ----
  // Daily: pilih tanggal. Timeframe kecil (H4 ke bawah): pilih tanggal + jam.
  // Waktu ikut sumbu chart (UTC).
  const dateBtn = document.getElementById('rp-date');
  const dateInput = document.getElementById('rp-date-input');
  const isoMin = (t) => new Date(t * 1000).toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
  const isoDay = (t) => new Date(t * 1000).toISOString().slice(0, 10); // YYYY-MM-DD

  // Deteksi timeframe: daily (rata-rata jarak candle >= 20 jam, aturan yang sama dengan chart) atau intraday.
  // period = jarak candle paling umum (median), kebal terhadap celah akhir pekan.
  function dataInfo(full) {
    const m = Math.min(full.length - 1, 200);
    const deltas = [];
    for (let i = 1; i <= m; i++) deltas.push(full[i].time - full[i - 1].time);
    const first = deltas.slice(0, 50);
    const avg = first.length ? first.reduce((x, y) => x + y, 0) / first.length : 0;
    deltas.sort((x, y) => x - y);
    return { daily: avg >= 20 * 3600, period: deltas[deltas.length >> 1] || 86400 };
  }

  dateBtn.addEventListener('click', () => {
    const full = dataApi() ? dataApi().full() : [];
    if (full.length < 2) return;
    const info = dataInfo(full);
    const fmt = info.daily ? isoDay : isoMin;
    dateInput.type = info.daily ? 'date' : 'datetime-local';
    dateInput.min = fmt(full[0].time);
    dateInput.max = fmt(full[full.length - 1].time);
    const ref = rpState === 'ready' ? Math.min(rpIdx + 1, full.length - 1) : full.length - 1;
    dateInput.value = fmt(full[ref].time);
    const r = dateBtn.getBoundingClientRect();
    dateInput.style.left = r.left + 'px';
    dateInput.style.top = r.bottom + 'px';
    try {
      if (typeof dateInput.showPicker === 'function') dateInput.showPicker();
      else { dateInput.focus(); dateInput.click(); }
    } catch (err) { dateInput.focus(); dateInput.click(); }
  });

  // Cari indeks candle pertama yang disembunyikan untuk waktu t (detik, UTC).
  function cutIndexFor(full, t, info) {
    const n = full.length;
    let idx;
    if (info.daily) {
      // Daily: candle pertama pada atau setelah tanggal itu (pencarian biner).
      let lo = 0, hi = n;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (full[mid].time >= t) hi = mid; else lo = mid + 1;
      }
      idx = lo;
    } else {
      // Intraday: candle yang sedang berjalan di waktu itu (buka <= t) ikut terpotong,
      // karena di waktu itu candle tersebut belum selesai.
      // Kalau waktunya jatuh di celah tanpa candle (akhir pekan/libur), pakai candle berikutnya.
      let lo = 0, hi = n; // hi = jumlah candle dengan buka <= t
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (full[mid].time <= t) lo = mid + 1; else hi = mid;
      }
      const last = lo - 1; // candle terakhir dengan buka <= t
      if (last < 0) idx = 0;
      else if (last + 1 < n && t >= full[last].time + info.period) idx = last + 1; // celah
      else idx = last;
    }
    return Math.max(1, Math.min(n - 1, idx)); // minimal 1 candle tetap tampil
  }

  dateInput.addEventListener('change', () => {
    const v = dateInput.value; // 'YYYY-MM-DD' atau 'YYYY-MM-DDTHH:MM'
    const full = dataApi() ? dataApi().full() : [];
    if (!v || full.length < 2 || !chartRef()) return;
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
    if (!m) return;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) / 1000;
    const idx = cutIndexFor(full, t, dataInfo(full));
    stopPlay();
    hideLine();
    rpIdx = idx - 1;
    rpState = 'ready';
    inReplay = true;
    setKeepView(full.slice(0, idx));
    follow();
    updateUI();
  });

  // ---- candle terakhir: keluar dari replay, semua candle tampil, chart ke candle terbaru ----
  const endBtn = document.getElementById('rp-end');
  endBtn.addEventListener('click', () => {
    if (!chartRef() || !dataApi()) return;
    rpExit(true);
    chartRef().timeScale().scrollToRealTime();
  });

  // Data baru (upload CSV / data contoh): replay di-reset, data penuh sudah tampil.
  window.addEventListener('pips:data-reload', () => rpExit(false));

  updateUI();
})();
