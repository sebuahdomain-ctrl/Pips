/* ================================================================
   UPLOAD CSV OHLC
   - Format fleksibel: pemisah , ; atau tab; nama kolom bebas huruf besar/kecil;
     tanggal bisa YYYY-MM-DD, ada jam, DD/MM/YYYY, YYYYMMDD, atau timestamp.
   - Baris rusak dilewati (muncul pesan "X baris dilewati").
   - Banyak CSV disimpan di browser (IndexedDB, satu daftar file + satu file aktif); kalau gagal, chart tetap pakai data contoh.
   - Time frame (M15, H1, D1, ...) dideteksi otomatis dari jarak waktu candle.
   Cari kode "CSV-n": CSV-1 parser, CSV-2 simpan, CSV-3 dialog, CSV-4 tombol, CSV-8 deteksi time frame.
================================================================ */
(function () {
  'use strict';

  /* ---------- CSV-1: Parser (murni, tidak menyentuh halaman) ---------- */
  const MAX_BYTES = 50 * 1024 * 1024;

  const norm = (s) => String(s).toLowerCase().replace(/[\s"'<>_\-.]/g, '');

  function splitLine(line, d) {
    if (line.indexOf('"') < 0) return line.split(d);
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === d && !q) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }

  function num(s, commaDelim) {
    s = String(s == null ? '' : s).replace(/\s/g, '');
    if (!s) return NaN;
    const c = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (c >= 0 && p >= 0) s = c > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (c >= 0) s = commaDelim ? s.replace(/,/g, '') : s.replace(',', '.');
    return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
  }

  // Hasil: detik UTC (angka bulat) atau null. Tanpa zona waktu = dianggap UTC (sama seperti seluruh app).
  function parseTime(s, pref) {
    s = String(s == null ? '' : s).trim();
    if (!s) return null;
    const mk = (y, mo, d, hh, mi, ss, tz) => {
      if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mi > 59 || ss > 59) return null;
      const ms = Date.UTC(y, mo - 1, d, hh, mi, ss);
      if (new Date(ms).getUTCDate() !== d) return null;   // mis. 31 Februari
      let t = Math.floor(ms / 1000);
      if (tz && !/^z$/i.test(tz)) {
        const m = tz.match(/^([+-])(\d{2}):?(\d{2})?$/);
        if (m) t -= (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + (+m[3] || 0)) * 60;
      }
      return t;
    };
    if (/^\d+(\.\d+)?$/.test(s)) {
      if (/^\d{8}$/.test(s)) { const t = mk(+s.slice(0, 4), +s.slice(4, 6), +s.slice(6, 8), 0, 0, 0); if (t !== null) return t; }
      const n = Number(s);
      if (n >= 1e11) return Math.floor(n / 1000);   // milidetik
      if (n >= 1e8) return Math.floor(n);           // detik
      return null;
    }
    const TZ = '\\s*(Z|[+-]\\d{2}(?::?\\d{2})?)?$';
    const HMS = '(?:[ T]+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?(?:[.,]\\d+)?)?';
    // CSV-7: bulan berupa nama (2-jan-2020, 02 Jan 2020, Jan 2, 2020); Inggris + Indonesia (mei, agu, okt, des)
    const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
    const mn = (x) => MON[String(x).slice(0, 3).toLowerCase()] || 0;
    let m = s.match(new RegExp('^(\\d{1,2})[-/. ]+([A-Za-z]{3,9})\\.?[-/. ,]+(\\d{4})' + HMS + TZ, 'i'));
    if (m && mn(m[2])) return mk(+m[3], mn(m[2]), +m[1], +m[4] || 0, +m[5] || 0, +m[6] || 0, m[7]);
    m = s.match(new RegExp('^([A-Za-z]{3,9})\\.?[-/. ]+(\\d{1,2}),?[-/. ]+(\\d{4})' + HMS + TZ, 'i'));
    if (m && mn(m[1])) return mk(+m[3], mn(m[1]), +m[2], +m[4] || 0, +m[5] || 0, +m[6] || 0, m[7]);
    m = s.match(new RegExp('^(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})' + HMS + TZ, 'i'));
    if (m) return mk(+m[1], +m[2], +m[3], +m[4] || 0, +m[5] || 0, +m[6] || 0, m[7]);
    m = s.match(new RegExp('^(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{4})' + HMS + TZ, 'i'));
    if (m) {
      let a = +m[1], b = +m[2], d = a, mo = b;
      if (b > 12 && a <= 12) { mo = a; d = b; }   // format bulan/hari/tahun
      else if (a <= 12 && b <= 12 && pref === 'mdy') { mo = a; d = b; }   // ambigu: ikut pola seluruh file (CSV-6)
      return mk(+m[3], mo, d, +m[4] || 0, +m[5] || 0, +m[6] || 0, m[7]);
    }
    return null;
  }

  const FIND = {
    time: ['datetime', 'timestamp', 'time', 'waktu', 'tanggalwaktu', 'gmttime', 'localtime', 'opentime'],
    date: ['date', 'tanggal'],
    open: ['open', 'o', 'openprice'],
    high: ['high', 'h', 'highprice'],
    low: ['low', 'l', 'lowprice'],
    close: ['close', 'c', 'closeprice', 'last']
  };
  function colIndex(names, list) {
    for (let i = 0; i < list.length; i++) { const k = names.indexOf(list[i]); if (k >= 0) return k; }
    return -1;
  }

  // Keluaran: { err: 'empty'|'cols'|'few'|'many', ... } atau { data, bad, total }
  function parse(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const lines = text.split(/\r\n|\n|\r/);
    let li = 0;
    while (li < lines.length && !lines[li].trim()) li++;
    if (li >= lines.length) return { err: 'empty' };

    // CSV-6: lewati baris judul (tanpa pemisah, mis. "XAUUSD Historical Data"), maks 10 baris
    const hasDelim = (x) => x.indexOf(';') >= 0 || x.indexOf('\t') >= 0 || x.indexOf(',') >= 0;
    for (let k = 0; k < 10 && li < lines.length - 1 && !hasDelim(lines[li]); k++) {
      li++;
      while (li < lines.length && !lines[li].trim()) li++;
    }
    if (li >= lines.length) return { err: 'empty' };

    const first = lines[li];
    let d = ';', best = first.split(';').length - 1;
    [['\t', first.split('\t').length - 1], [',', first.split(',').length - 1]].forEach(x => { if (x[1] > best) { d = x[0]; best = x[1]; } });
    if (best === 0) return { err: 'cols' };
    const commaDelim = d === ',';

    const names = splitLine(first, d).map(norm);
    let iT = colIndex(names, FIND.time), iD = colIndex(names, FIND.date);
    if (iT < 0) { iT = iD; iD = -1; }
    if (iD === iT) iD = -1;
    let iO = colIndex(names, FIND.open), iH = colIndex(names, FIND.high), iL = colIndex(names, FIND.low), iC = colIndex(names, FIND.close);
    let start = li + 1;
    if (iT < 0 || iO < 0 || iH < 0 || iL < 0 || iC < 0) {
      // tanpa judul kolom: anggap urutan waktu, open, high, low, close
      const c = splitLine(first, d);
      const ok = c.length >= 5 && parseTime(c[0]) !== null && [1, 2, 3, 4].every(k => !isNaN(num(c[k], commaDelim)));
      if (!ok) return { err: 'cols' };
      iT = 0; iD = -1; iO = 1; iH = 2; iL = 3; iC = 4; start = li;
    }

    // CSV-6: tentukan urutan tanggal dari seluruh file: angka pertama > 12 = hari/bulan, angka kedua > 12 = bulan/hari
    let pref = 'dmy';
    {
      let sawDmy = false, sawMdy = false;
      for (let i = start; i < lines.length && !(sawDmy && sawMdy); i++) {
        if (!lines[i].trim()) continue;
        const c = splitLine(lines[i], d);
        const m = String(c[iT] == null ? '' : c[iT]).trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d{4}/);
        if (!m) continue;
        if (+m[1] > 12 && +m[2] <= 12) sawDmy = true;
        else if (+m[2] > 12 && +m[1] <= 12) sawMdy = true;
      }
      if (sawMdy && !sawDmy) pref = 'mdy';
    }

    const rows = []; let bad = 0, total = 0;
    for (let i = start; i < lines.length; i++) {
      const ln = lines[i];
      if (!ln.trim()) continue;
      total++;
      const c = splitLine(ln, d);
      const ts = parseTime(iD >= 0 ? (c[iD] || '') + ' ' + (c[iT] || '') : c[iT], pref);
      const o = num(c[iO], commaDelim), h = num(c[iH], commaDelim), l = num(c[iL], commaDelim), cl = num(c[iC], commaDelim);
      if (ts === null || !(o > 0 && h > 0 && l > 0 && cl > 0) || h < l) { bad++; continue; }
      rows.push([ts, o, h, l, cl]);
    }
    rows.sort((a, b) => a[0] - b[0]);
    const data = []; let dup = 0;
    rows.forEach(r => {
      const last = data[data.length - 1];
      const k = { time: r[0], open: r[1], high: r[2], low: r[3], close: r[4] };
      if (last && last.time === k.time) { data[data.length - 1] = k; dup++; }   // waktu kembar: pakai yang terakhir
      else data.push(k);
    });
    if (data.length < 2) return { err: 'few', bad, total };
    if (bad > rows.length) return { err: 'many', bad, total };   // baris rusak lebih banyak dari baris benar
    return { data, bad: bad + dup, total };
  }

  /* ---------- CSV-8: Deteksi time frame dari jarak waktu candle (murni) ---------- */
  // sec = jarak tipikal antar candle (median, detik). Label gaya MT5: M1 M5 M15 M30 M90..., H1 H4..., D1, W1, MN1.
  // Median dipakai supaya akhir pekan / libur (celah besar yang jarang) tidak mengubah hasil.
  const TF_UNITS = [['W', 604800], ['D', 86400], ['H', 3600], ['M', 60]];
  function labelOf(sec) {
    if (!(sec > 0)) return '?';
    if (sec >= 28 * 86400 && sec <= 31 * 86400) return 'MN1';
    for (let i = 0; i < TF_UNITS.length; i++) {
      const u = TF_UNITS[i][1], k = Math.round(sec / u);
      if (k >= 1 && Math.abs(sec - k * u) <= 0.05 * k * u) return TF_UNITS[i][0] + k;   // harus dekat kelipatan bulat unitnya
    }
    return Math.round(sec) + 's';
  }
  function detectTf(data) {
    const n = data ? data.length : 0;
    if (n < 2) return { sec: 0, label: '?' };
    const g = new Float64Array(n - 1);
    for (let i = 1; i < n; i++) g[i - 1] = data[i].time - data[i - 1].time;
    g.sort();
    const sec = g[g.length >> 1];
    return { sec, label: labelOf(sec) };
  }

  // jembatan untuk pengujian
  window.pipsCsv = { parse, parseTime, detectTf, labelOf };

  const D = window.pipsData, T = window.pipsTools;
  const input = document.getElementById('csvInput');
  const upBtn = document.getElementById('btn-upload-csv');
  const clrBtn = document.getElementById('clearCsvBtn');
  if (!D || !input || !upBtn || !clrBtn) return;

  /* ---------- Toast ---------- */
  const toast = document.getElementById('pips-toast');
  let toastT = null;
  function say(msg, ms) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), ms || 2800);
  }
  const fmtInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  /* ---------- CSV-2: Simpan di browser (IndexedDB) ---------- */
  // Satu database 'pips-data' / toko 'kv' (sama seperti sebelumnya). Kunci:
  //   'csv'      = format LAMA (satu file); dimigrasi otomatis jadi satu entri daftar, lalu dihapus
  //   'index'    = daftar info file [{id, name, tf, sec, auto, n, from, to, saved}] (auto=1: label TF dari deteksi, 0: diubah pengguna)
  //   'active'   = id file yang sedang dipakai chart
  //   'f:<id>'   = isi file {name, n, buf(Float64Array), saved}
  const DB = 'pips-data', ST = 'kv', K_OLD = 'csv', K_IDX = 'index', K_ACT = 'active', K_F = 'f:';
  function openDb() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) { rej(new Error('no-idb')); return; }
      let r;
      try { r = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => { try { r.result.createObjectStore(ST); } catch (e) {} };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error || new Error('open'));
      r.onblocked = () => rej(new Error('blocked'));
    });
  }
  function dbOp(mode, fn) {
    return openDb().then(db => new Promise((res, rej) => {
      let req;
      try {
        const tx = db.transaction(ST, mode);
        req = fn(tx.objectStore(ST));
        tx.oncomplete = () => { db.close(); res(req ? req.result : undefined); };
        tx.onerror = tx.onabort = () => { db.close(); rej(tx.error || new Error('tx')); };
      } catch (e) { try { db.close(); } catch (e2) {} rej(e); }
    }));
  }
  const dbGet = (k) => dbOp('readonly', s => s.get(k));
  const dbPut = (k, v) => dbOp('readwrite', s => s.put(v, k));
  const dbDel = (k) => dbOp('readwrite', s => s.delete(k));

  function pack(data, name) {
    const buf = new Float64Array(data.length * 5);
    data.forEach((k, i) => { buf[i * 5] = k.time; buf[i * 5 + 1] = k.open; buf[i * 5 + 2] = k.high; buf[i * 5 + 3] = k.low; buf[i * 5 + 4] = k.close; });
    return { name: name || '', n: data.length, buf, saved: Date.now() };
  }
  function unpack(rec) {
    if (!rec || !rec.buf || !(rec.n >= 2) || rec.buf.length !== rec.n * 5) return null;
    const b = rec.buf, out = [];
    for (let i = 0; i < rec.n; i++) {
      const k = { time: b[i * 5], open: b[i * 5 + 1], high: b[i * 5 + 2], low: b[i * 5 + 3], close: b[i * 5 + 4] };
      if (![k.time, k.open, k.high, k.low, k.close].every(isFinite)) return null;
      if (i && k.time <= out[i - 1].time) return null;
      out.push(k);
    }
    return out;
  }

  /* ---------- CSV-9: Banyak file (daftar + file aktif) ---------- */
  // Daftar & id aktif disimpan di memori (files, activeId) dan hanya diubah SETELAH transaksi IndexedDB berhasil.
  // Tiap perubahan = satu transaksi, jadi daftar dan isi file tidak pernah setengah-setengah.
  let files = [], activeId = null;
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const okMeta = (m) => m && typeof m.id === 'string' && m.id && typeof m.name === 'string' && m.n >= 2;
  const copyMeta = (m) => Object.assign({}, m);
  const latestId = (list) => list.reduce((b, m) => (!b || (m.saved || 0) >= (b.saved || 0) ? m : b), null);

  function metaOf(id, data, name) {
    const tf = detectTf(data);
    return { id, name: String(name || '').slice(0, 80), tf: tf.label, sec: tf.sec, auto: 1, n: data.length, from: data[0].time, to: data[data.length - 1].time, saved: Date.now() };
  }

  // Tambah file dan jadikan aktif. Nama sama (tanpa beda huruf besar/kecil) = menimpa entri lama (label TF buatan pengguna dipertahankan).
  function fileAdd(data, name) {
    const prev = name ? files.find(f => f.name.toLowerCase() === String(name).slice(0, 80).toLowerCase()) : null;
    const id = prev ? prev.id : newId();
    const m = metaOf(id, data, name);
    if (prev && !prev.auto) { m.tf = prev.tf; m.auto = 0; }
    const list = prev ? files.map(f => (f.id === id ? m : f)) : files.concat([m]);
    return dbOp('readwrite', s => { s.put(pack(data, name), K_F + id); s.put(list, K_IDX); return s.put(id, K_ACT); })
      .then(() => { files = list; activeId = id; return copyMeta(m); });
  }

  function fileRemove(id) {
    if (!files.some(f => f.id === id)) return Promise.resolve(false);
    const list = files.filter(f => f.id !== id);
    const nextAct = id === activeId ? (latestId(list) || {}).id || null : activeId;
    return dbOp('readwrite', s => {
      s.delete(K_F + id); s.put(list, K_IDX);
      return nextAct ? s.put(nextAct, K_ACT) : s.delete(K_ACT);
    }).then(() => { files = list; activeId = nextAct; return true; });
  }

  function fileUpdate(id, fn) {
    if (!files.some(f => f.id === id)) return Promise.resolve(null);
    const list = files.map(f => { if (f.id !== id) return f; const m = copyMeta(f); fn(m); return m; });
    return dbPut(K_IDX, list).then(() => { files = list; return copyMeta(list.find(f => f.id === id)); });
  }
  const fileRename = (id, name) => fileUpdate(id, m => { m.name = String(name || '').trim().slice(0, 80) || m.name; });
  // label kosong = kembali ke hasil deteksi otomatis
  const fileSetTf = (id, label) => {
    const t = String(label || '').trim().slice(0, 12);
    return fileUpdate(id, m => { if (t) { m.tf = t; m.auto = 0; } else { m.tf = labelOf(m.sec); m.auto = 1; } });
  };
  const fileSetActive = (id) => (files.some(f => f.id === id) ? dbPut(K_ACT, id).then(() => { activeId = id; return true; }) : Promise.resolve(false));
  const fileData = (id) => dbGet(K_F + id).then(unpack);

  // Baca daftar saat halaman dibuka. Kalau belum ada daftar tapi ada data format lama ('csv') -> pindahkan jadi satu entri (satu transaksi; gagal = data lama utuh).
  function loadIndex() {
    return Promise.all([dbGet(K_IDX), dbGet(K_ACT), dbGet(K_OLD)]).then(res => {
      const idx = res[0], act = res[1], old = res[2];
      if (Array.isArray(idx)) {
        files = idx.filter(okMeta);
        activeId = files.some(f => f.id === act) ? act : ((latestId(files) || {}).id || null);
        return;
      }
      if (!old) return;
      const data = unpack(old);
      if (!data) return dbDel(K_OLD).catch(() => {});   // data lama rusak: buang
      const id = newId(), m = metaOf(id, data, old.name);
      if (old.saved) m.saved = old.saved;
      return dbOp('readwrite', s => { s.put(old, K_F + id); s.put([m], K_IDX); s.put(id, K_ACT); return s.delete(K_OLD); })
        .then(() => { files = [m]; activeId = id; });
    });
  }

  // Pulihkan file aktif ke chart. Isi rusak -> entri itu dibuang, coba file lain; tidak ada -> data contoh.
  function restore() {
    if (!activeId) return Promise.resolve();
    const id = activeId;
    return fileData(id).then(data => {
      if (data) { D.load(data); hasCsv = true; return; }
      return fileRemove(id).then(restore);
    });
  }

  // Jembatan untuk bagian lain (halaman Kelola Data, tombol TF) dan pengujian
  const pipsFiles = window.pipsFiles = {
    ready: null,
    list: () => files.map(copyMeta),
    activeId: () => activeId,
    data: fileData,
    setActive: fileSetActive,
    remove: fileRemove,
    rename: fileRename,
    setTf: fileSetTf,
    tf: () => tfNow()   // time frame data yang sedang tampil (mis. 'H4')
  };

  /* ---------- CSV-3: Dialog "Hapus semua kotak?" ---------- */
  let ask = null;
  function buildAsk() {
    ask = document.createElement('div');
    ask.id = 'csv-ask';
    ask.className = 'hidden';
    ask.setAttribute('role', 'dialog');
    ask.setAttribute('aria-modal', 'true');
    ask.setAttribute('aria-labelledby', 'csv-ask-t');
    ask.innerHTML = '<div class="csv-card"><h3 id="csv-ask-t">Hapus semua kotak?</h3><p id="csv-ask-p"></p>' +
      '<div class="csv-btns"><button type="button" data-a="no">Tidak</button><button type="button" data-a="mid" class="hidden"></button><button type="button" data-a="yes" class="pri">Ya</button></div></div>';
    document.body.appendChild(ask);
  }
  // Tampilkan dialog. Hasil: 'yes', 'no', atau 'cancel' (tombol ESC)
  // midLabel (opsional) = tombol ketiga di tengah (hasil 'mid'); kalau ada, tombol ditumpuk ke bawah
  function showAsk(title, text, noLabel, yesLabel, midLabel) {
    if (!ask) buildAsk();
    ask.querySelector('#csv-ask-t').textContent = title;
    ask.querySelector('#csv-ask-p').textContent = text;
    ask.querySelector('button[data-a="no"]').textContent = noLabel;
    ask.querySelector('button[data-a="yes"]').textContent = yesLabel;
    const midBtn = ask.querySelector('button[data-a="mid"]');
    midBtn.textContent = midLabel || '';
    midBtn.classList.toggle('hidden', !midLabel);
    ask.classList.toggle('tiga', !!midLabel);
    ask.classList.remove('hidden');
    return new Promise(res => {
      const done = (v) => {
        ask.classList.add('hidden');
        ask.removeEventListener('click', onClick);
        document.removeEventListener('keydown', onKey, true);
        res(v);
      };
      const onClick = (e) => { const b = e.target.closest && e.target.closest('button[data-a]'); if (b) done(b.getAttribute('data-a')); };
      const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); done('cancel'); } };
      ask.addEventListener('click', onClick);
      document.addEventListener('keydown', onKey, true);
      const pri = ask.querySelector('.pri'); if (pri) pri.focus();
    });
  }
  // Hasil: 'yes' (hapus kotak), 'no' (kotak dibiarkan), 'cancel' (batalkan seluruh proses; tombol ESC)
  function confirmRects() {
    const n = (T && T.count ? T.count() : 0) + (window.pipsPosition && window.pipsPosition.count ? window.pipsPosition.count() : 0);
    if (!n) return Promise.resolve('no');
    return showAsk('Hapus semua kotak?',
      'Ada ' + fmtInt(n) + ' kotak di chart. Kalau data diganti, posisinya bisa melenceng.', 'Tidak', 'Ya');
  }

  /* ---------- CSV-5: Mulai ulang (hapus semua data tersimpan di browser) ---------- */
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(res => setTimeout(res, ms))]);
  }
  function wipeIdb() {
    const del = (name) => new Promise(res => {
      try {
        const r = indexedDB.deleteDatabase(name);
        r.onsuccess = r.onerror = r.onblocked = () => res();
      } catch (e) { res(); }
    });
    if (!window.indexedDB) return Promise.resolve();
    const list = (indexedDB.databases ? indexedDB.databases().catch(() => []) : Promise.resolve([]));
    return list.then(dbs => {
      const names = (dbs || []).map(d => d && d.name).filter(Boolean);
      if (names.indexOf(DB) < 0) names.push(DB);
      return Promise.all(names.map(del));
    });
  }
  function wipeAll() {
    try { localStorage.clear(); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    const jobs = [wipeIdb().catch(() => {})];
    try { if (window.caches && caches.keys) jobs.push(caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))).catch(() => {})); } catch (e) {}
    try { if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) jobs.push(navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).catch(() => {})); } catch (e) {}
    return withTimeout(Promise.all(jobs), 2500);
  }

  /* ---------- CSV-4: Tombol Upload & Hapus ---------- */
  let busy = true, hasCsv = false;   // busy = true selama data tersimpan sedang dipulihkan

  function applyData(data, wipe) {
    if (T && T.prepareReplayPick) T.prepareReplayPick();   // matikan tool/pilihan yang sedang aktif
    if (wipe && T && T.clearAll) T.clearAll();
    if (wipe && window.pipsPosition && window.pipsPosition.clearAll) window.pipsPosition.clearAll();   // posisi (Long/Short) ikut dihapus
    D.load(data);
  }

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

  const ERR = {
    empty: () => 'File kosong',
    cols: () => 'Kolom time, open, high, low, close tidak ditemukan',
    few: () => 'Data valid kurang dari 2 baris',
    many: (r) => 'Terlalu banyak baris rusak (' + fmtInt(r.bad) + ' dari ' + fmtInt(r.total) + ')'
  };

  // Banyak file sekaligus: dibaca satu per satu; yang gagal dilewati (dilaporkan), yang berhasil disimpan semua.
  // File terakhir yang berhasil jadi yang tampil di chart. Dialog "Hapus semua kotak?" cukup ditanya sekali.
  function onFiles(list) {
    if (busy || !list.length) return;
    busy = true;
    const finish = () => { busy = false; try { input.value = ''; } catch (e) {} };
    const ok = [], fail = [];
    list.reduce((p, file) => p.then(() => {
      if (file.size > MAX_BYTES) { fail.push(file.name + ': terlalu besar (maks 50 MB)'); return; }
      return readText(file).then(text => {
        const r = parse(text);
        if (r.err) fail.push(file.name + ': ' + ERR[r.err](r)); else ok.push({ file, r });
      }, () => { fail.push(file.name + ': tidak bisa dibaca'); });
    }), Promise.resolve()).then(() => {
      if (!ok.length) { say(list.length === 1 ? fail[0].replace(/^.*?: /, '') : 'Semua file gagal dimuat (' + fail.length + ')', 3600); return; }
      return confirmRects().then(choice => {
        if (choice === 'cancel') return;
        const last = ok[ok.length - 1];
        applyData(last.r.data, choice === 'yes');
        hasCsv = true;
        let saved = true;
        return ok.reduce((p, it) => p.then(() => fileAdd(it.r.data, it.file.name).then(m => { if (!m) saved = false; }, () => { saved = false; })), Promise.resolve()).then(() => {
          tfRender(); pgDone();
          const tf = detectTf(last.r.data).label, bad = last.r.bad;
          let msg;
          if (ok.length === 1) msg = 'CSV dimuat: ' + fmtInt(last.r.data.length) + ' candle \u00b7 ' + tf + (bad ? ' \u00b7 ' + fmtInt(bad) + ' baris dilewati' : '');
          else msg = ok.length + ' CSV dimuat \u00b7 tampil: ' + last.file.name + ' (' + tf + ')';
          if (fail.length) msg += ' \u00b7 ' + fail.length + ' file gagal';
          if (!saved) msg += ' \u00b7 tidak tersimpan di browser ini';
          say(msg, bad || fail.length || !saved ? 4200 : 2800);
        });
      });
    }).catch(() => { say('File tidak bisa dibaca', 3600); }).then(finish, finish);
  }

  const pick = () => { const l = input.files ? Array.prototype.slice.call(input.files) : []; if (l.length) onFiles(l); };
  input.addEventListener('change', pick);
  input.addEventListener('input', pick);       // sebagian browser Android hanya mengirim 'input'
  upBtn.addEventListener('click', (e) => {
    if (files.length && !busy) { e.preventDefault(); pgOpen(); return; }   // sudah ada file: buka daftar CSV (upload pertama tetap langsung pilih file)
    try { input.value = ''; } catch (er) {}
  });   // pilih file yang sama dua kali tetap terbaca
  upBtn.setAttribute('role', 'button');
  upBtn.setAttribute('tabindex', '0');
  upBtn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (files.length && !busy) pgOpen(); else input.click(); } });

  // Hapus semua gambar (kotak + posisi) saja: data CSV & pengaturan tetap. Bisa di-undo (satu langkah riwayat).
  function hapusGambar() {
    const nr = T && T.count ? T.count() : 0, np = window.pipsPosition && window.pipsPosition.count ? window.pipsPosition.count() : 0, nh = window.pipsHLine && window.pipsHLine.count ? window.pipsHLine.count() : 0;
    if (!nr && !np && !nh) { say('Tidak ada gambar di chart', 2200); return; }
    if (T && T.prepareReplayPick) T.prepareReplayPick();
    if (T && T.clearDrawings) T.clearDrawings();
    if (window.pipsPosition && window.pipsPosition.clearDrawings) window.pipsPosition.clearDrawings();
    if (window.pipsHLine && window.pipsHLine.clearDrawings) window.pipsHLine.clearDrawings();
    if (window.pipsHistory) window.pipsHistory.record();
    say(fmtInt(nr + np + nh) + ' gambar dihapus', 2400);
  }

  clrBtn.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    showAsk('Hapus apa?',
      '"Hapus semua gambar" cuma menghapus kotak & posisi di chart (data CSV dan pengaturan tetap, bisa di-undo). "Mulai ulang" menghapus SEMUANYA di browser: data CSV, gambar, pengaturan, lalu halaman dimuat ulang.',
      'Batal', 'Mulai ulang', 'Hapus semua gambar').then(choice => {
      if (choice === 'mid') { busy = false; hapusGambar(); return; }
      if (choice !== 'yes') { busy = false; return; }
      say('Memulai ulang\u2026', 3000);
      return wipeAll().then(() => { location.reload(); });
    }).catch(() => { busy = false; });
  });

  /* ---------- CSV-10: Tombol time frame di bar atas ---------- */
  // Label = time frame data yang sedang tampil (dideteksi dari jarak candle; label buatan pengguna di daftar file dipakai kalau cocok).
  // Menu pilihan hanya ada kalau file tersimpan punya lebih dari 1 time frame berbeda. Satu TF = satu pilihan (file terbaru).
  const tfBtn = document.getElementById('tfBtn');
  let tfPop = null;

  function tfNow() {
    const full = D.full ? D.full() : null;
    if (!full || full.length < 2) return '?';
    const m = files.find(f => f.id === activeId);
    if (m && m.n === full.length && m.from === full[0].time) return m.tf;
    return detectTf(full).label;
  }
  function tfOptions() {
    const by = {};
    files.forEach(f => { if (!by[f.tf] || (f.saved || 0) >= (by[f.tf].saved || 0)) by[f.tf] = f; });
    return Object.keys(by).map(k => by[k]).sort((a, b) => (a.sec || 0) - (b.sec || 0));
  }
  function tfClose() {
    if (tfPop) tfPop.classList.add('hidden');
    if (tfBtn) tfBtn.classList.remove('open');
  }
  function tfRender() {
    if (!tfBtn) return;
    const multi = tfOptions().length > 1;
    tfBtn.textContent = tfNow();
    tfBtn.classList.toggle('multi', multi);
    if (multi) tfBtn.setAttribute('aria-haspopup', 'listbox'); else { tfBtn.removeAttribute('aria-haspopup'); tfClose(); }
  }
  function tfPick(m) {
    tfClose();
    if (busy || !m) return;
    if (m.id === activeId && tfNow() === m.tf) return;
    busy = true;
    fileData(m.id).then(data => {
      if (!data) { say('Data ' + m.tf + ' rusak', 3200); return fileRemove(m.id); }
      applyData(data, false);   // gambar (kotak/posisi/garis) dibiarkan
      hasCsv = true;
      return fileSetActive(m.id).then(() => say('Time frame ' + m.tf, 1800));
    }).catch(() => { say('Gagal pindah time frame', 3200); }).then(() => { busy = false; tfRender(); });
  }
  function tfOpen() {
    const opts = tfOptions();
    if (opts.length < 2) return;
    if (!tfPop) { tfPop = document.createElement('div'); tfPop.id = 'tf-pop'; tfPop.setAttribute('role', 'listbox'); document.body.appendChild(tfPop); }
    const cur = tfNow();
    tfPop.innerHTML = '';
    opts.forEach(m => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'option');
      const on = m.tf === cur;
      b.className = on ? 'on' : ''; b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.innerHTML = '<span></span>' + (on ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : '');
      b.firstChild.textContent = m.tf;
      b.addEventListener('click', () => tfPick(m));
      tfPop.appendChild(b);
    });
    tfPop.classList.remove('hidden');
    const r = tfBtn.getBoundingClientRect(), w = tfPop.offsetWidth;
    tfPop.style.top = Math.round(r.bottom + 6) + 'px';
    tfPop.style.left = Math.round(Math.max(6, Math.min(r.left, window.innerWidth - w - 6))) + 'px';
    tfBtn.classList.add('open');
  }
  if (tfBtn) {
    tfBtn.addEventListener('click', () => { if (tfBtn.classList.contains('open')) tfClose(); else tfOpen(); });
    document.addEventListener('pointerdown', (e) => {
      if (!tfBtn.classList.contains('open')) return;
      if (tfBtn.contains(e.target) || (tfPop && tfPop.contains(e.target))) return;
      tfClose();
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tfBtn.classList.contains('open')) tfClose(); });
    window.addEventListener('resize', tfClose);
    window.addEventListener('pips:data-reload', tfRender);   // data apa pun yang tampil: label ikut berubah
    tfRender();
  }


  /* ---------- CSV-11: Halaman daftar file CSV (muncul saat tombol upload ditekan dan sudah ada file) ---------- */
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const fmtMon = (sec) => { const d = new Date(sec * 1000); return BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  const SVG = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>'
  };
  let pg = null;
  const pgIsOpen = () => !!pg && !pg.classList.contains('hidden');
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function sheetClose() { if (pg) pg.querySelector('.cp-sheet').classList.add('hidden'); }
  function sheetOpen(title, build) {
    const sh = pg.querySelector('.cp-sheet'), card = mk('div', 'cp-card');
    sh.innerHTML = '';
    card.appendChild(mk('h3', '', title));
    build(card);
    sh.appendChild(card);
    sh.classList.remove('hidden');
  }
  const sheetBtn = (card, txt, cls, fn) => { const b = mk('button', cls || '', txt); b.type = 'button'; b.addEventListener('click', fn); card.appendChild(b); return b; };

  function sheetInput(title, val, ph, onOk) {
    sheetOpen(title, card => {
      const inp = mk('input'); inp.type = 'text'; inp.value = val || ''; inp.placeholder = ph || ''; inp.maxLength = 80;
      inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false;
      card.appendChild(inp);
      const row = mk('div', 'cp-row2');
      sheetBtn(row, 'Batal', '', sheetClose);
      sheetBtn(row, 'Simpan', 'pri', () => onOk(inp.value));
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); onOk(inp.value); } });
      card.appendChild(row);
      setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) {} }, 30);
    });
  }

  function pgDelete(m) {
    const wasAct = m.id === activeId;
    busy = true;
    fileRemove(m.id).then(() => {
      if (!wasAct) return;
      if (!activeId) { applyData(D.sample(), false); hasCsv = false; return; }   // daftar kosong: kembali ke data contoh
      return fileData(activeId).then(d => { if (d) { applyData(d, false); hasCsv = true; } });
    }).catch(() => { say('Gagal menghapus file', 3200); }).then(() => {
      busy = false; sheetClose(); tfRender();
      if (!files.length) pgClose(); else pgRender();
    });
  }

  function pgMenu(m) {
    sheetOpen(m.name, card => {
      sheetBtn(card, 'Ubah nama', '', () => sheetInput('Ubah nama', m.name, 'Nama file', v => {
        fileRename(m.id, v).then(() => { sheetClose(); pgRender(); }).catch(() => say('Gagal mengubah nama', 3000));
      }));
      sheetBtn(card, 'Ubah label time frame', '', () => sheetInput('Label time frame', m.tf, 'mis. H4 (kosong = otomatis)', v => {
        fileSetTf(m.id, v).then(() => { sheetClose(); tfRender(); pgRender(); }).catch(() => say('Gagal mengubah label', 3000));
      }));
      sheetBtn(card, 'Hapus', 'danger', () => sheetOpen('Hapus ' + m.name + '?', c2 => {
        sheetBtn(c2, 'Hapus', 'danger', () => pgDelete(m));
        sheetBtn(c2, 'Batal', '', sheetClose);
      }));
      sheetBtn(card, 'Batal', '', sheetClose);
    });
  }

  function pgSelect(m) {
    if (busy) return;
    pgClose();
    tfPick(m);   // tampilkan file ini di chart (gambar dibiarkan)
  }

  function pgRender() {
    if (!pg) return;
    const list = pg.querySelector('.cp-list');
    list.innerHTML = '';
    pg.querySelector('.cp-count').textContent = files.length + ' file';
    const rows = files.slice().sort((a, b) => (a.sec || 0) - (b.sec || 0) || String(a.name).localeCompare(String(b.name)));   // urut time frame kecil ke besar; file terpilih tidak pindah
    rows.forEach(m => {
      const on = m.id === activeId;
      const r = mk('div', 'cp-item' + (on ? ' on' : ''));
      const main = mk('button', 'cp-main'); main.type = 'button';
      const ic = mk('span', 'cp-ic'); ic.innerHTML = SVG.file;
      const mid = mk('span', 'cp-mid');
      mid.appendChild(mk('span', 'cp-nm', m.name));
      mid.appendChild(mk('span', 'cp-sub', (on ? 'Tampil sekarang \u00b7 ' : '') + fmtInt(m.n) + ' candle' + (on ? '' : ' \u00b7 ' + fmtMon(m.from) + ' - ' + fmtMon(m.to))));
      main.appendChild(ic); main.appendChild(mid);
      main.appendChild(mk('span', 'cp-tf', m.tf));
      if (on) { const ck = mk('span', 'cp-ck'); ck.innerHTML = SVG.ok; main.appendChild(ck); }
      main.addEventListener('click', () => pgSelect(m));
      const dots = mk('button', 'cp-dots'); dots.type = 'button'; dots.setAttribute('aria-label', 'Menu ' + m.name); dots.innerHTML = SVG.dots;
      dots.addEventListener('click', () => pgMenu(m));
      r.appendChild(main); r.appendChild(dots);
      list.appendChild(r);
    });
  }

  function buildPage() {
    pg = mk('div'); pg.id = 'csv-page'; pg.className = 'hidden';
    pg.setAttribute('role', 'dialog'); pg.setAttribute('aria-modal', 'true'); pg.setAttribute('aria-label', 'Data CSV');
    pg.innerHTML = '<div class="cp-head"><button type="button" class="cp-back" aria-label="Kembali"></button><h2>Data CSV</h2><span class="cp-count"></span></div>' +
      '<div class="cp-list"></div>' +
      '<div class="cp-foot"><button type="button" class="cp-add"></button><p>Sentuh file untuk menampilkannya di chart</p></div>' +
      '<div class="cp-sheet hidden"></div>';
    pg.querySelector('.cp-back').innerHTML = SVG.back;
    pg.querySelector('.cp-add').innerHTML = SVG.up + '<span>Unggah CSV baru</span>';
    pg.querySelector('.cp-back').addEventListener('click', pgClose);
    pg.querySelector('.cp-add').addEventListener('click', () => { if (busy) return; try { input.value = ''; } catch (e) {} input.click(); });
    pg.querySelector('.cp-sheet').addEventListener('click', (e) => { if (e.target === e.currentTarget) sheetClose(); });
    document.body.appendChild(pg);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !pgIsOpen()) return;
      const sh = pg.querySelector('.cp-sheet');
      if (!sh.classList.contains('hidden')) sheetClose(); else pgClose();
    });
  }
  function pgOpen() {
    if (!files.length) return;
    if (!pg) buildPage();
    tfClose(); sheetClose(); pgRender();
    pg.classList.remove('hidden');
  }
  function pgClose() { if (pg) { sheetClose(); pg.classList.add('hidden'); } }
  function pgDone() { if (pgIsOpen()) { pgClose(); } }

  // Buka halaman: pulihkan file aktif tersimpan (tanpa tanya). Gagal / rusak -> tetap data contoh.
  pipsFiles.ready = loadIndex().then(restore).catch(() => {}).then(() => { busy = false; tfRender(); });
})();
