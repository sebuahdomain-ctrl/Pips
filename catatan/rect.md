# Rectangle (kotak) — data, pengaturan, kategori backtest, performa

Baca kalau mengerjakan: kotak/rectangle, modal pengaturan kotak, kategori True/False/Netral.
Kode: `js/03-rect.js`, `js/07-rect-modal.js`, `css/03-rect.css`, `css/06-rect-modal.css`

## Rectangle (03-rect.js) — cari kode "RECT-n"
- RECT-1 state & gaya (`styleDef`, `applyStyle`, `styleOf`)
- RECT-4 simpan/muat (localStorage)
- RECT-5 render kanvas (`compute`, `paintRect`, `drawAll`)
- RECT-8 mode gambar, RECT-9 geser/ubah ukuran
- RECT-11 API `pipsTools`

## Data rectangle
- `{ l1, p1, l2, p2, k, name, fill, color, opacity, lineStyle }`
- l = posisi waktu (logical index, boleh pecahan), p = harga
- k = jenis: r biasa, t True, f False, n Netral
- Data lama tanpa field gaya tetap jalan (pakai nilai bawaan)

## localStorage
- `pipsRects` = semua rectangle
- `pipsRectStyleDef` = Default Baru (isi, warna, opacity, garis)
- `pipsRectTbPos3` = posisi toolbar
- `pipsBtColors` = warna True/False/Netral

## Aturan modal pengaturan
- Modal bekerja di salinan (draft). Chart baru berubah saat SIMPAN.
- Kembali / ESC = batal.
- Waktu di modal pakai UTC (sama seperti bar replay).

## Sudah selesai
- Modal pengaturan rectangle lengkap (nama, harga, tanggal, isi, warna, opacity, garis)
- Render rectangle sesuai gaya (solid / dashed / dotted)

## Ganti kategori kotak backtest (v19)
- Toolbar backtest cuma 1 tombol gambar kotak (`data-bt="n"`): kotak baru selalu lahir Netral
- Ikon tombol = persegi sempurna, ukuran & tebal garis sama dengan ikon probabilitas; disentuh = hijau aksen (`--emerald-soft`) sampai kotak tergambar (CSS: `05-backtest.css` baris `.selected`)
- Toolbar kotak (`#rect-tb`) punya tombol ikon `.k` (hanya muncul untuk kotak t/f/n) -> menu `#rect-km` di bawahnya -> pilih True/False/Netral
- Ganti kategori = "ganti tas": jenis `k` berubah, warna/isi/opacity/garis ikut pengaturan jenis baru (`stampDef`); posisi, ukuran, nama manual tetap
- Urutan beruntun tetap urutan digambar (`getSeq`), tidak berubah saat kategori diganti
- Desain: tombol kategori di toolbar = ikon cincin biasa (tanpa panah, tanpa latar abu-abu); ikon cincin (lingkaran + centang/silang/strip, warna lewat `--ck`), menu berjudul "Kategori" dengan keterangan tiap baris, kategori aktif ditandai titik hijau
- JS: `03-rect.js` cari "RECT-7b" (`openKm`, `closeKm`, `placeKm`, `setKind`). CSS: `03-rect.css` bagian "RECT-CSS-4"

## Nama bawaan kotak (03-rect.js `defName`)
- Rectangle biasa: `Rectangle N`
- Backtest: `<Jenis> <nomor per jenis>_<nomor urut semua kotak backtest>`, mis. `True 1_1`, `False 1_2`, `Netral 1_3`
- Dihitung ulang otomatis (hapus satu kotak, sisanya bergeser). Kalau nama disimpan sama persis dengan nama bawaan, tetap dianggap otomatis

## Perbaikan lag banyak kotak (v28) — `js/03-rect.js`
- RECT-5 (gambar kotak): gaya tiap kotak di-cache (`stOf`, WeakMap) dan dicek ulang lewat field mentahnya, jadi ganti warna/isi/garis atau warna True/False/Netral otomatis terhitung ulang. Tidak ada lagi objek gaya + parse warna tiap frame
- RECT-5: kotak solid berisi digambar dengan 1 `fillRect` (hasil piksel sama persis dengan isi-dalam + border). Warna/ketebalan/pola yang sama tidak dipasang ulang antar kotak (`ps`)
- RECT-6 (loop kotak terpilih): tidak lagi jalan tiap frame terus-menerus. Posisi zona sentuh & toolbar dihitung saat ada kabar (`kick()`: chart digambar ulang, kelas `<body>` berubah, layar diubah ukurannya) + jaring pengaman 4x per detik (`beat`)
- Diuji terpisah di Chromium (CPU diperlambat 6x, 300-600 kotak): gambar kanvas identik piksel per piksel, perilaku pilih/geser/zoom/ganti warna/seret/gambar baru sama dengan versi lama
- Hasil ukur: kerja JS + perintah gambar per frame turun ±50%, beban saat diam (kotak terpilih) turun ±85%. Total waktu per frame hanya turun sedikit (5-9%) karena sisanya adalah biaya mewarnai piksel kotak transparan
- Kalau masih berat dengan ratusan kotak: langkah berikutnya = simpan gambar semua kotak ke kanvas tersembunyi lalu cukup digeser saat chart digeser mendatar (belum dikerjakan)

## Menggambar pakai gaya terakhir (v57) — `js/03-rect.js` RECT-8
- Saat jari mulai menyentuh (`pointerdown`), kotak langsung diberi gaya terakhir jenisnya (`stampDef`), jadi warna/isi/opacity/garis/ketebalan saat menggambar sama dengan hasil akhir. Dulu baru dipasang saat jari diangkat, jadi selama menggambar selalu biru bawaan.
