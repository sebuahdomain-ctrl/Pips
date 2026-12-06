# Long & Short Position — mesin, bentuk, label, ukuran awal

Baca kalau mengerjakan: Long/Short di chart (gambar, geser, snap, label, proyeksi).
Kode: `js/11-position.js` + `js/11a-position-gambar.js` + `js/11b-position-interaksi.js` + `js/11c-position-toolbar.js` (satu mesin dipecah 4, lihat bagian v56 paling bawah), `js/13-position-proyeksi.js`, `css/11-position.css`

## Long Position (v29) — `js/11*-position-*.js` (4 file) + `css/11-position.css`, cari kode "POS-n"
- Tombol: `data-tool="long"` di sub-bar. Alur: klik Long -> crosshair buatan sendiri (gerak relatif seperti trackpad) -> ketuk sekali -> Long jadi di titik crosshair, langsung terpilih.
- Bentuk: isi hijau (TP) di atas, merah (SL) di bawah; 3 garis datar (TP, Entry, SL) SOLID 1px. 6 pegangan bulat: 4 pojok = TP/SL naik-turun saja, kiri-tengah = resize bebas (sisi kiri + entry), kanan-tengah = lebar saja. Sentuh dalam kotak = geser.
- SNAP: bebas saat digeser; begitu dilepas (dan saat baru dibuat) sisi kiri & kanan menempel ke candle terdekat (hanya waktu; harga tetap bebas). Dibatasi di rentang candle, lebar minimal 1 candle. Kode: `snapL()` + `commit()`.
- Toolbar `#pos-tb` (POS-10): tampil saat posisi terpilih; gaya sama dengan toolbar rectangle (CSS disalin dari RECT-CSS-2). Isi: pegangan geser, salin (geser 3 candle), hapus. Tidak ada tombol Ubah (Long belum punya modal). Posisi diingat di `pipsLongTbPos` (awalnya ikut `pipsRectTbPos3`).
- Undo/redo: `10-history.js` sekarang punya `pipsHistory.addSource(nama, {get, restore, canOperate})`. Satu langkah = rectangle + Long sekaligus. Dicatat: buat, geser/resize (hanya kalau berubah), salin, hapus. `03-rect.js` TIDAK diubah.
- Ganti data CSV: hitungan dialog "Hapus semua kotak?" menjumlahkan rectangle + Long; Ya = keduanya dihapus (`09-csv.js`, `pipsPosition.clearAll()`).
- Disimpan di localStorage `pipsLongs` (waktu logical bulat + harga entry/TP/SL). API: `window.pipsPosition` = { count(), clearAll(), getAll() }.
- v30: toolbar Long punya tombol pensil (`.e`, urutan: geser, pensil, salin, hapus) - baru tombol, klik belum melakukan apa-apa. Salin posisi disamakan dengan rectangle: geser 24px piksel (kanan-bawah, kalau mentok kiri-atas), lalu snap ke candle lewat `commit()`.
- Belum ada: isi tombol pensil / modal pengaturan Long, Short Position, hasil backtest otomatis dari Long.
- Prototipe tidak lagi dipakai; fokus ke Wpips.

## Label Long (v31, 11a-position-gambar.js POS-4)
- Label pips TP (hijau, di atas garis TP), SL (merah, di bawah garis SL), RR `1 : x` (putih, di atas garis Entry).
- 1 pip = 10 poin. 1 poin dibaca dari jumlah desimal data (2 desimal -> pip 0.1, 3 -> 0.01, 5 -> 0.0001).
- Label dihitung dari harga, ikut berubah saat Long digeser/di-resize.

## Ukuran awal Long di landscape (v39) — `js/11b-position-interaksi.js` cari "LW_R"
- Landscape = lebar area chart > tinggi area chart (tidak tergantung fullscreen)
- Landscape: lebar 14% (`LW_R`), TP naik 21% (`LTP_R`), SL turun 14% (`LSL_R`), lebar minimal 40px
- Portrait: tetap semula (lebar 25%, TP 12%, SL 8%)
- Hanya memengaruhi posisi BARU; posisi lama dan salinan tidak berubah
- (v38 sempat pakai batas 18 candle, sudah diganti)

## Short Position (v45) — mesin SAMA dengan Long (`js/11*-position-*.js`), objek diberi flag `sd = 1`; tidak ada file `15-short.js` (nomor 15 masih kosong)
- Tombol: mode Analisis `data-tool="short"` (didaftarkan di akhir `11c-position-toolbar.js` dengan `{bt:1, sd:1}`; sejak v81 tombol Sell backtest `bt-sell` dan `14-bt-buysell.js` sudah dihapus). Alur gambar sama dengan Long (crosshair -> ketuk sekali). Titik tengah crosshair tetap hijau (Long dan Short)
- Visual dibalik: garis/zona ATAS layar = SL (merah), BAWAH = TP (hijau). Harga tetap bermakna TP/SL: Long `SL < entry < TP`, Short `TP < entry < SL`
- Geometri piksel `geo()`: `yT` = garis ATAS layar, `yS` = garis BAWAH layar (bukan lagi selalu TP/SL). Pegangan, geser, snap, batas, hit-test tidak berubah karena bekerja berdasarkan atas/bawah. `commit()` memetakan atas/bawah -> TP/SL sesuai `sd`
- Label: garis atas = label SL (merah, nilai negatif), garis bawah = label TP (hijau, positif); RR tetap `1 : x`. Warna TP/SL di pengaturan tetap berarti TP/SL (Short: warna TP dipakai di zona bawah)
- Proyeksi (`13-position-proyeksi.js` `hitOf(..., sd)`): Short kena SL kalau high >= SL, kena TP kalau low <= TP; SL tetap didahulukan kalau satu candle kena dua-duanya. Sudah diuji lewat unit test Node (pure function)
- Pengaturan (`12-position-modal.js`): pensil di toolbar yang sama; validasi & hitung jarak/RR mengikuti arah (judul halaman jadi "Short Position"). `pipsPosition.applySelected` juga memvalidasi per arah
- localStorage `pipsLongs` = `[..., bt, lk, sd]` (indeks ke-10 = 1 untuk Short); data lama tanpa field itu = Long. Salin Short tetap Short. `pipsPosition.getAll()` kini punya `side: long|short`
- Kunci objek, undo/redo, hapus semua saat ganti CSV: berlaku sama untuk Short
- Belum: hasil otomatis Buy/Sell ke halaman Statistik. Belum diuji di browser (CDN chart tidak bisa dimuat di lingkungan pembuatan), baru cek sintaks + unit test proyeksi

## Warna label RR (v46) — `js/11a-position-gambar.js` `drawLabels(..., rrCol)` + lambda di `drawAll`
- Berlaku Long dan Short. Warna label RR ikut zona tujuan garis proyeksi: garis di atas entry -> warna zona atas (Long: TP, Short: SL); di bawah entry -> zona bawah (Long: SL, Short: TP). Warna penuh dari gaya Long (`tl`/`sl`), jadi ikut berubah kalau warna TP/SL diganti di pengaturan
- Tidak ada garis proyeksi (belum ada candle menyentuh entry) atau garis persis di level entry -> abu gelap bawaan (`LBL_RR`)

## Dipecah jadi 4 file (v56) — HANYA memindah kode, perilaku sama persis
- Dulu satu file `11-position.js` (609 baris). Sekarang:
  - `11-position.js` (±150 baris) = INTI: POS-1 (konfigurasi, gaya), POS-2 (koordinat), POS-LOCK, POS-3 (simpan/muat)
  - `11a-position-gambar.js` (±130) = POS-4: pip, label, `compute`, `drawAll`, primitive di chart
  - `11b-position-interaksi.js` (±250) = POS-5..9: pilih/batal/hapus, crosshair & buat Long, geser/resize, tap, API `window.pipsPosition`; juga elemen DOM zona sentuh (`#pos-draw`, `#pos-hit`) dan ukuran awal (`LW_R` dst)
  - `11c-position-toolbar.js` (±100) = POS-10: toolbar `#pos-tb`, undo/redo (`record`), tombol Short
- Urutan `<script>` di index.html WAJIB: 11, 11a, 11b, 11c (lalu 14, 12). 11 membuat `window.pipsPositionCore`; tiga file lain berhenti sendiri kalau wadah itu tidak ada.
- Cara file saling bicara: semua lewat `window.pipsPositionCore` (di kode: huruf `C`).
  - Variabel yang berubah-ubah dan dipakai >1 file selalu ditulis `C.nama`: `C.positions`, `C.sel`, `C.live`, `C.gd`, `C.on`, `C.lineMode`, `C.lastKey`, `C.stDef`.
  - Fungsi/konstanta yang dibagi: dibagikan di baris `Object.assign(C, {...})` di akhir file pemiliknya, lalu diambil di awal file pemakai (`const { ... } = C;`).
  - Rujukan KE DEPAN (file lebih awal memanggil fungsi file lebih akhir) ditulis `C.nama(...)`: `C.kick` (11a -> 11b), `C.hideTb`, `C.layoutTb`, `C.syncLk`, `C.record` (11b -> 11c).
- Menambah kode baru: taruh di file yang sesuai POS-n-nya. Kalau fungsi/variabel baru dipakai file lain, tambahkan ke `Object.assign(C, {...})` di akhir file pemiliknya dan ke `const { ... } = C;` di file pemakai. Variabel baru yang diubah-ubah dan dipakai >1 file: jadikan `C.nama`, deklarasikan sekali di 11-position.js.
- Cara pecah dibuktikan lewat tes di browser tiruan: skenario sama (buat Long/Short/Buy/Sell, geser, resize 6 pegangan, salin, kunci, hapus, undo/redo, tap, applySelected, mode garis, muat ulang) dijalankan di versi lama dan baru, hasil (data, localStorage, perintah gambar kanvas) identik.

## Penamaan (v57) — "Long" diganti "Position"
- Alasan: satu mesin untuk Long dan Short (Short = flag `sd = 1`), jadi nama "Long" menyesatkan.
- File: `11-long.js` -> `11-position.js`, `11a-long-gambar` -> `11a-position-gambar`, `11b-long-interaksi` -> `11b-position-interaksi`, `11c-long-toolbar` -> `11c-position-toolbar`, `12-long-modal` -> `12-position-modal`, `13-long-proyeksi` -> `13-position-proyeksi`, `14-bt-posisi` -> `14-bt-buysell`; CSS `11-long` -> `11-position`, `12-long-modal` -> `12-position-modal`; catatan `long-short.md` -> `position.md`, `long-pengaturan.md` -> `position-pengaturan.md`.
- Kode: `window.pipsLong` -> `pipsPosition`, `pipsLongCore` -> `pipsPositionCore`, `pipsLongProj` -> `pipsPositionProj`, `C.longs` -> `C.positions`, `longSel` -> `trigOn`, riwayat undo/redo sumber `'long'` -> `'position'`.
- Penanda: `LONG-n` -> `POS-n`, `LONG-CSS-n` -> `POS-CSS-n`. Elemen: `#long-tb/-draw/-hit` -> `#pos-tb/-draw/-hit`; halaman pengaturan `#ls-*` -> `#pm-*` (pm = position modal); tombol sub-bar backtest `data-tool="bt-long"/"bt-short"` -> `"bt-buy"/"bt-sell"`. Tombol Default `data-tool="long"` / `"short"` tetap.
- Statistik: `pipsPosHitung/Tampil/Csv` -> `pipsStatHitung/Tampil/Csv` (supaya tidak mirip `pipsPosition`).
- TIDAK diganti (data lama harus tetap kebaca): kunci localStorage `pipsLongs`, `pipsLongStyleDef`, `pipsLongTbPos`; label di layar "Long Position" / "Short Position".

## Crosshair khusus handle (v59, disempurnakan v60) — `js/11a-position-gambar.js` (garis, cari `hq`), `js/11b-position-interaksi.js` cari "POS-7b" (`hxShow`, `hxHide`, `C.hxDraw`, `drawCross`); CSS `#pos-hx` di `css/11-position.css`
- Saat salah satu dari 6 handle bulat diseret (resize), muncul crosshair khusus: garis putus-putus horizontal DAN vertikal (selalu dua-duanya), label harga di skala kanan, label waktu di skala bawah. Hilang saat jari diangkat / batal pilih. TIDAK ada titik hijau: handle sendiri yang jadi titiknya.
- v60: garis digambar di KANVAS chart (`drawAll` di 11a) tepat di pusat handle yang diseret (nomor handle disimpan di `C.gd.hi` saat sentuh), jadi satu frame & satu koordinat dengan handle (tidak bisa meleset/telat). Label harga & waktu tetap DOM (`#pos-hx`, isinya cuma `.lg-p` dan `.lg-t`) karena letaknya di luar kanvas (skala), diperbarui dari dalam `drawAll` lewat `C.hxDraw(x, y)`.
- Titiknya = posisi handle sekarang: sumbu yang bisa bergerak ikut jari, sumbu yang terkunci tetap (pojok = hanya vertikal yang bergerak, kanan-tengah = hanya horizontal, kiri-tengah = bebas). Label waktu menunjukkan candle di bawah handle (waktu menempel ke candle baru saat dilepas).
- Geser seluruh posisi (sentuh di dalam kotak) TIDAK punya crosshair.
- Terpisah dari crosshair bawaan chart (tertutup zona sentuh `#pos-hit`) dan dari `#pos-draw` (crosshair saat membuat posisi, masih pakai garis DOM + titik hijau). Cara menggambar label dipakai bersama lewat `drawCross(g, x, y)`.
