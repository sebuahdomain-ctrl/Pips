# CATATAN PROYEK — Pips (chart forex, HTML)

Versi sekarang: v87 (v87: persiapan multi-CSV + time frame (tugas 1-2 dari 6): (1) deteksi time frame otomatis dari jarak waktu candle (median; label gaya MT5 M1..M90, H1..H4, D1, W1, MN1) = `detectTf`/`labelOf`, kode CSV-8; (2) penyimpanan banyak file di IndexedDB: daftar `index` + file aktif `active` + isi `f:<id>`, data lama (kunci `csv`) dimigrasi otomatis satu transaksi, kode CSV-9, API `window.pipsFiles` (list/activeId/data/setActive/remove/rename/setTf); upload sekarang MENAMBAH file ke daftar (nama sama = menimpa) dan jadi aktif; belum ada tampilan daftar (tugas 4), upload masih satu file per sekali pilih (tugas 3), gambar masih satu set bersama (tugas 6); lihat catatan/csv-chart.md bagian v87; `?v=` js/09-csv.js jadi 09; v86: logika periode fractal SnR: input angka di halaman SnR (1-999, bawaan 2 = 5 bar) tersambung ke js/26-snr.js; fractal = n candle kiri + n kanan (ketat), terkonfirmasi di bar j+n, titik j..j+n-1 diisi level baru; ganti periode = hitung ulang semua level, tersimpan di 'pipsSnr' (kunci fractal); lihat catatan/indikator.md bagian v86; v85: v85: logika TAMPILAN halaman SnR tersambung ke chart: switch Resistance/Support, warna + opasitas, bentuk Titik/Garis (garis = poligaris bersambung), ukuran 1-4 px; SIMPAN menerapkan + menyimpan di 'pipsSnr', Kembali/ESC membuang perubahan; API baru pipsSnr.getStyle/setStyle; fractal belum tersambung; lihat catatan/indikator.md bagian v85; v84: v84: halaman pengaturan SnR dirapikan jadi kartu per bagian (FRACTAL, LEVEL, TAMPILAN, baris label kiri + kontrol kanan); pilihan Fractal 2/3/4 diganti input angka bebas (min 1, tombol - / +, info total candle = 2n+1); lihat catatan/indikator.md bagian v84; v83: v83: halaman pengaturan SnR (tampilan saja, belum ada logika): ketuk simbol SnR di popup Indikator -> halaman penuh `#sn-page` berisi Kekuatan fractal 2/3/4, switch + warna Resistance & Support, bentuk Titik/Garis, ukuran 1-4 px; file baru js/27-snr-halaman.js + css/20-snr-halaman.css; lihat catatan/indikator.md bagian v83; v82: popup Indikator jadi daftar baris (urutan Grid, SnR, Supertrend, RSI, MACD, Bollinger) dengan toggle on/off di kanan, tinggi pas 4 baris + gulir, sentuh simbol = pengaturan indikator (Grid membuka halaman Grid); API baru `pipsGrid.isOn/setOn` di js/22-grid-garis.js; kartu SnR/toast lama dihapus dari js/26-snr.js; lihat catatan/indikator.md bagian v82; v81:v81: toolbar jadi 2 mode bernama Analisis (dulu Default) dan Backtest; SEMUA objek gambar ada di Analisis: Long, Short, Rectangle, Garis horizontal (simbol lama) tapi logika backtest (Long/Short berflag bt=1, Rectangle melahirkan kotak Netral; hline netral); mode Backtest tinggal Statistik + Unggah JSON; tombol bt-box/bt-buy/bt-sell dihapus, js/14-bt-buysell.js dihapus (pemicu bt=1 dipasang langsung di 11 & 11c); lihat catatan/backtest-statistik.md bagian v81; v80: titik SnR menempel di ujung ekor candle fractal seperti MT4: saat fractal terkonfirmasi (2 bar kemudian) titik di bar fractal & bar sesudahnya diisi level baru, titik lain tidak pernah berubah; hanya js/26-snr.js (SNR-2 `step`); v79: indikator SnR sungguhan di chart, persis Support_and_Resistance.mq4 (fractal 5 bar, titik merah Resistance + biru Support) hitungan hanya memakai candle sebelum & sampai bar yang diproses, level tidak berubah setelah terkonfirmasi; ketuk kartu SnR di popup Indikator = hidup/mati ('pipsSnr'); file baru js/26-snr.js; `js/01-chart.js` kini memancarkan event `pips:data-set` / `pips:data-push` supaya indikator ikut Replay; lihat catatan/indikator.md; v78: kartu Moving Average di popup Indikator diganti SnR (`data-ind="snr"`, ikon dua garis + harga), tampilan saja, lihat catatan/indikator.md; v77: garis horizontal digambar persis seperti proyeksi Buy/Sell: tombol menyala -> crosshair dulu (garis putus-putus horizontal + vertikal, titik hijau, label harga & waktu, gerak relatif) -> ketuk sekali = garis jadi di harga titik crosshair; hanya js/23-hline.js (HL-4) + css/17-hline.css (HL-CSS-1b), lihat catatan/hline.md; v76: logika Unggah JSON tanda candle: baca JSON -> kotak TERKUNCI pembungkus 1-2 candle, laporan JSON vs CSV (OHLC beda / waktu tidak ketemu); file baru js/25-json-tanda.js + css/19-json-tanda.css + dialog `#jt-dlg` + input `#jsonInput`, tombol `#bt-json` jadi `<label>`, lihat catatan/json-tanda.md; v75: tombol Unggah JSON di toolbar Backtest (tampilan saja); v74: upload CSV mengenali tanggal dengan nama bulan (2-jan-2020, 02 Jan 2020, Jan 2, 2020; Inggris + Indonesia), kode CSV-7 di js/09-csv.js, `?v=` jadi 08; v73: upload CSV tahan baris judul di atas header (mis. "XAUUSD Historical Data") dan urutan tanggal ambigu (01/03/2024) ditentukan dari seluruh file: ada angka kedua > 12 = bulan/hari, ada angka pertama > 12 = hari/bulan, tidak ada = hari/bulan seperti dulu; hanya js/09-csv.js (kode CSV-6), lihat catatan/csv-chart.md; angka `?v=` di tag script index.html untuk js/09-csv.js dinaikkan 06 -> 07 supaya browser tidak memakai js lama dari cache; v72: halaman pengaturan garis horizontal (pensil di panel `#hl-tb`): harga, warna + opacity, ketebalan 1-4 px, gaya Solid/Putus/Titik, label harga; file baru js/24-hline-modal.js + css/18-hline-modal.css + `#hm-page`, lihat catatan/hline.md; v71: handle garis horizontal kembali ke tempat awal (80%) saat garis tidak terpilih; v70: tombol kunci, salin, hapus di panel `#hl-tb` garis horizontal sudah berfungsi (kunci tersimpan di `pipsHLines`), lihat catatan/hline.md; v69: panel pengaturan `#hl-tb` untuk garis horizontal, baru tombol (geser, pensil, salin, kunci, hapus), belum ada fungsi, lihat catatan/hline.md; v68: garis horizontal terpilih tidak lagi beda warna/tebal, tanda terpilih hanya handle; v67: crosshair vertikal garis horizontal bisa digeser kiri-kanan lewat handle (`hxf` di js/23-hline.js), lihat catatan/hline.md; v66: garis horizontal manual (tombol `hline` di sub-bar): ketuk chart = garis jadi, handle satu di 80% lebar + crosshair vertikal hanya saat handle disentuh, geser garis dengan menyentuh di mana saja pada garis (+-10 px), undo/redo, tersimpan 'pipsHLines'; file baru js/23-hline.js + css/17-hline.css, lihat catatan/hline.md; v65: menu tong sampah di top bar punya 3 pilihan: Batal / Hapus semua gambar (kotak + posisi saja, bisa di-undo, API baru `clearDrawings()` di `pipsTools` & `pipsPosition`) / Mulai ulang, lihat catatan/csv-chart.md; v64: warna garis Grid memakai pemilih warna bersama (+ opasitas) seperti objek lain; v63: logika Grid: garis horizontal digambar di chart (file baru js/22-grid-garis.js, lapisan bawah, hanya garis yang terlihat), muncul setelah SIMPAN, tersimpan di localStorage 'pipsGrid', lihat catatan/indikator.md; v62: halaman pengaturan Grid (tampilan saja): ketuk kartu Grid di popup Indikator -> halaman penuh (STATUS, PARAMETER Koordinat/Pips, GARIS), belum ada garis grid di chart, lihat catatan/indikator.md; v61: popup Indikator di top bar (tampilan saja): ketuk tombol Indikator -> modal di tengah layar berisi 6 kartu (Grid, Supertrend, SnR, RSI, MACD, Bollinger Bands), belum ada logika indikator, lihat catatan/indikator.md; v60: crosshair handle dibuat menempel persis di pusat handle: garisnya digambar di kanvas chart satu frame dengan handle, handle jadi titiknya, titik hijau dihapus; v59: handle resize posisi punya crosshair khusus (garis horizontal + vertikal, label harga & waktu) yang tampil hanya saat handle diseret, lihat catatan/position.md; v58: nama Long jadi Position (lihat v57); v57: v57: nama "Long" diganti "Position" karena satu mesin dipakai Long & Short — file `*-long-*` jadi `*-position-*`, `pipsLong*` jadi `pipsPosition*`, penanda `LONG-n` jadi `POS-n`, id `#long-*` jadi `#pos-*`, `#ls-*` jadi `#pm-*`, tombol Buy/Sell backtest `bt-long/bt-short` jadi `bt-buy/bt-sell`, `14-bt-posisi.js` jadi `14-bt-buysell.js`, `pipsPosHitung/Tampil/Csv` jadi `pipsStatHitung/Tampil/Csv`; kunci localStorage `pipsLongs` dst TIDAK diganti supaya data lama aman; rectangle: saat menggambar langsung pakai gaya terakhir (RECT-8); perilaku lain sama; daftar lengkap di catatan/position.md bagian "Penamaan"; v56: v56: `js/11-position.js` dipecah jadi 4 file (11, 11a, 11b, 11c), hanya memindah kode, perilaku sama; variabel bersama lewat `window.pipsPositionCore`, lihat catatan/position.md; v55: switch Default/Kustom per posisi di halaman pensil = cara hitung SL di candle masuk, lihat catatan/position-pengaturan.md; halaman Statistik > Posisi: hitungan js/17, tampilan js/18, unduh CSV js/19; v52: unduh pakai data URI, bukan blob; v53: tipe octet-stream + base64 supaya tidak jadi .txt; v54: tombol Bagikan di dialog)

## BACA DULU (untuk AI)
- Baca hanya `CATATAN.md` ini dan `PETA.md` dulu. Jangan buka file lain.
- Dari tugas yang diminta, sebutkan file + rentang baris yang relevan, lalu buka hanya bagian itu (per rentang baris, bukan seluruh file).
- Kalau perlu aturan fitur, baca 1 file `catatan/` yang sesuai (lihat "Peta catatan").
- Setelah kode berubah, jalankan `python3 buat-peta.py` (atau minta pengguna menjalankannya) supaya `PETA.md` terbarui.

## Cara buka
- Buka `index.html` di browser.
- Butuh internet (library chart + font dari CDN).

## Cara minta ke Claude (hemat token)
- Unggah seluruh project (zip) boleh. Awali dengan instruksi spesifik, mis.:
  "Baca dulu `CATATAN.md` dan `PETA.md` saja. Sebutkan file + rentang baris yang relevan, baru buka hanya bagian itu. Tugas: ..."
- Kalau menempel manual: tempel `CATATAN.md` + 1 file `catatan/` sesuai fitur + potongan kode terkait.
- Sebut nama file kode + bagian, mis. "ubah `js/03-rect.js` bagian RECT-5".
- Satu chat = satu fitur.
- Minta Claude tes di browser sebelum kirim.

## Peta catatan (tempel yang sesuai fitur)
- `catatan/rect.md` = kotak/rectangle, modal pengaturan, kategori True/False/Netral, performa
- `catatan/position.md` = Long & Short di chart (gambar, geser, snap, label, proyeksi)
- `catatan/position-pengaturan.md` = halaman pengaturan Long/Short (pensil): Entry/TP/SL/RR, warna, border
- `catatan/backtest-statistik.md` = mode Backtest, tombol Buy/Sell, halaman Statistik
- `catatan/riwayat-kunci.md` = Undo/Redo + gembok (menyentuh kotak DAN Long)
- `catatan/csv-chart.md` = upload CSV, Mulai ulang, warna candle
- `catatan/indikator.md` = tombol Indikator di top bar + popup daftar indikator + halaman pengaturan Grid
- `catatan/json-tanda.md` = tombol Unggah JSON di toolbar Backtest: format JSON, kotak terkunci, laporan JSON vs CSV, aturan Replay
- `catatan/hline.md` = garis horizontal manual (tombol hline di sub-bar): buat, geser, handle 80%, crosshair vertikal

## Isi folder
- `index.html` = kerangka HTML saja
- `css/` (urutan dimuat penting, jangan diubah)
  - `01-base.css` = tema, bar atas, tombol, chart
  - `02-replay.css` = bar replay
  - `03-rect.css` = zona gambar & toolbar rectangle
  - `04-fullscreen.css` = toast, layar penuh, landscape
  - `05-backtest.css` = mode backtest
  - `06-rect-modal.css` = modal pengaturan rectangle
  - `07-color-picker.css` = popup pemilih warna
  - `08-csv.css` = dialog "Hapus semua kotak?" saat ganti data
  - `11-position.css` = Long/Short: zona sentuh & toolbar
  - `12-position-modal.css` = halaman pengaturan Long (memakai ulang kelas `.rs-*` dari 06)
  - `13-statistik.css` = switch Kotak | Posisi + halaman Posisi (semua kelas `ps-*`, dibatasi `#btp-pos`)
  - `14-statistik-csv.css` = dialog Unduh data CSV Posisi (`#csv-unduh`)
  - `15-indikator.css` = popup daftar indikator (`#ind-pop`)
  - `16-grid.css` = halaman pengaturan Grid (`#gr-page`, semua kelas `gr-*`)
  - `17-hline.css` = garis horizontal manual (`#hl-draw`, `#hline-hit`, `#hline-handle`, `#hl-vx`)
  - `18-hline-modal.css` = halaman pengaturan garis horizontal (`#hm-*`)
  - `20-snr-halaman.css` = halaman pengaturan SnR (`#sn-page`, semua kelas `sn-*`)
  - `19-json-tanda.css` = titik peringatan tombol `#bt-json` + dialog `#jt-dlg` (kelas `jt-*`)
- `js/` (urutan dimuat di index.html, jangan diubah): 01, 02, 10, 03, 04, 05, 06, 07, 08, 09, 13, 11, 11a, 11b, 11c, 14, 12, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27
  - `01-chart.js` = data contoh, buat chart (lightweight-charts)
  - `02-replay.js` = bar replay (pilih bar, play, step)
  - `10-history.js` = undo/redo (riwayat snapshot kotak + Long)
  - `03-rect.js` = rectangle (gambar, geser, simpan, render)
  - `04-fullscreen.js` = tombol layar penuh
  - `05-fs-landscape.js` = layar penuh + landscape
  - `06-backtest.js` = mode backtest + halaman probabilitas (dihitung dari kotak asli saat halaman dibuka)
  - `07-rect-modal.js` = modal pengaturan rectangle (draft, SIMPAN)
  - `08-color-picker.js` = popup pemilih warna (klik bulatan warna di modal)
  - `09-csv.js` = upload CSV OHLC, simpan di browser, tombol hapus CSV
  - `13-position-proyeksi.js` = garis & pita proyeksi hasil trade Long/Short (digambar di kanvas, dipanggil 11a-position-gambar.js)
  - Long & Short Position = SATU mesin (Short = flag `sd = 1`) yang dipecah jadi 4 file, urutan muat WAJIB 11, 11a, 11b, 11c:
    - `11-position.js` = 1/4 INTI (POS-1..3, POS-STYLE, POS-LOCK): state, koordinat, gaya, simpan/muat; membuat wadah `window.pipsPositionCore`
    - `11a-position-gambar.js` = 2/4 RENDER (POS-4): pip, label, gambar zona & garis di kanvas
    - `11b-position-interaksi.js` = 3/4 INTERAKSI (POS-5..9): pilih/hapus, crosshair & buat Long, geser/resize, tap, API `pipsPosition`
    - `11c-position-toolbar.js` = 4/4 TOOLBAR (POS-10): toolbar, undo/redo, tombol Short
  - `12-position-modal.js` = halaman pengaturan Long/Short (tombol pensil di toolbar)
  - `16-statistik.js` = switch Kotak | Posisi di halaman Statistik (cuma ganti tampilan; 15 kosong, Short pakai mesin 11)
  - `17-statistik-hitung.js` = hitungan halaman Posisi (ambil posisi bt + candle, hasil TP/SL, semua angka statistik)
  - `18-statistik-tampil.js` = tampilan halaman Posisi (bangun HTML ke `#ps-wrap`, kurva SVG)
  - `19-statistik-csv.js` = tombol Unduh data CSV Posisi (dialog Pair manual, format template-backtest.csv)
  - `20-indikator.js` = buka/tutup popup indikator (IND-1); tampilan saja, kartu belum punya aksi
  - `21-grid.js` = halaman pengaturan Grid (GR-1 buka/tutup, GR-2 switch & mode, GR-3 gaya garis, GR-4 API form window.pipsGridUI)
  - `22-grid-garis.js` = logika garis Grid di chart (GG-1 muat/simpan, GG-2 hitung deret, GG-3 gambar, GG-4 pasang & SIMPAN)
  - `23-hline.js` = garis horizontal manual (HL-1 state/simpan, HL-2 price line, HL-3 elemen & posisi, HL-4 buat, HL-5 geser + handle + crosshair, HL-6 pilih/hapus, HL-7 riwayat & API)
  - `24-hline-modal.js` = halaman pengaturan garis horizontal (harga, warna, ketebalan, gaya garis, label harga)
  - `26-snr.js` = indikator SnR di chart, titik menempel ujung ekor (SNR-1 pengaturan, SNR-2 hitung incremental, SNR-3 gambar titik, SNR-4 pasang ke chart + ikut data/replay, SNR-5 kartu popup hidup/mati + API)
  - `27-snr-halaman.js` = halaman pengaturan SnR, tampilan saja (SNP-1 buka/tutup, SNP-2 fractal & bentuk, SNP-3 switch + warna level, SNP-4 ukuran)
  - `25-json-tanda.js` = unggah JSON penanda candle -> kotak terkunci (JT-1 konfigurasi, JT-2 baca file, JT-3 cocokkan ke CSV, JT-4 gambar, JT-5 simpan/muat, JT-6 dialog, JT-7 tombol & upload)
- `catatan/` = catatan per fitur (lihat "Peta catatan")
- `buat-peta.py` = skrip pembuat ulang `PETA.md` (jalankan `python3 buat-peta.py` di folder ini; butuh Python)
- `PETA.md` = peta kode: bagian, fungsi, dan rentang baris tiap file (nomor baris bisa meleset setelah kode diedit; cari lewat penanda/nama fungsi)
- `version.txt` = penanda versi

## Jembatan antar file (window.*)
- `pipsChart`, `pipsSeries` = chart & series (dari 01)
- `pipsData` = data candle: `full()`, `set()`, `push()`, `load(data)` (ganti seluruh data), `sample()` (data contoh) (dari 01)
- `pipsTools` = API rectangle (dari 03): `getSelected()`, `applySelected()`, `getStats()`, `getColors()`, `setColors()`, `prepareReplayPick()`, `getSeq()`, `undo()`, `redo()`
- `pipsHistory` = undo/redo (dari 10): `record()`, `touch()`, `reset()`, `addSource(nama, {get, restore, canOperate})`
- `pipsPositionCore` = wadah variabel bersama 4 file Long (dibuat di 11; state: `positions`, `sel`, `live`, `gd`, `on`, `lineMode`, `lastKey`, `stDef`; sisanya fungsi/konstanta yang dibagi). Hanya untuk 11/11a/11b/11c, jangan dipakai file lain
- `pipsPosition` = API Long/Short (dari 11b): `count()`, `clearAll()`, `getAll()` (l1, l2, entry, tp, sl, bt, side, pip), `getSelected()`, `applySelected()`, `autoPip()`, `addTrigger()`
- `pipsPositionProj` = proyeksi (dari 13): `compute`, `band`, `line`, `hitOf` (hitOf juga dipakai 17)
- `pipsStatHitung` = (dari 17) `ambil()`, `statistik(trades)`; `pipsStatTampil` = (dari 18) `bangun(stat, info)`, `render()`; `pipsStatCsv` = (dari 19) `buatCsv(trades, pair, desimal)`
- `pipsHLine` = API garis horizontal manual (dari 23): `count()`, `getAll()`, `getSelected()`, `clearDrawings()`
- `pipsSnr` = indikator SnR (dari 26): `isOn()`, `setOn(bool)`, `compute(candles)` (hitung penuh untuk uji, tidak menyentuh chart)
- Event dari 01: `pips:data-set` (detail = array candle yang sedang tampil), `pips:data-push` (detail = 1 candle baru), `pips:data-reload` (data diganti/CSV); dipakai 26-snr.js
- `pipsRectPage` = `open()` / `close()` modal rectangle (dari 07)
- `pipsCsv` = `parse(teks)`, `parseTime(teks)` (untuk uji)
- `pipsColorPicker` = `open({color, opacity, onOk})`, `close()`, `isOpen()` (dari 08)

## localStorage (ringkas; rincian di file catatan masing-masing)
- `pipsRects`, `pipsRectStyleDef`, `pipsRectTbPos3`, `pipsBtColors` -> `catatan/rect.md`
- `pipsLongs`, `pipsLongStyleDef`, `pipsLongTbPos` -> `catatan/position.md`, `catatan/position-pengaturan.md`
- `pipsGrid` -> `catatan/indikator.md`; `pipsHLines` -> `catatan/hline.md`; `pipsJsonTanda` -> `catatan/json-tanda.md`; `pipsSnr` -> `catatan/indikator.md`

## Aturan umum modal pengaturan (kotak & Long)
- Modal bekerja di salinan (draft). Chart baru berubah saat SIMPAN.
- Kembali / ESC = batal.
- Waktu di modal pakai UTC (sama seperti bar replay).

## Ide berikutnya
- (isi sendiri)
