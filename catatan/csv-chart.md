# CSV & chart — upload data, warna candle

Baca kalau mengerjakan: upload/hapus CSV, "Mulai ulang", tampilan candle.
Kode: `js/09-csv.js`, `js/01-chart.js`, `css/08-csv.css`  (v87: penyimpanan banyak file + time frame, lihat bagian v87 di bawah)

## Upload CSV (v24) — `js/09-csv.js`, cari kode "CSV-n"
- Tombol upload = `<label for="csvInput">` (tanpa `accept`, input tidak `disabled`, tidak `display:none`); baca lewat FileReader + TextDecoder
- Format fleksibel: pemisah `,` `;` tab; nama kolom bebas (time/date/datetime/timestamp, open/o, dst.); tanggal YYYY-MM-DD, DD/MM/YYYY, YYYYMMDD, ada jam, timestamp detik/ms; tanpa zona = UTC; tanpa judul kolom dianggap urutan waktu,open,high,low,close
- Tanggal dengan nama bulan dikenali: 2-jan-2020, 02 Jan 2020, Jan 2, 2020; singkatan Inggris + Indonesia (mei, agu/agt, okt, des) (v74, CSV-7)
- Baris judul di atas header (tanpa pemisah, mis. "XAUUSD Historical Data") dilewati otomatis, maks 10 baris (v73, CSV-6)
- Tanggal ambigu seperti 01/03/2024: urutan dideteksi dari SELURUH file (angka kedua > 12 = bulan/hari, angka pertama > 12 = hari/bulan, tidak ada petunjuk = hari/bulan); `parseTime(s, pref)` menerima 'mdy' (v73, CSV-6)
- Baris rusak dilewati, toast "X baris dilewati"; ditolak kalau kolom tak ketemu, valid < 2 baris, atau baris rusak > baris benar; maks 50 MB
- Disimpan di IndexedDB (`pips-data` / `kv` / `csv`, bentuk Float64Array); dipulihkan saat halaman dibuka; gagal -> data contoh
- Ganti data (upload / hapus CSV) dan ada kotak -> dialog "Hapus semua kotak?": Ya = hapus kotak, Tidak = kotak dibiarkan, ESC = batal
- Setelah data baru dimuat, chart menampilkan 150 candle terakhir (`VIEW_BARS` di `01-chart.js`)
- Tombol tong sampah (`clearCsvBtn`) sekarang = "Mulai ulang" (v25, kode CSV-5): dialog konfirmasi -> hapus localStorage, sessionStorage, semua IndexedDB, cache, service worker -> halaman dimuat ulang otomatis
- Dialog `#csv-ask` dipakai bersama (`showAsk(judul, teks, labelTidak, labelYa, labelTengah?)`; label ke-5 menambah tombol tengah dengan hasil `'mid'` dan menumpuk tombol ke bawah)
- Menu tong sampah (v65) = 3 pilihan: Batal, **Hapus semua gambar** (`hapusGambar()`: hapus kotak + posisi saja lewat `pipsTools.clearDrawings()` & `pipsPosition.clearDrawings()`, lalu 1x `pipsHistory.record()` jadi bisa di-undo; CSV, pengaturan, gembok tidak disentuh), **Mulai ulang** (hapus semuanya seperti sebelumnya)

## Warna candle (v27)
- `js/01-chart.js` (baris ~60, 85, 86): naik teal `#4FA89A`, turun koral lembut `#C97B7B` (tema mata nyaman, kontras rendah)
- Sebelumnya warna bawaan TradingView `#26a69a` / `#ef5350`
- Warna backtest True/False/Netral (`--bt-t/f/n`) sengaja tidak diubah

## Banyak file + time frame (v87, tugas 1-2 dari 6) — `js/09-csv.js`
Rencana lengkap (6 tugas, ringan -> berat): 1 deteksi TF, 2 simpan banyak file, 3 upload banyak sekaligus, 4 halaman "Kelola Data", 5 tombol pilih TF, 6 gambar terpisah per file/TF. Keputusan: gambar per file/TF sendiri; tiap file = satu TF (label otomatis, boleh diubah); halaman penuh Kelola Data + tombol TF kecil di bar atas.
Yang SUDAH ada (tugas 1-2):
- **CSV-8 deteksi TF** (`detectTf(data)` -> `{sec, label}`, `labelOf(sec)`; juga di `window.pipsCsv`): sec = median jarak waktu antar candle (akhir pekan/libur tidak mengganggu). Label: harus dekat kelipatan bulat unit (toleransi 5%): W/D/H/M + angka (M1, M5, M15, M30, M90, H1, H4, D1, D2, W1), 28-31 hari = MN1, selain itu `<n>s`; <2 candle = `?`
- **CSV-2/CSV-9 penyimpanan**: DB `pips-data`, toko `kv` (sama seperti dulu, tanpa naik versi DB). Kunci: `index` (daftar `{id, name, tf, sec, auto, n, from, to, saved}`; `auto`=1 label dari deteksi, 0 diubah pengguna), `active` (id aktif), `f:<id>` (isi `{name, n, buf, saved}`, format sama dengan dulu). Kunci lama `csv` dimigrasi otomatis jadi satu entri lalu dihapus (satu transaksi; gagal = data lama utuh; data lama rusak = dibuang)
- Daftar di memori (`files`, `activeId`) hanya diubah SETELAH transaksi berhasil; tiap perubahan = satu transaksi
- Upload: `fileAdd(data, name)` MENAMBAH entri dan menjadikannya aktif; nama sama (tanpa beda huruf besar/kecil) = menimpa entri lama (label TF buatan pengguna dipertahankan). Toast sekarang memuat TF: "CSV dimuat: 120 candle · D1"
- Buka halaman: pulihkan file aktif; isi rusak -> entri dibuang lalu coba file lain; tidak ada -> data contoh
- `window.pipsFiles` (untuk tugas 3-5): `ready` (promise), `list()`, `activeId()`, `data(id)`, `setActive(id)`, `remove(id)`, `rename(id, nama)`, `setTf(id, label)` (label kosong = balik ke deteksi otomatis). `setActive`/`remove` hanya mengubah penyimpanan, TIDAK memuat ke chart (itu tugas 4-5)
- "Mulai ulang" tetap menghapus seluruh database (semua file ikut hilang); "Hapus semua gambar" tidak menyentuh file
Belum ada: tampilan daftar file (tugas 4), upload banyak file sekaligus (tugas 3), tombol TF (tugas 5), gambar terpisah per file (tugas 6: sebelum itu, ganti file = kotak/posisi/garis masih satu set bersama dan bisa melenceng; dialog "Hapus semua kotak?" saat upload masih berlaku).
Tes: dijalankan di Chromium asli (deteksi TF 16 kasus, migrasi data lama, upload 2 file, nama sama menimpa, reload memulihkan aktif, rename/setTf/hapus, data rusak) — semua lulus.

## Tombol time frame (tugas 5 dari 6) — `js/09-csv.js` (CSV-10), `css/08-csv.css`, `index.html` (`#tfBtn`)
- Tombol teks polos di bar atas (setelah tong sampah, diapit garis pemisah). Label = time frame data yang tampil (`tfNow()`: pakai label file aktif kalau cocok, kalau tidak `detectTf` dari data); belum ada CSV = label data contoh
- Menu dropdown (`#tf-pop`, dipasang di `body` supaya tidak terpotong bar) hanya bisa dibuka kalau file tersimpan punya lebih dari 1 time frame berbeda (`tfOptions()`). Satu TF = satu pilihan (file terbaru); urut dari TF kecil ke besar; yang aktif diberi centang
- Pilih TF = `fileData(id)` -> `applyData(data, false)` -> `fileSetActive(id)`. Gambar (kotak/posisi/garis) TIDAK dihapus (tugas 6, gambar terpisah per TF, belum ada)
- `tfRender()` dipanggil setelah upload dan setelah data tersimpan dipulihkan. `pipsFiles.tf()` = label TF yang sedang tampil
- Belum ada: upload banyak file sekaligus (tugas 3), halaman Kelola Data (tugas 4)


## Halaman daftar CSV (v17, kode CSV-11 di `js/09-csv.js`, gaya `.cp-*` di `css/08-csv.css`)
- Tombol upload: belum ada file = langsung pilih file (seperti dulu); sudah ada file = buka halaman `#csv-page` (daftar file).
- Baris: nama, label TF, jumlah candle, rentang bulan. File tampil ditandai hijau + centang. Sentuh baris = tampilkan di chart (lewat `tfPick`), halaman menutup.
- Titik tiga: ubah nama, ubah label TF (kosong = otomatis), hapus. Hapus file aktif = pindah ke file lain; daftar kosong = data contoh.
- Tombol "Unggah CSV baru" membuka pemilih file; setelah berhasil, halaman menutup (`pgDone`).
- Dropdown TF di bar atas tetap 1 pilihan per TF (file terbaru).
- Upload banyak file sekaligus (v18, `onFiles`): input `csvInput` pakai `multiple`; file dibaca berurutan, yang gagal dilewati dan dihitung di toast, semua yang berhasil disimpan, file terakhir yang berhasil jadi yang tampil.
