# PETA KODE — Pips (Wpips)

Daftar bagian & fungsi tiap file, supaya Claude (dan kamu) langsung tahu harus buka bagian mana.
(Dibuat otomatis oleh `buat-peta.py`; jalankan ulang setelah kode berubah.)
Nomor baris = patokan versi ini. Kalau kode berubah dan nomor meleset, cari lewat penanda (mis. `RECT-5`, `POS-4`) atau nama fungsi.

Cara pakai: file ini TIDAK perlu ditempel tiap chat. Pakai untuk mencari lokasi, lalu tempel `CATATAN.md` + `catatan/<fitur>.md` + potongan kode dari rentang baris yang dibutuhkan (bukan seluruh file).

## index.html
- baris 1-31: head (font, library chart, `<link>` CSS)
- baris 32: `#top-bar`
- baris 194: `#sub-bar`
- baris 196: `#tools-normal`
- baris 264: `#tools-bt`
- baris 314: `#chartWrap`
- baris 317: `#replay-bar`
- baris 353: `#rp-line`
- baris 367: `#jt-dlg`
- baris 383: `#bt-page`
- baris 398: `#btp-pos`
- baris 404: `#rs-page`
- baris 462: `#pm-page`
- baris 590: `#ind-pop`
- baris 359-774: `<script>` JS (urutan penting; ada blok HTML halaman di sela-selanya)

## js/

### js/01-chart.js (137 baris, 7 KB) — data contoh, buat chart, tipe chart, jembatan ke replay
- 1-1: awal file (kepala + kode pembuka)
- 2-42: **Data contoh (sama dengan Pips asli: Mulberry32 + GARCH, se…** — `mulberry32`, `generateSampleCandles`, `setAppHeight`
- 43-71: **Chart**
- 72-90: **Tipe chart** — `applyChartType`
- 91-102: **Bar tool objek**
- 103-137: **Jembatan ke bar replay (sama dengan app.js asli)**

### js/02-replay.js (519 baris, 20 KB) — bar replay (pilih bar, play, step, kecepatan)
- 1-183: awal file (kepala + kode pembuka) — fungsi: `viewSize`, `bounds`, `defaultTop`, `savePos`, `loadPos`, `clampPos`, `place`, `setOpen`, `reclamp`, `chartRef`, `dataApi`, `total`, `clampIdx`, `plotSize`
- 184-228: **garis pilih bar** — `updateLine`, `showLine`, `hideLine`
- 229-264: **tampilan data** — `setKeepView`, `follow`, `updateUI`
- 265-291: **play / step** — `stopPlay`, `stepForward`, `stepBack`, `startPlay`
- 292-411: **select bar** — `startSelect`, `cancelSelect`, `confirmSelect`, `rpExit`, `bindStep`
- 412-420: **kecepatan: ketuk untuk ganti 1x -> 2x -> 5x -> 10x -> 0.5x…**
- 421-506: **tanggal/waktu: replay mulai dari waktu pilihan** — `dataInfo`, `cutIndexFor`
- 507-519: **candle terakhir: keluar dari replay, semua candle tampil, …**

### js/03-rect.js (550 baris, 36 KB) — rectangle: gambar, geser, simpan, render, undo hook
- 1-29: awal file (kepala + kode pembuka)
- 30-52: **RECT-1: Konfigurasi & state**
- 53-109: **Gaya rectangle (backward-compatible: field kosong = pakai …** — `applyStyle`, `styleOf`, `stOf`, `stHr`, `stampDef`
- 110-129: **RECT-2: Elemen DOM**
- 130-171: **RECT-3: Helper koordinat (waktu/harga <-> piksel, tanpa sn…** — `tmap`, `box`, `pts`, `commit`
- 172-177: **RECT-4: Simpan / muat**
- 178-241: **RECT-5: Render di kanvas chart (semua rectangle satu path,…** — `compute`, `paintRect`, `drawAll`, `makePrim`
- 242-289: **RECT-6: Pilih / batal pilih / hapus** — `layout`, `loop`, `kick`, `beat`, `select`, `deselect`, `remove`, `copySel`
- 290-338: **RECT-7: Toolbar (posisi mandiri, geser, ingat posisi)** — `layoutTb`, `syncLk`
- 339-364: **RECT-7b: Ganti kategori kotak backtest (True / False / Net…** — `syncKm`, `placeKm`, `openKm`, `closeKm`, `setKind`
- 365-399: **RECT-8: Mode gambar (tombol hijau, lalu tahan-geser) — pik…** — `setDraw`
- 400-462: **RECT-9: Geser & ubah ukuran rectangle (pegangan bulat) — p…** — `moveRange`
- 463-483: **RECT-10: Tap rectangle untuk memilih, tap kosong untuk bat…**
- 484-500: **RECT-12: Undo / Redo (dipisah ke js/10-history.js)** — `record`, `touch`, `resetHist`
- 501-550: **RECT-11: API untuk modul lain (dipanggil bar replay)** — `defName`

### js/04-fullscreen.js (49 baris, 2 KB) — tombol layar penuh
- fungsi: `say` (18), `sync` (25)

### js/05-fs-landscape.js (67 baris, 3 KB) — layar penuh + landscape
- fungsi: `syncCorner` (16), `closeBars` (26), `update` (33)

### js/06-backtest.js (94 baris, 7 KB) — mode backtest + halaman probabilitas (Kotak)
- 1-12: awal file (kepala + kode pembuka)
- 13-17: **warna kotak: selalu warna default (menu pengaturan warna s…**
- 18-25: **switch mode: Analisis <-> Backtest** — `setMode`
- 26-94: **halaman probabilitas: dihitung dari kotak backtest asli, h…** — `render`, `openPage`, `closePage`

### js/07-rect-modal.js (218 baris, 10 KB) — modal pengaturan rectangle (draft, SIMPAN)
- 1-26: awal file (kepala + kode pembuka)
- 27-34: **Toast** — `say`
- 35-70: **Waktu <-> logical index (tidak snap, boleh pecahan)** — `dataInfo`, `lToTime`, `timeToL`, `fmtShow`
- 71-98: **Tampilan dari draft** — `paint`, `fillForm`
- 99-114: **Buka / tutup** — `open`, `close`
- 115-120: **Input teks & harga**
- 121-156: **Tanggal / waktu** — `openDate`
- 157-161: **Isi (toggle)**
- 162-173: **Warna**
- 174-194: **Slider ketebalan border (pointer events)** — `setFromX`
- 195-202: **Gaya garis**
- 203-218: **SIMPAN / KEMBALI / ESC** — `save`

### js/08-color-picker.js (104 baris, 6 KB) — popup pemilih warna
- fungsi: `hsv2hex` (29), `hex2hsv` (33), `paint` (49), `drag` (62), `close` (82), `open` (83)

### js/09-csv.js (519 baris, 25 KB) — upload CSV, simpan IndexedDB, dialog, Mulai ulang
- 1-12: awal file (kepala + kode pembuka)
- 13-170: **CSV-1: Parser (murni, tidak menyentuh halaman)** — `splitLine`, `num`, `parseTime`, `colIndex`, `parse`
- 171-202: **CSV-8: Deteksi time frame dari jarak waktu candle (murni)** — `labelOf`, `detectTf`
- 203-212: **Toast** — `say`
- 213-262: **CSV-2: Simpan di browser (IndexedDB)** — `openDb`, `dbOp`, `pack`, `unpack`
- 263-352: **CSV-9: Banyak file (daftar + file aktif)** — `metaOf`, `fileAdd`, `fileRemove`, `fileUpdate`, `loadIndex`, `restore`
- 353-400: **CSV-3: Dialog "Hapus semua kotak?"** — `buildAsk`, `showAsk`, `confirmRects`
- 401-428: **CSV-5: Mulai ulang (hapus semua data tersimpan di browser)** — `withTimeout`, `wipeIdb`, `wipeAll`
- 429-519: **CSV-4: Tombol Upload & Hapus** — `applyData`, `readText`, `onFile`, `hapusGambar`

### js/10-history.js (100 baris, 3 KB) — undo/redo (snapshot kotak + posisi Long/Short)
- fungsi: `syncUR` (14), `snap` (20), `apply` (25), `canOp` (29)

### js/11-position.js (153 baris, 11 KB) — Position (Long & Short) 1/4 INTI: state, koordinat, gaya, kunci, simpan/muat (wadah pipsPositionCore)
- 1-46: awal file (kepala + kode pembuka)
- 47-50: **POS-1: State, elemen DOM, konfigurasi**
- 51-81: **POS-STYLE: gaya (warna + border) seperti rectangle. tc/to …** — `cleanSt`, `stOf`
- 82-138: **POS-2: Helper koordinat** — `tmap`, `geo`, `handles`, `snapL`, `commit`
- 139-142: **POS-LOCK: kunci objek. Status di Set berdasarkan id objek …**
- 143-153: **POS-3: Simpan / muat**

### js/11a-position-gambar.js (138 baris, 10 KB) — Position (Long & Short) 2/4 RENDER: pip, label, gambar di kanvas
- 1-4: awal file (kepala + kode pembuka)
- 5-138: **POS-4: Render di kanvas chart** — `pipSize`, `drawLabel`, `drawLabels`, `compute`, `drawAll`, `makePrim`

### js/11b-position-interaksi.js (273 baris, 18 KB) — Position (Long & Short) 3/4 INTERAKSI: pilih, crosshair, geser/resize, tap, API pipsPosition
- 1-4: awal file (kepala + kode pembuka)
- 5-61: **POS-5: Pilih / batal pilih / hapus + zona sentuh** — `layout`, `loop`, `kick`, `beat`, `select`, `deselect`, `remove`
- 62-155: **POS-6: Crosshair interaktif + membuat posisi saat chart di…** — `fitZone`, `fmtTime`, `fmtPrice`, `timeAt`, `drawCross`, `paintX`, `createAtCrosshair`, `setOn`
- 156-222: **POS-7: Geser & ubah ukuran (6 pegangan) — piksel dulu, com…** — `hxShow`, `hxHide`, `moveRange`
- 223-243: **POS-8: Tap posisi untuk memilih, tap kosong untuk batal pi…**
- 244-273: **POS-9: API untuk modul lain**

### js/11c-position-toolbar.js (102 baris, 7 KB) — Position (Long & Short) 4/4 TOOLBAR + undo/redo + tombol Short
- 1-4: awal file (kepala + kode pembuka)
- 5-102: **POS-10: Toolbar (gaya & perilaku sama dengan toolbar recta…** — `hideTb`, `layoutTb`, `syncLk`, `copySel`, `record`

### js/12-position-modal.js (163 baris, 10 KB) — halaman pengaturan Position (Long/Short) (pensil)
- 1-22: awal file (kepala + kode pembuka)
- 23-32: **Logika candle masuk: Default / Kustom** — `paintKz`
- 33-79: **Gaya: warna + border** — `paintStyle`, `pickColor`, `setFromX`
- 80-87: **Toast** — `say`
- 88-103: **Format** — `setV`, `sync`
- 104-129: **Isian: valid -> draft berubah & kolom lain ikut; tidak val…** — `bind`
- 130-163: **Buka / tutup / simpan** — `open`, `close`, `save`

### js/13-position-proyeksi.js (103 baris, 7 KB) — proyeksi hasil trade (garis & pita di kanvas)
- fungsi: `hitOf` (22), `compute` (52), `band` (77), `line` (90)

### js/16-statistik.js (23 baris, 1 KB) — switch Kotak | Posisi di halaman Statistik
- fungsi: `show` (13)

### js/17-statistik-hitung.js (115 baris, 6 KB) — 
- 1-24: awal file (kepala + kode pembuka)
- 25-60: **1) Ambil data & tentukan hasil tiap posisi** — `ambil`
- 61-115: **2) Semua angka statistik dari daftar trade** — `runs`, `terpanjang`, `statistik`

### js/18-statistik-tampil.js (129 baris, 11 KB) — 
- 1-13: awal file (kepala + kode pembuka)
- 14-33: **format angka (koma desimal, minus tipografis)** — `tgl`, `dur`
- 34-55: **kurva akumulasi pips (SVG)** — `kurva`
- 56-129: **bangun seluruh halaman (string HTML)** — `bangun`, `render`

### js/19-statistik-csv.js (147 baris, 8 KB) — 
- 1-49: awal file (kepala + kode pembuka) — fungsi: `tgl`, `desimal`, `buatCsv`
- 50-83: **unduh file, aman lintas browser** — `b64`, `unduh`
- 84-147: **dialog** — `tutup`, `buat`, `buka`, `siap`, `jalan`, `pesan`, `jalanBagikan`

### js/20-indikator.js (53 baris, 3 KB) — popup indikator: buka/tutup (tampilan saja)
- 1-12: awal file (kepala + kode pembuka)
- 13-25: **IND-1: buka / tutup popup** — `setOpen`
- 26-53: **IND-2: baris + toggle on/off** — `paintRow`, `refresh`

### js/21-grid.js (112 baris, 6 KB) — halaman pengaturan Grid (interaksi form + API pipsGridUI)
- 1-14: awal file (kepala + kode pembuka)
- 15-31: **GR-1: buka / tutup** — `open`, `close`
- 32-47: **GR-2: switch aktif + mode Koordinat / Pips** — `toggleSw`
- 48-84: **GR-3: gaya garis (warna, ketebalan 1-3 px, jenis garis)** — `paint`, `setX`
- 85-112: **GR-4: API baca / isi form (dipakai js/22-grid-garis.js yan…** — `setMode`

### js/22-grid-garis.js (134 baris, 8 KB) — logika garis Grid di chart (primitive lapisan bawah, simpan localStorage)
- 1-19: awal file (kepala + kode pembuka)
- 20-41: **GG-1: muat / simpan** — `clean`
- 42-62: **GG-2: hitung deret garis (harga(i) = dasar + i * jarak)** — `pipSize`, `calc`
- 63-91: **GG-3: gambar (hanya garis yang terlihat, satu path, satu s…** — `draw`
- 92-134: **GG-4: pasang ke chart (satu primitive per seri, yang aktif…** — `makePrim`, `say`

### js/23-hline.js (375 baris, 24 KB) — garis horizontal manual: buat (ketuk), geser di mana saja pada garis, handle 80% + crosshair vertikal, undo/redo, API pipsHLine
- 1-20: awal file (kepala + kode pembuka)
- 21-60: **HL-1: state & simpan** — `normSt`, `styleDef`, `setStyleDef`, `save`, `loadSaved`
- 61-77: **HL-2: price line (garis + label harga di skala kanan)** — `plOpts`, `addPL`, `refPL`, `delPL`
- 78-261: **HL-3: elemen sentuh + posisi (diperbarui tiap chart mengga…** — `syncLk`, `layoutTb`, `fmtTime`, `timeAt`, `hideSel`, `sync`, `makePrim`, `fitZone`, `fmtPrice`, `drawCross`, `paintX`, `reqX`, `setOn`, `createAt`
- 262-299: **HL-5: geser garis (sentuh di mana saja pada garis) + handl…** — `dragStart`, `dragMove`, `dragEnd`
- 300-340: **HL-6: pilih / batal pilih (ketuk chart) + hapus** — `select`, `remove`
- 341-375: **HL-7: riwayat (undo/redo) + API** — `snapGet`, `snapSet`

### js/24-hline-modal.js (134 baris, 7 KB) — 
- 1-17: awal file (kepala + kode pembuka)
- 18-25: **Toast** — `say`
- 26-41: **Harga** — `syncPrice`
- 42-54: **Warna (+ opacity)** — `pickColor`
- 55-82: **Ketebalan: slider 1-4 px (kelipatan 1; chart menggambar ga…** — `setFromX`
- 83-100: **Gaya garis + label harga: kapsul pilihan** — `paintSw`, `paint`
- 101-134: **Buka / tutup / simpan** — `open`, `close`, `save`

### js/25-json-tanda.js (335 baris, 19 KB) — unggah JSON penanda candle -> kotak terkunci (baca, cocokkan ke CSV, gambar, laporan, simpan)
- 1-23: awal file (kepala + kode pembuka)
- 24-44: **JT-1: konfigurasi & state** — `say`
- 45-92: **JT-2: baca file** — `parseTime`, `parseCandle`, `parseText`
- 93-152: **JT-3: cocokkan ke candle di chart** — `find`, `beda`, `resolve`
- 153-212: **JT-4: gambar di kanvas chart (primitive sendiri, lapisan d…** — `draw`, `makePrim`
- 213-232: **JT-5: simpan / muat (data JSON saja; kotak dihitung ulang)** — `store`, `load`
- 233-272: **JT-6: dialog laporan / kelola** — `disarm`, `renderDlg`, `openDlg`, `closeDlg`
- 273-335: **JT-7: tombol, upload** — `sync`, `readText`, `onFile`

### js/26-snr.js (153 baris, 9 KB) — indikator SnR non-repainting (fractal 2n+1 bar, titik merah/biru, hidup/mati dari popup Indikator)
- 1-24: awal file (kepala + kode pembuka)
- 25-39: **SNR-1: pengaturan (bawaan sama dengan MT4: titik 2 px, Res…**
- 40-73: **SNR-2: hitung (incremental, hanya melihat bar 0..i)** — `step`, `recalc`, `rebuild`, `add`
- 74-115: **SNR-3: gambar (hanya candle yang terlihat; Titik = bulatan…** — `dots`, `line`, `draw`
- 116-138: **SNR-4: pasang ke chart (satu primitive per seri, yang akti…** — `makePrim`
- 139-153: **SNR-5: hidup/mati (toggle di popup Indikator, js/20-indika…** — `setOn`, `setStyle`

### js/27-snr-halaman.js (131 baris, 7 KB) — halaman pengaturan SnR (fractal n bebas, warna, switch, bentuk, ukuran)
- 1-16: awal file (kepala + kode pembuka)
- 17-34: **SNP-1: buka / tutup** — `open`, `close`
- 35-57: **SNP-2: jumlah candle fractal (input angka bebas, min 1) da…** — `pick`, `frSet`
- 58-79: **SNP-3: switch Resistance / Support + warna (pemilih warna …** — `setSwitch`, `bindSwitch`, `bindColor`
- 80-104: **SNP-4: ukuran 1-4 px (slider langkah 1 px, sama seperti sl…** — `paint`, `setX`
- 105-131: **SNP-5: baca dari / simpan ke indikator (pipsSnr, js/26-snr…** — `setShape`, `load`, `save`

## css/
- `css/01-base.css` (250 baris, 5 KB): 44 TOP BAR; 66 BRAND / LOGO; 96 TOP-BAR KANAN; 117 TOOL BUTTON; 173 SUB-BAR (tool objek); 203 CHART CONTAINER; 238 RESPONSIVE
- `css/02-replay.css` (186 baris, 5 KB): 1 FLOAT BAR REPLAY
- `css/03-rect.css` (75 baris, 6 KB): 10 RECT-CSS-1: Zona gambar & zona sentuh; 15 RECT-CSS-2: Toolbar; 35 RECT-CSS-4: Tombol & menu ganti kategori (khusus kot…; 67 LOCK: tombol kunci objek (gembok terbuka = bebas, te…
- `css/04-fullscreen.css` (32 baris, 3 KB): 1 TOAST KECIL (pesan singkat); 5 LAYAR PENUH + LANDSCAPE: bar atas hilang, menu objek…
- `css/05-backtest.css` (114 baris, 9 KB): 1 MODE BACKTEST
- `css/06-rect-modal.css` (82 baris, 7 KB): 1 RECT-CSS-3: Saat pilih bar replay; 4 RECT-CSS-4: Halaman pengaturan rectangle (pas 1 laya…
- `css/07-color-picker.css` (49 baris, 5 KB): 1 CP-CSS: Popup pemilih warna (dipakai modal rectangle…
- `css/08-csv.css` (79 baris, 2 KB): 1 UPLOAD CSV: dialog "Hapus semua kotak?"
- `css/11-position.css` (57 baris, 5 KB): 11 POS-CSS-1: Zona sentuh; 14 POS-CSS-2: Garis crosshair & label; 25 POS-CSS-3: Zona sentuh posisi terpilih (mengikuti po…; 28 POS-CSS-4: Titik hijau kecil di tengah crosshair (in…; 32 POS-CSS-5: Toolbar posisi (disalin dari RECT-CSS-2, …; 49 LOCK: tombol kunci objek (gembok terbuka = bebas, te…
- `css/12-position-modal.css` (28 baris, 3 KB)
- `css/13-statistik.css` (93 baris, 7 KB): 16 halaman Posisi
- `css/14-statistik-csv.css` (21 baris, 2 KB): 1 STATISTIK POSISI: dialog "Unduh data CSV" (js/19-sta…
- `css/15-indikator.css` (142 baris, 4 KB)
- `css/16-grid.css` (79 baris, 8 KB)
- `css/17-hline.css` (76 baris, 5 KB): 68 LOCK: tombol kunci objek (gembok terbuka = bebas, te…
- `css/18-hline-modal.css` (17 baris, 2 KB)
- `css/19-json-tanda.css` (109 baris, 5 KB)
- `css/20-snr-halaman.css` (75 baris, 8 KB)
