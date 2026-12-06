/* ================================================================
   TANDA JSON -> KOTAK TERKUNCI (v76)
   - Tombol #bt-json (toolbar mode Backtest) membuka pemilih file JSON. Isi JSON = penanda 1-2 candle (dibuat di luar website, mis. dari Python).
     Format: [ { "id": 1, "candle_1": {date:"2025.01.09", time:"19:00:00", open, high, low, close}, "candle_2": {...} }, ... ]
     candle_2 boleh kosong (= 1 candle). Diterima: daftar, satu objek, atau satu objek per baris (JSON Lines).
   - Website HANYA membungkus candle itu dengan kotak: kiri-kanan dari waktu candle_1..candle_2, atas = high tertinggi, bawah = low terendah,
     harga diambil dari candle di chart (bukan dari angka JSON), jadi kotak pasti pas.
   - Kotak TERKUNCI: tidak bisa dipilih/digeser/diubah. Digambar lewat primitive sendiri (BUKAN objek rectangle), jadi tidak ikut statistik Backtest,
     tidak ikut undo/redo, tidak ikut "Hapus semua gambar". Dihapus lewat dialog tombol ini. Upload ulang = mengganti, tidak menumpuk.
   - Pencocokan lewat WAKTU (date+time dianggap UTC, sama seperti CSV). OHLC di JSON dipakai sebagai penjaga: beda dengan CSV -> kotak ditandai (merah putus-putus)
     dan masuk daftar masalah. Waktu tidak ketemu di CSV -> kotak tidak dibuat, masuk daftar masalah. Pengguna yang memutuskan menyesuaikan CSV atau JSON.
   - Bar Replay: kotak baru muncul setelah candle terakhirnya tampil (tidak membocorkan candle ke depan).
   - Tersimpan di localStorage 'pipsJsonTanda' (data JSON saja, kotak dihitung ulang tiap data/CSV berubah).
   Cari kode "JT-n": JT-1 konfigurasi, JT-2 baca file, JT-3 cocokkan ke CSV, JT-4 gambar, JT-5 simpan/muat, JT-6 dialog, JT-7 upload & tombol.
================================================================ */
(function () {
  'use strict';
  const chart = window.pipsChart, ser = window.pipsSeries, D = window.pipsData;
  const $ = (id) => document.getElementById(id);
  const btn = $('bt-json'), input = $('jsonInput'), dlg = $('jt-dlg');
  if (!chart || !ser || !D || !btn || !input || !dlg) return;
  const candle = ser[0], lineS = ser[1], ts = chart.timeScale();

  /* ---------- JT-1: konfigurasi & state ---------- */
  const KEY = 'pipsJsonTanda', MAX_BYTES = 20 * 1024 * 1024;
  const TOL_POIN = 2;          // toleransi OHLC JSON vs CSV, dalam "poin" (1 pip = 10 poin; emas 2 desimal: 1 poin = 0.01). Naikkan kalau terlalu sering memberi peringatan
  const PAD = 3;               // jarak kotak dari ujung wick (piksel)
  const MAX_LIST = 60;         // maks baris masalah yang ditampilkan di dialog
  const MAX_LABEL = 80;        // label id hanya digambar kalau kotak terlihat <= sekian (supaya ringan)
  const RGB = { ok: '245,185,66', warn: '248,113,113' };   // amber = cocok, merah = OHLC beda dengan CSV
  const T0 = Date.now();
  let items = [], fileName = '';        // data dari JSON: { id, a:{t,o,h,l,c}, b:{...}|null }  (t = detik UTC)
  let boxes = [], probs = [], hints = [], maxSpan = 0;   // hasil pencocokan ke candle chart
  let lineMode = false;
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const fmtT = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() + '.' + pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate()) + ' ' + pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const toast = $('pips-toast'); let toastT = null;
  function say(msg, ms) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), ms || 2600);
  }

  /* ---------- JT-2: baca file ---------- */
  function parseTime(date, time) {   // "2025.01.09" + "19:00:00" -> detik UTC (atau null)
    const m = /^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})$/.exec(String(date == null ? '' : date).trim());
    const n = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(time == null ? '00:00:00' : time).trim());
    if (!m || !n) return null;
    const mo = +m[2], da = +m[3], h = +n[1], mi = +n[2], se = +(n[3] || 0);
    if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59 || se > 59) return null;
    const t = Date.UTC(+m[1], mo - 1, da, h, mi, se);
    return isFinite(t) ? Math.floor(t / 1000) : null;
  }
  function parseCandle(c) {   // OHLC boleh kosong/rusak (NaN = tidak diperiksa); waktu wajib
    if (!c || typeof c !== 'object') return null;
    const t = parseTime(c.date, c.time);
    if (t === null) return null;
    const r = { t: t };
    [['o', 'open'], ['h', 'high'], ['l', 'low'], ['c', 'close']].forEach((k) => {
      const v = c[k[1]];
      r[k[0]] = typeof v === 'number' ? v : (typeof v === 'string' && v.trim() !== '' ? parseFloat(v) : NaN);
      if (!isFinite(r[k[0]])) r[k[0]] = NaN;
    });
    return r;
  }
  function parseText(text) {   // -> { items, bad } atau { err }
    text = String(text).replace(/^\uFEFF/, '').trim();
    if (!text) return { err: 'File kosong' };
    let arr = null, bad = 0;
    try {
      const j = JSON.parse(text);
      arr = Array.isArray(j) ? j : (j && typeof j === 'object' ? [j] : null);
    } catch (e) {
      const rows = [];   // JSON Lines: satu objek per baris
      text.split(/\r?\n/).forEach((l) => { l = l.trim(); if (!l) return; try { rows.push(JSON.parse(l)); } catch (_) { bad++; } });
      if (rows.length) arr = rows;
    }
    if (!arr) return { err: 'Isi file bukan JSON yang valid' };
    const out = [];
    arr.forEach((x, k) => {
      if (!x || typeof x !== 'object') { bad++; return; }
      const a = parseCandle(x.candle_1);
      const hasB = x.candle_2 !== undefined && x.candle_2 !== null;
      const b = hasB ? parseCandle(x.candle_2) : null;
      if (!a || (hasB && !b)) { bad++; return; }
      out.push({ id: String(x.id === undefined || x.id === null ? (k + 1) : x.id), a: a, b: b });
    });
    if (!out.length) return { err: 'Tidak ada tanda valid (butuh candle_1 dengan date & time)' };
    return { items: out, bad: bad };
  }

  /* ---------- JT-3: cocokkan ke candle di chart ---------- */
  function find(d, t) {   // indeks candle dengan waktu t (biner), -1 kalau tidak ada
    let lo = 0, hi = d.length - 1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1, v = d[m].time;
      if (v === t) return m;
      if (v < t) lo = m + 1; else hi = m - 1;
    }
    return -1;
  }
  const KEYS = [['o', 'open'], ['h', 'high'], ['l', 'low'], ['c', 'close']];
  function beda(nama, j, c, tol, out) {
    KEYS.forEach((k) => { if (isFinite(j[k[0]]) && Math.abs(j[k[0]] - c[k[1]]) > tol) out.push(nama + ' ' + k[1] + ': JSON ' + j[k[0]] + ' \u00b7 CSV ' + c[k[1]]); });
  }
  function resolve() {
    boxes = []; probs = []; hints = []; maxSpan = 0;
    const d = D.full();
    if (!items.length || !d || !d.length) return;
    const C = window.pipsPositionCore, pip = (C && C.pipSize) ? C.pipSize() : 0.1, tol = TOL_POIN * pip / 10;
    const first = d[0].time, last = d[d.length - 1].time, miss = [];
    items.forEach((it) => {
      const iA = find(d, it.a.t), iB = it.b ? find(d, it.b.t) : iA, gone = [];
      if (iA < 0) gone.push(['candle_1', it.a.t]);
      if (it.b && iB < 0) gone.push(['candle_2', it.b.t]);
      if (gone.length) {
        miss.push(it);
        probs.push({ id: it.id, k: 'hilang', msg: gone.map((g) => g[0] + ' (' + fmtT(g[1]) + ') ' + (g[1] < first || g[1] > last ? 'di luar rentang CSV' : 'tidak ada di CSV')).join('; ') });
        return;
      }
      const diff = [];
      beda('candle_1', it.a, d[iA], tol, diff);
      if (it.b) beda('candle_2', it.b, d[iB], tol, diff);
      const i1 = Math.min(iA, iB), i2 = Math.max(iA, iB);
      let hi = -Infinity, lo = Infinity;
      for (let i = i1; i <= i2; i++) { if (d[i].high > hi) hi = d[i].high; if (d[i].low < lo) lo = d[i].low; }
      boxes.push({ id: it.id, i1: i1, i2: i2, hi: hi, lo: lo, w: diff.length > 0 });
      if (diff.length) probs.push({ id: it.id, k: 'ohlc', msg: diff.slice(0, 4).join('; ') + (diff.length > 4 ? ' \u2026' : '') });
    });
    boxes.sort((x, y) => x.i1 - y.i1);
    boxes.forEach((b) => { if (b.i2 - b.i1 > maxSpan) maxSpan = b.i2 - b.i1; });

    // petunjuk otomatis supaya penyebab "waktu tidak ketemu" lebih jelas
    if (miss.length) {
      const out = miss.filter((it) => it.a.t < first || it.a.t > last).length;
      if (out === miss.length) hints.push('Semua tanda yang hilang ada di luar rentang CSV (CSV: ' + fmtT(first) + ' \u2013 ' + fmtT(last) + ').');
      else if (out > 0) hints.push(out + ' tanda ada di luar rentang CSV (CSV: ' + fmtT(first) + ' \u2013 ' + fmtT(last) + ').');
      const smp = miss.filter((it) => it.a.t >= first && it.a.t <= last).slice(0, 40);
      if (smp.length >= 3) {
        let best = 0, bh = 0;
        for (let h = -14; h <= 14; h++) {
          if (!h) continue;
          let n = 0;
          smp.forEach((it) => { if (find(d, it.a.t + h * 3600) >= 0) n++; });
          if (n > best) { best = n; bh = h; }
        }
        if (best >= smp.length * 0.8) hints.push('Sepertinya waktu CSV = waktu JSON ' + (bh > 0 ? '+' : '\u2212') + Math.abs(bh) + ' jam (beda zona waktu broker?).');
      }
    }
  }

  /* ---------- JT-4: gambar di kanvas chart (primitive sendiri, lapisan di bawah candle) ---------- */
  function draw(sc) {
    if (!boxes.length) return;
    const vr = ts.getVisibleLogicalRange();
    if (!vr) return;
    const l0 = Math.round(vr.from), xa0 = ts.logicalToCoordinate(l0), xb0 = ts.logicalToCoordinate(l0 + 1);
    if (xa0 === null || xb0 === null) return;
    const sp = Math.abs(xb0 - xa0), half = sp / 2;
    if (!(sp > 0)) return;
    const c = sc.context, hr = sc.horizontalPixelRatio, vp = sc.verticalPixelRatio, W = sc.bitmapSize.width / hr;
    // cari kotak pertama yang mungkin terlihat (daftar urut menurut candle kiri)
    let lo = 0, hi = boxes.length;
    const from = vr.from - maxSpan - 2;
    while (lo < hi) { const m = (lo + hi) >> 1; if (boxes[m].i1 < from) lo = m + 1; else hi = m; }
    const vis = [];
    for (let k = lo; k < boxes.length; k++) {
      const b = boxes[k];
      if (b.i1 > vr.to + 2) break;
      if (b.i2 < vr.from - 2) continue;
      if (candle.dataByIndex(b.i2) == null) continue;   // Bar Replay: candle terakhir kotak belum muncul
      const xa = ts.logicalToCoordinate(b.i1), xb = ts.logicalToCoordinate(b.i2), yh = candle.priceToCoordinate(b.hi), yl = candle.priceToCoordinate(b.lo);
      if (xa === null || xb === null || yh === null || yl === null) continue;
      const x1 = xa - half, x2 = xb + half;
      if (x2 < 0 || x1 > W) continue;
      vis.push({ b: b, x1: x1, x2: x2, y1: Math.min(yh, yl) - PAD, y2: Math.max(yh, yl) + PAD });
    }
    if (!vis.length) return;
    const lw = Math.max(1, Math.round(1.25 * hr)), fs = Math.round(10 * vp), label = vis.length <= MAX_LABEL;
    c.save();
    c.lineWidth = lw; c.lineCap = 'butt';
    c.font = '600 ' + fs + 'px "Plus Jakarta Sans", -apple-system, sans-serif'; c.textBaseline = 'bottom';
    vis.forEach((v) => {
      const col = v.b.w ? RGB.warn : RGB.ok;
      const x = Math.round(v.x1 * hr), y = Math.round(v.y1 * vp), w = Math.round(v.x2 * hr) - x, h = Math.round(v.y2 * vp) - y;
      c.fillStyle = 'rgba(' + col + ',0.16)'; c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(' + col + ',0.9)'; c.setLineDash(v.b.w ? [Math.round(5 * hr), Math.round(3 * hr)] : []);
      c.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);
      if (label && w >= 26 * hr) {
        c.fillStyle = 'rgba(' + col + ',0.95)';
        if (y - fs - 2 * vp >= 0) c.fillText(v.b.id, x + 2 * hr, y - 2 * vp);
        else { c.textBaseline = 'top'; c.fillText(v.b.id, x + 3 * hr, y + 3 * vp); c.textBaseline = 'bottom'; }
      }
    });
    c.restore();
  }
  function makePrim(isLine) {
    const p = {
      attached(a) { p.req = a.requestUpdate; }, detached() {},
      updateAllViews() {},
      paneViews: () => isLine === lineMode ? [view] : []
    };
    const view = { zOrder: () => 'bottom', renderer: () => ({ draw(t) { t.useBitmapCoordinateSpace((sc) => draw(sc)); } }) };
    return p;
  }
  const p1 = makePrim(false), p2 = makePrim(true);
  candle.attachPrimitive(p1); lineS.attachPrimitive(p2);
  const req = () => { if (p1.req) p1.req(); if (p2.req) p2.req(); };
  const sel = $('chartTypeSel');
  if (sel) sel.addEventListener('change', (e) => { lineMode = e.target.value === 'line'; req(); });

  /* ---------- JT-5: simpan / muat (data JSON saja; kotak dihitung ulang) ---------- */
  const pk = (c) => [c.t, c.o, c.h, c.l, c.c];   // NaN tersimpan sebagai null
  function store() {
    try {
      if (!items.length) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ n: fileName, i: items.map((x) => [x.id, pk(x.a), x.b ? pk(x.b) : 0]) }));
      return true;
    } catch (e) { return false; }
  }
  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!o || !Array.isArray(o.i)) return;
      const n = (v) => (typeof v === 'number' && isFinite(v)) ? v : NaN;
      const mk = (a) => (Array.isArray(a) && typeof a[0] === 'number' && isFinite(a[0])) ? { t: a[0], o: n(a[1]), h: n(a[2]), l: n(a[3]), c: n(a[4]) } : null;
      items = o.i.map((r) => { const a = mk(r[1]); return a ? { id: String(r[0]), a: a, b: mk(r[2]) } : null; }).filter(Boolean);
      fileName = String(o.n || '');
    } catch (e) { items = []; }
  }

  /* ---------- JT-6: dialog laporan / kelola ---------- */
  let armT = null;
  const delBtn = $('jt-del');
  function disarm() { clearTimeout(armT); delBtn.classList.remove('arm'); delBtn.textContent = 'Hapus tanda'; }
  function renderDlg() {
    const nOk = boxes.filter((b) => !b.w).length;
    const nW = probs.filter((p) => p.k === 'ohlc').length, nM = probs.filter((p) => p.k === 'hilang').length;
    $('jt-sub').textContent = (fileName || 'file JSON') + ' \u00b7 ' + items.length + ' tanda';
    $('jt-chips').innerHTML = '<span class="jt-chip ok">' + nOk + ' cocok</span>' +
      (nW ? '<span class="jt-chip ohlc">' + nW + ' OHLC beda</span>' : '') +
      (nM ? '<span class="jt-chip hilang">' + nM + ' waktu tidak ketemu</span>' : '');
    $('jt-hint').innerHTML = hints.map((h) => '<div>' + esc(h) + '</div>').join('');
    let html = '';
    probs.slice(0, MAX_LIST).forEach((p) => {
      html += '<div class="jt-it"><span class="jt-id">#' + esc(p.id) + '</span><span class="jt-k ' + p.k + '">' + (p.k === 'ohlc' ? 'OHLC beda' : 'Waktu tidak ketemu') + '</span><div class="jt-msg">' + esc(p.msg) + '</div></div>';
    });
    if (probs.length > MAX_LIST) html += '<div class="jt-more">\u2026 dan ' + (probs.length - MAX_LIST) + ' lainnya</div>';
    if (!probs.length) html = '<div class="jt-okmsg">Semua tanda cocok dengan CSV.</div>';
    else if (nW) html += '<div class="jt-more">Kotak dengan OHLC beda digambar merah putus-putus di chart.</div>';
    $('jt-list').innerHTML = html;
    $('jt-list').scrollTop = 0;
    disarm();
  }
  const isOpen = () => !dlg.classList.contains('hidden');
  function openDlg() { renderDlg(); dlg.classList.remove('hidden'); try { $('jt-close').focus({ preventScroll: true }); } catch (e) {} }
  function closeDlg() { disarm(); dlg.classList.add('hidden'); }
  $('jt-close').addEventListener('click', closeDlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); closeDlg(); } }, true);
  $('jt-re').addEventListener('click', () => { try { input.value = ''; } catch (e) {} closeDlg(); });   // label -> pemilih file terbuka sendiri
  delBtn.addEventListener('click', () => {
    if (!delBtn.classList.contains('arm')) {   // ketuk dua kali supaya tidak terhapus tidak sengaja
      delBtn.classList.add('arm'); delBtn.textContent = 'Ketuk lagi untuk hapus';
      clearTimeout(armT); armT = setTimeout(disarm, 3000);
      return;
    }
    items = []; fileName = ''; resolve(); store(); sync(); req(); closeDlg();
    say('Tanda JSON dihapus');
  });

  /* ---------- JT-7: tombol, upload ---------- */
  function sync() {
    btn.classList.toggle('on', boxes.length > 0);
    btn.classList.toggle('warn', probs.length > 0);
    const t = items.length
      ? 'Tanda JSON: ' + boxes.length + ' kotak' + (probs.length ? ' \u00b7 ' + probs.length + ' bermasalah' : '') + ' \u2014 ketuk untuk kelola'
      : 'Unggah JSON tanda candle';
    btn.title = t; btn.setAttribute('aria-label', t);
  }
  btn.addEventListener('click', (e) => {
    if (items.length) { e.preventDefault(); openDlg(); }       // sudah ada tanda: buka dialog, bukan pemilih file
    else { try { input.value = ''; } catch (err) {} }
  });
  btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); btn.click(); } });

  function readText(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      const useBuf = typeof TextDecoder === 'function';
      fr.onerror = () => rej(fr.error || new Error('read'));
      fr.onload = () => {
        if (!useBuf) { res(String(fr.result)); return; }
        const buf = fr.result, u = new Uint8Array(buf);
        let enc = 'utf-8';
        if (u[0] === 0xFF && u[1] === 0xFE) enc = 'utf-16le';
        else if (u[0] === 0xFE && u[1] === 0xFF) enc = 'utf-16be';
        try { res(new TextDecoder(enc).decode(buf)); } catch (e) { res(new TextDecoder('utf-8').decode(buf)); }
      };
      if (useBuf) fr.readAsArrayBuffer(file); else fr.readAsText(file);
    });
  }
  let busy = false;
  function onFile(file) {
    if (busy) return;
    busy = true;
    const done = () => { busy = false; try { input.value = ''; } catch (e) {} };
    if (file.size > MAX_BYTES) { say('File terlalu besar (maks 20 MB)', 3600); done(); return; }
    readText(file).then((text) => {
      const r = parseText(text);
      if (r.err) { say(r.err, 3600); return; }
      items = r.items; fileName = file.name || '';
      resolve();
      const saved = store();
      sync(); req();
      if (probs.length || !boxes.length) { openDlg(); if (!saved) say('Tidak tersimpan di browser ini', 3600); return; }   // ada yang bertolakan: tampilkan laporannya langsung
      say(boxes.length + ' kotak dibuat' + (r.bad ? ' \u00b7 ' + r.bad + ' data rusak dilewati' : '') + (saved ? '' : ' \u00b7 tidak tersimpan di browser ini'), 3200);
    }).catch(() => { say('File tidak bisa dibaca', 3600); }).then(done, done);
  }
  const pick = () => { const f = input.files && input.files[0]; if (f) onFile(f); };
  input.addEventListener('change', pick);
  input.addEventListener('input', pick);   // sebagian browser Android hanya mengirim 'input'

  // CSV diganti / dihapus: kotak dihitung ulang dari data baru. Tanda di tombol selalu diperbarui; kabar lewat toast hanya kalau ada yang bermasalah
  // (ditunda supaya tidak tertimpa toast "CSV dimuat" dari js/09-csv.js; dilewati saat halaman baru dibuka karena CSV dipulihkan otomatis)
  window.addEventListener('pips:data-reload', () => {
    resolve(); sync(); req();
    if (items.length && probs.length && Date.now() - T0 > 4000) {
      setTimeout(() => say(probs.length + ' tanda tidak cocok dengan CSV baru \u2014 ketuk tombol JSON untuk detail', 4200), 3000);
    }
  });

  load(); resolve(); sync(); req();
})();
