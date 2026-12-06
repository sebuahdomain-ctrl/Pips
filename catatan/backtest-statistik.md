# Mode Backtest & halaman Statistik

Baca kalau mengerjakan: toolbar 2 mode (Analisis | Backtest), Buy/Sell, halaman Statistik (Kotak | Posisi).

## v81: toolbar 2 mode, objek gambar disatukan di Analisis
- Nama 2 mode: **Analisis** (dulu Default) dan **Backtest**. Switch `#bt-switch` (label Analisis/Ana dan Backtest/BT); kelas `bt-mode` di `<body>` = mode Backtest
- Mode Analisis (`#tools-normal`): Long, Short, Rectangle, Garis horizontal. Simbol tombol = simbol lama mode Default, logika = logika backtest:
  - Long (`data-tool="long"`) -> posisi berflag `bt=1` (`js/11-position.js`, daftar `trig`)
  - Short (`data-tool="short"`) -> `bt=1, sd=1` (`js/11c-position-toolbar.js`, `addTrigger`)
  - Rectangle (`data-tool="rectangle"`) -> kotak lahir kategori Netral (`drawKind='n'`, `js/03-rect.js` RECT-8); kategori diganti lewat toolbar kotak
  - Garis horizontal netral, tidak berubah
- Mode Backtest (`#tools-bt`): hanya Statistik (`#bt-prob`) dan Unggah JSON (`#bt-json`). Tidak ada tombol gambar
- Dihapus: tombol `bt-box`, `bt-buy`, `bt-sell`, file `js/14-bt-buysell.js`, aturan CSS `data-bt` / `bt-buy` / `bt-sell`. `pipsPosition.addTrigger()` masih ada tapi tidak dipakai
- Objek lama: kotak `r` dan Long/Short berflag `bt=0` tetap tampil, tidak masuk statistik. Objek yang digambar sekarang selalu masuk statistik
- Bagian di bawah yang menyebut tombol Kotak/Buy/Sell di sidebar backtest = riwayat lama (sebelum v81)
Kode: `js/06-backtest.js`, `js/16-statistik.js`, `js/17-statistik-hitung.js`, `js/18-statistik-tampil.js`, `js/19-statistik-csv.js`, `css/14-statistik-csv.css`, `css/05-backtest.css`, `css/13-statistik.css`, `#tools-bt` & `#bt-page` di `index.html`

## Halaman probabilitas
- JS: `06-backtest.js` fungsi `render()`, dihitung ulang tiap halaman dibuka (tidak live)
- Data: `pipsTools.getSeq()` = urutan jenis kotak backtest (t/f/n) menurut urutan digambar
- Beruntun: hanya True/False, Netral dilewati. Nama manual tidak memengaruhi urutan
- Kosong: kartu tetap tampil, angka 0, persen "–"
- CSS: `05-backtest.css` bagian "Isi halaman probabilitas", semua kelas dibatasi `#bt-page`

## Buy / Sell di mode Backtest (v41) — `index.html` (#tools-bt), `css/05-backtest.css`, `js/14-bt-buysell.js`, hook `addTrigger` di `js/11b-position-interaksi.js`
- Mode Default & Backtest tetap dipisah. Sidebar backtest: Kotak, Buy, Sell, garis, Probabilitas
- Ikon A: kotak outline + garis entry + panah (Buy: zona atas lebih besar, panah naik; Sell: kebalikannya). Gaya sama dengan ikon kotak backtest (viewBox 24, scale .68, garis 1.7 non-scaling)
- Diam = abu (`--bt-n`, opacity .75). Dipilih = ikon hijau aksen (`--emerald-soft`) sampai objek tergambar, TANPA garis bawah (sama seperti mode Default)
- File sendiri: `js/14-bt-buysell.js` (dimuat setelah 11c-position-toolbar.js) mendaftarkan Buy lewat `pipsPosition.addTrigger(tombol, {bt:1})`. Mesin Long (11*-position-*.js) tetap generik (daftar pemicu `trig`)
- Sell (`data-tool="bt-sell"`) baru tombol. Short Position belum ada logikanya; rencana: file sendiri `js/15-short.js`, didaftarkan di 14 seperti Buy
- Long dari mode mana pun TAMPIL di kedua mode (dua arah). Flag `bt` (1 = digambar lewat Buy backtest) hanya penanda untuk statistik. Salin posisi mewarisi flag
- localStorage `pipsLongs` = `[l1, l2, entry, tp, sl, pip, gaya|0, bt(1/0)]`; data lama (tanpa bt) = bt 0
- `pipsPosition.getAll()` menyertakan `bt`. Hasil otomatis ke halaman Probabilitas (hanya Long `bt`) belum dikerjakan
- v42: ikon Probabilitas (`#bt-prob`) diganti dari pie (mirip donat) jadi 3 batang statistik (outline, gaya sama dengan ikon kotak). Hanya `index.html`; gaya diam/terpilih (`.bt-act`) tidak berubah

## Halaman Statistik (v43) — `index.html` (#bt-page), `css/13-statistik.css`, `js/16-statistik.js`
- Judul halaman = "Statistik" (dulu Probabilitas); ikon 3 batang `#bt-prob` label/title ikut "Statistik". Isi halaman Kotak TIDAK diubah (masih diisi `06-backtest.js` ke `#btp-body`)
- Top bar halaman: tombol kembali, judul "Statistik" di kiri, switch kapsul **Kotak | Posisi** di kanan (`#btp-s1`, `#btp-s2`). Buka halaman selalu mulai dari Kotak
- Halaman Posisi (`#btp-pos`) = HTML statis di index.html, TAMPILAN SAJA, angka contoh (20 posisi dummy): tombol "Unduh data CSV" (paling atas, belum ada logika), 4 kartu (Winrate, Total Pips, Average RR, Avg Holding), Target & Risiko (avg TP/SL), Consecutive Streak + 15 trade terakhir, kurva akumulasi pips (SVG statis), riwayat 5 posisi
- Font angka: JetBrains Mono (ditambah di link Google Fonts index.html)
- Belum ada logika: hitung dari Long `bt` (Buy/Sell), tombol CSV, tooltip kurva, ketuk chip trade. Holding = waktu (jam/menit) + perkiraan candle, belum diputuskan final. Posisi yang belum kena TP/SL: usulan tidak dihitung (belum diputuskan)

## Logika halaman Posisi (v50) — `js/17-statistik-hitung.js` (hitungan) + `js/18-statistik-tampil.js` (tampilan)
- Pembagian: ANGKA salah -> cek 17. TAMPILAN salah -> cek 18. 16 tetap cuma switch Kotak | Posisi. `#ps-wrap` di index.html sekarang kosong, diisi 18 tiap tombol Posisi (`#btp-s2`) diketuk (tidak live). CSS tidak berubah (13-statistik.css)
- Sumber: `pipsPosition.getAll()` (hanya `bt` = Buy/Sell backtest; Long/Short mode Default TIDAK dihitung) + candle yang tampil `pipsSeries[0].data()` (ikut replay, tidak mengintip candle tersembunyi). `getAll()` kini menyertakan `pip` (0 = otomatis)
- Hasil TP/SL = SAMA dengan garis proyeksi di chart: `pipsPositionProj.hitOf` (v50: diekspor dari 13-position-proyeksi.js). Mulai di candle pertama yang menyentuh Entry; satu candle kena dua-duanya -> SL didahulukan
- Belum kena TP/SL (atau belum ada candle menyentuh Entry) = tidak dihitung, cuma dicatat jumlahnya di catatan bawah halaman
- Pips: Win = +jarak TP, Loss = -jarak SL (pip kustom per posisi kalau ada). RR = jarak TP : jarak SL (rencana, bukan hasil)
- Holding = waktu candle kena TP/SL - waktu candle pertama menyentuh Entry (detik UTC). Satu candle yang sama = 0m. Rata-rata/tercepat/terlama + jumlah candle (selisih indeks). Format: `35m`, `2j 41m`, `1h 03j` (h = hari)
- Nomor trade (#1..) & urutan streak = menurut waktu masuk (candle pertama menyentuh Entry); sama waktu = urutan digambar. Waktu di riwayat = waktu masuk, UTC
- Rumus: Winrate = Win / total. Total Pips = jumlah pips. Average RR = rata-rata RR. Profit Factor = total pips TP / total pips SL (tanpa Loss = ∞). Expectancy = total pips / jumlah trade. Average TP/SL = rata-rata pips Win/Loss; Tertinggi/Terburuk = terbesar. Efisiensi = Average TP / Average SL (butuh minimal 1 Win dan 1 Loss). Streak = run beruntun Win/Loss; "Akumulasi" = jumlah pips run terpanjang; Rata-rata streak = rata-rata panjang run. Chip = 15 trade terakhir. Kurva = akumulasi pips tiap trade
- Belum: tooltip kurva, ketuk chip trade

## Unduh data CSV Posisi (v51) — `js/19-statistik-csv.js` + `css/14-statistik-csv.css`
- Ketuk `#ps-csv` (delegasi klik di `#ps-wrap`, karena tombol dibuat ulang tiap render) -> dialog `#csv-unduh` minta Pair -> file diunduh. Pair SELALU manual (keputusan Bray): tidak ditebak dari nama file, tidak diingat, boleh kosong. Dibersihkan: huruf besar, `;` `"` baris baru dibuang
- Isi = trade yang sama dengan halaman Posisi (hanya yang sudah kena TP/SL, urutan nomor trade). Tanggal masuk/keluar ikut proyeksi (bukan tepi rectangle). 17 menambah field `tx` (waktu keluar), `entry`, `tp`, `sl` ke tiap trade
- Format persis `template-backtest.csv`: `;` sebagai pemisah, CRLF (juga setelah baris terakhir), tanpa BOM, kolom `Pair;Action;Tanggal Entry;Tanggal Exit;Entry;TP;SL;Keterangan`. Tanggal `d-Mon-yy` (bulan Inggris, tanpa jam, UTC). Harga titik desimal sebanyak desimal data (dari `pipsPosition.autoPip()`). Action Buy/Sell, Keterangan TP/SL
- Nama file `backtest-<PAIR>.csv` (pair kosong: `backtest.csv`)
- Unduh (v53): data URI `application/octet-stream` + base64 lewat `<a download>` (v52 pakai `text/csv;charset=utf-8` dan di Mint Browser file jadi `.txt` karena tipe dibaca sebagai teks biasa; octet-stream memaksa nama `.csv` dipakai apa adanya). Riwayat: sebelumnya (v51) pakai Blob URL dan gagal "url tidak valid" di HP (halaman file lokal punya origin null, alamat `blob:` tidak bisa dibaca pengelola unduhan). Blob hanya dipakai kalau data > ~1 MB DAN halaman dari http(s). Cadangan: menu bagikan (`navigator.share` file), lalu tab baru berisi data URI
- Dialog punya 2 tombol aksi (v54): **Unduh** (`unduh()`) dan **Bagikan** (`jalanBagikan()`, `navigator.share` dengan file `.csv`). Alasan: browser non-Chromium-baru menolak unduhan data URI ("url tidak valid", nama file kode acak) karena pengelola unduhan bawaan HP tidak bisa membaca alamat `data:`. Bagikan butuh secure context (https); di halaman file lokal biasanya tidak tersedia, lalu dialog menampilkan pesan (bukan toast) dan dialog tetap terbuka. Batal dari menu bagikan (AbortError) = dialog tetap terbuka
- Kalau belum ada trade: dialog cuma pesan + tombol Tutup (toast tidak dipakai karena z-index toast di bawah halaman Statistik)

## Unggah JSON tanda candle
- Tombol `#bt-json` (kelas `bt-act`, sesudah tombol Statistik) sudah berfungsi sejak v76. Semua aturan ada di `catatan/json-tanda.md`
