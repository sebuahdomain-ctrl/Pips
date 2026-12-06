/* ================================================================
   STATISTIK POSISI — UNDUH DATA CSV (tombol "Unduh data CSV" di halaman Posisi)
   Alur: ketuk tombol -> dialog kecil minta nama Pair (selalu manual, boleh kosong) -> file CSV diunduh.
   Data = trade yang sama dengan halaman Posisi (17-statistik-hitung.js): hanya posisi Buy/Sell yang sudah kena TP/SL,
   tanggal masuk/keluar ikut proyeksi (garis putus-putus abu-abu), urutan = nomor trade (#1, #2, ...).

   Format PERSIS template-backtest.csv:
   - Pemisah titik koma (;), baris baru CRLF (termasuk setelah baris terakhir), tanpa BOM
   - Kolom: Pair;Action;Tanggal Entry;Tanggal Exit;Entry;TP;SL;Keterangan
   - Tanggal: d-Mon-yy, bulan bahasa Inggris, tanpa jam, UTC (contoh 2-Jan-15)
   - Harga: titik desimal, sebanyak desimal data chart (dibaca dari ukuran pip otomatis)
   - Action: Buy / Sell. Keterangan: TP atau SL (hasil posisi)
   - Pair: apa yang diketik di dialog, dijadikan huruf besar; titik koma / tanda kutip / baris baru dibuang
   Nama file: backtest-<PAIR>.csv (pair kosong: backtest.csv)
   Unduh: data URI octet-stream base64 lewat <a download> (v53; v52 pakai text/csv dan jadi .txt di Mint Browser; alamat blob: gagal di halaman file lokal). Dialog dibuat lewat JS (#csv-unduh), gaya di css/14-statistik-csv.css.
================================================================ */
(function () {
  'use strict';
  const H = window.pipsStatHitung;
  const wrap = document.getElementById('ps-wrap');
  if (!H || !wrap) return;

  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const HEADER = ['Pair', 'Action', 'Tanggal Entry', 'Tanggal Exit', 'Entry', 'TP', 'SL', 'Keterangan'];

  // detik UTC -> "2-Jan-15"
  function tgl(sec) {
    const d = new Date(sec * 1000);
    return d.getUTCDate() + '-' + BLN[d.getUTCMonth()] + '-' + String(d.getUTCFullYear() % 100).padStart(2, '0');
  }
  // jumlah desimal harga dari ukuran pip otomatis (1 pip = 10 poin; 2 desimal -> pip 0.1)
  function desimal() {
    const L = window.pipsPosition, p = L && L.autoPip ? L.autoPip() : 0;
    if (!(p > 0)) return 2;
    return Math.max(0, Math.min(8, Math.round(1 - Math.log10(p))));
  }
  const bersih = t => String(t || '').replace(/[;"\r\n]/g, '').trim().toUpperCase();

  // Fungsi murni (gampang diuji): trades + pair + jumlah desimal -> teks CSV
  function buatCsv(trades, pair, digits) {
    const p = bersih(pair);
    const baris = [HEADER.join(';')];
    trades.forEach(t => {
      baris.push([p, t.side === 'sell' ? 'Sell' : 'Buy', tgl(t.t), tgl(t.tx),
        t.entry.toFixed(digits), t.tp.toFixed(digits), t.sl.toFixed(digits), t.win ? 'TP' : 'SL'].join(';'));
    });
    return baris.join('\r\n') + '\r\n';
  }

  // ---------- unduh file, aman lintas browser ----------
  // v53: tipe data application/octet-stream + base64. Tipe "text/csv;charset=..." dibaca sebagian browser HP (mis. Mint/Xiaomi)
  // sebagai teks biasa, lalu nama file diganti jadi .txt. Octet-stream tidak punya padanan ekstensi, jadi nama .csv dipakai apa adanya.
  // Alamat blob: tetap dihindari untuk halaman file lokal (gagal "url tidak valid"); blob hanya untuk data sangat besar dari http(s).
  function b64(teks) {
    let bytes;
    if (window.TextEncoder) bytes = new TextEncoder().encode(teks);
    else { const b = unescape(encodeURIComponent(teks)); bytes = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i); }
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unduh(teks, nama) {
    const a = document.createElement('a');
    if ('download' in a) {
      let href, url = null;
      if (teks.length > 1000000 && /^https?:$/.test(location.protocol) && window.URL && URL.createObjectURL) {
        url = URL.createObjectURL(new Blob([teks], { type: 'application/octet-stream' }));
        href = url;
      } else href = 'data:application/octet-stream;base64,' + b64(teks);
      a.href = href; a.download = nama; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(() => { document.body.removeChild(a); if (url) URL.revokeObjectURL(url); }, 10000);
      return;
    }
    // cadangan 1: menu bagikan (HP yang tidak mendukung atribut download)
    try {
      const f = new File([teks], nama, { type: 'text/csv' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: nama }).catch(() => {}); return; }
    } catch (e) {}
    // cadangan 2: buka isi CSV di tab baru (bisa disalin / disimpan manual)
    window.open('data:text/plain;charset=utf-8,' + encodeURIComponent(teks), '_blank');
  }

  // ---------- dialog ----------
  let dlg = null;
  function tutup() { if (dlg) dlg.classList.add('hidden'); }
  function buat() {
    dlg = document.createElement('div');
    dlg.id = 'csv-unduh';
    dlg.className = 'hidden';
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'cu-t');
    dlg.innerHTML = '<div class="cu-card"><h3 id="cu-t">Unduh data CSV</h3><p id="cu-p"></p>' +
      '<label class="cu-f" id="cu-lab"><span>Pair</span><input id="cu-pair" type="text" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="mis. XAUUSD"></label>' +
      '<div class="cu-btns"><button type="button" id="cu-batal">Batal</button><button type="button" id="cu-share">Bagikan</button><button type="button" id="cu-ok" class="pri">Unduh</button></div></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg) tutup(); });
    dlg.querySelector('#cu-batal').addEventListener('click', tutup);
    dlg.querySelector('#cu-ok').addEventListener('click', jalan);
    dlg.querySelector('#cu-share').addEventListener('click', jalanBagikan);
    dlg.querySelector('#cu-pair').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); jalan(); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && dlg && !dlg.classList.contains('hidden')) { e.stopPropagation(); tutup(); } }, true);
  }
  function buka() {
    if (!dlg) buat();
    const n = H.ambil().trades.length, kosong = n === 0;
    dlg.querySelector('#cu-p').textContent = kosong ? 'Belum ada posisi Buy/Sell yang kena TP/SL, jadi belum ada data yang bisa diunduh.' : n + ' posisi Buy/Sell siap diunduh atau dibagikan. Ketik nama pair untuk kolom Pair (boleh dikosongkan).';
    dlg.querySelector('#cu-lab').style.display = kosong ? 'none' : '';
    dlg.querySelector('#cu-ok').style.display = kosong ? 'none' : '';
    dlg.querySelector('#cu-share').style.display = kosong ? 'none' : '';
    dlg.querySelector('#cu-batal').textContent = kosong ? 'Tutup' : 'Batal';
    dlg.querySelector('#cu-pair').value = '';
    dlg.classList.remove('hidden');
    if (!kosong) setTimeout(() => dlg.querySelector('#cu-pair').focus(), 30);
  }
  function siap() {
    const trades = H.ambil().trades;
    if (!trades.length) { tutup(); return null; }
    const pair = bersih(dlg.querySelector('#cu-pair').value);
    return { csv: buatCsv(trades, pair, desimal()), nama: 'backtest' + (pair ? '-' + pair.replace(/[^A-Z0-9._-]/g, '-') : '') + '.csv' };
  }
  function jalan() {
    const d = siap(); if (!d) return;
    unduh(d.csv, d.nama);
    tutup();
  }
  // v54: tombol Bagikan = menu bagikan Android (file .csv). Harus dipanggil langsung dari ketukan, tanpa menunggu apa pun.
  function pesan(t) { dlg.querySelector('#cu-p').textContent = t; }
  function jalanBagikan() {
    const d = siap(); if (!d) return;
    let f = null;
    try { f = new File([d.csv], d.nama, { type: 'text/csv' }); } catch (e) {}
    if (!f || !navigator.share || !navigator.canShare || !navigator.canShare({ files: [f] })) {
      pesan('Menu bagikan tidak tersedia di browser ini. Menu bagikan biasanya butuh halaman lewat https (di file lokal sering tidak ada). Coba tombol Unduh.');
      return;
    }
    navigator.share({ files: [f], title: d.nama }).then(tutup, err => {
      if (err && err.name === 'AbortError') return; // dibatalkan sendiri, dialog tetap terbuka
      pesan('Gagal membuka menu bagikan. Coba tombol Unduh.');
    });
  }

  // tombol dibuat ulang tiap halaman Posisi dirender, jadi pakai delegasi klik
  wrap.addEventListener('click', e => { if (e.target.closest('#ps-csv')) buka(); });
  window.pipsStatCsv = { buatCsv: buatCsv };
})();
