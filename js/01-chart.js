(function () {
  // ---------- Data contoh (sama dengan Pips asli: Mulberry32 + GARCH, selalu sama) ----------
  function mulberry32(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function generateSampleCandles(count, seed) {
    const rand = mulberry32(seed);
    const randn = () => { let u = 0; while (u === 0) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); };
    const days = [];
    const d = new Date(); d.setUTCHours(0, 0, 0, 0);
    while (days.length < count) { d.setUTCDate(d.getUTCDate() - 1); const dow = d.getUTCDay(); if (dow !== 0 && dow !== 6) days.push(d.getTime()); }
    days.reverse();
    const r2 = v => Math.round(v * 100) / 100;
    let sigma2 = 0.0001, prevEps = 0, price = 2350;
    return days.map((day, i) => {
      sigma2 = 0.000002 + 0.08 * prevEps * prevEps + 0.9 * sigma2;
      const sigma = Math.sqrt(sigma2), eps = sigma * randn(); prevEps = eps;
      const drift = 0.0006 * Math.sin(i / 70) + 0.0002 * Math.sin(i / 23 + 1);
      const o = r2(price * (1 + 0.15 * sigma * randn())), c = r2(o * Math.exp(drift + eps));
      const h = r2(Math.max(o, c) + Math.abs(randn()) * sigma * 0.55 * o);
      const l = r2(Math.min(o, c) - Math.abs(randn()) * sigma * 0.55 * o);
      price = c;
      return { t: day, o, h: Math.max(h, o, c), l: Math.max(0.01, Math.min(l, o, c)), c };
    });
  }
  const sampleData = generateSampleCandles(900, 20260919).map(k => ({ time: Math.floor(k.t / 1000), open: k.o, high: k.h, low: k.l, close: k.c }));
  let data = sampleData;   // data yang sedang tampil (data contoh, atau CSV hasil upload lewat pipsData.load)

  // Tinggi app (sama dengan aslinya)
  function setAppHeight() {
    const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty('--app-height', h + 'px');
  }
  setAppHeight();
  window.addEventListener('resize', setAppHeight);
  window.addEventListener('orientationchange', setAppHeight);

  // ---------- Chart ----------
  const wrap = document.getElementById('chartWrap');
  const chart = LightweightCharts.createChart(document.getElementById('lwChart'), {
    layout: { background: { type: LightweightCharts.ColorType.Solid, color: 'rgba(0,0,0,0)' }, textColor: '#b4c0ba' },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    rightPriceScale: { borderColor: '#1b2622' },
    timeScale: { borderColor: '#1b2622', timeVisible: true, secondsVisible: false, rightOffset: 60 },
    crosshair: {
      mode: LightweightCharts.CrosshairMode.Normal,
      vertLine: { color: '#5f7a6e', labelBackgroundColor: '#0f5f47' },
      horzLine: { color: '#5f7a6e', labelBackgroundColor: '#0f5f47' }
    },
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true },
    handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    kineticScroll: { touch: true, mouse: false }
  });
  const series = chart.addSeries(LightweightCharts.CandlestickSeries, {
    upColor: '#4FA89A', downColor: '#C97B7B', borderVisible: false, wickUpColor: '#4FA89A', wickDownColor: '#C97B7B'
  });
  const lineSeries = chart.addSeries(LightweightCharts.LineSeries, { color: '#34d399', lineWidth: 2, visible: false });
  series.setData(data);
  lineSeries.setData(data.map(d => ({ time: d.time, value: d.close })));
  chart.timeScale().fitContent();
  chart.timeScale().applyOptions({ rightOffset: 60 });
  new ResizeObserver(() => {
    const r = wrap.getBoundingClientRect();
    chart.applyOptions({ width: r.width, height: r.height });
  }).observe(wrap);

  // ---------- Tipe chart ----------
  const S = (p) => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const candleIco = S('<path d="M9 5v4"/><rect width="4" height="6" x="7" y="9" rx="1"/><path d="M9 15v2"/><path d="M17 3v2"/><rect width="4" height="8" x="15" y="5" rx="1"/><path d="M17 13v3"/>');
  const icons = { candle: candleIco, hollow: candleIco, line: S('<polyline points="3 17 9 11 13 15 21 7"/>') };
  function applyChartType(type) {
    document.getElementById('chartTypeIconContainer').innerHTML = icons[type];
    if (type === 'line') {
      series.applyOptions({ visible: false });
      lineSeries.applyOptions({ visible: true });
      return;
    }
    lineSeries.applyOptions({ visible: false });
    series.applyOptions(type === 'hollow'
      ? { visible: true, upColor: 'transparent', borderVisible: true, borderUpColor: '#4FA89A', borderDownColor: '#C97B7B', wickUpColor: '#4FA89A' }
      : { visible: true, upColor: '#4FA89A', borderVisible: false, wickUpColor: '#4FA89A' });
  }
  document.getElementById('chartTypeSel').addEventListener('change', e => applyChartType(e.target.value));
  applyChartType('candle');

  // ---------- Bar tool objek ----------
  const toggleBtn = document.getElementById('bar-toggle-btn');
  toggleBtn.addEventListener('click', () => {
    toggleBtn.setAttribute('aria-expanded', String(document.body.classList.toggle('subbar-open')));
  });
  const tools = document.querySelectorAll('#sub-bar .tool-btn');
  tools.forEach(btn => btn.addEventListener('click', () => {
    const was = btn.classList.contains('selected');
    tools.forEach(b => { b.classList.remove('selected'); });
    if (!was) btn.classList.add('selected');
  }));

  // ---------- Jembatan ke bar replay (sama dengan app.js asli) ----------
  window.pipsChart = chart;
  window.pipsSeries = [series, lineSeries];
  const VIEW_BARS = 150;   // setelah data baru dimuat: tampilkan sekian candle terakhir (supaya data panjang tidak gepeng)
  window.pipsData = {
    full: () => data,
    set: (d) => { series.setData(d); lineSeries.setData(d.map(x => ({ time: x.time, value: x.close }))); window.dispatchEvent(new CustomEvent('pips:data-set', { detail: d })); },   // event: indikator (js/26-snr.js) ikut data yang sedang tampil
    push: (c) => { series.update(c); lineSeries.update({ time: c.time, value: c.close }); window.dispatchEvent(new CustomEvent('pips:data-push', { detail: c })); },
    sample: () => sampleData,
    // Ganti seluruh data (upload CSV / kembali ke data contoh). d = [{time(detik UTC), open, high, low, close}], urut naik, waktu unik.
    load: (d) => {
      data = d;
      series.setData(d);
      lineSeries.setData(d.map(x => ({ time: x.time, value: x.close })));
      const n = d.length, ts = chart.timeScale();
      if (n > VIEW_BARS) ts.setVisibleLogicalRange({ from: n - VIEW_BARS, to: n - 1 + 60 });
      else { ts.fitContent(); ts.applyOptions({ rightOffset: 60 }); }
      window.dispatchEvent(new Event('pips:data-reload'));   // bar replay ikut reset
    }
  };

    document.addEventListener('gesturestart',  (e) => e.preventDefault(), { passive: false });
    document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
    document.addEventListener('touchmove', (e) => {
        if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
        const now = Date.now();
        const inReplayBar = e.target && e.target.closest && e.target.closest('#replay-bar');
        if (now - lastTouchEnd <= 300 && !inReplayBar) e.preventDefault();
        lastTouchEnd = now;
    }, { passive: false });
})();