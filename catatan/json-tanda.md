# Tanda JSON -> kotak terkunci (unggah JSON di toolbar Backtest)

Baca kalau mengerjakan: tombol Unggah JSON, kotak penanda candle dari file, laporan JSON vs CSV.
Kode: `js/25-json-tanda.js` (cari "JT-n"), `css/19-json-tanda.css`, `index.html` (`#bt-json`, `#jsonInput`, `#jt-dlg`)

## Alur
- Tombol `#bt-json` (kelas `bt-act`, di `#tools-bt` sesudah Statistik, hanya tampil di mode Backtest) adalah `<label for="jsonInput">` (alasan sama dengan tombol CSV: pemilih file terbuka lewat sentuhan langsung di Android)
- Belum ada tanda: ketuk = pemilih file. Sudah ada tanda: ketukan dicegat (`preventDefault`) dan membuka dialog `#jt-dlg` (ringkasan, daftar masalah, Hapus tanda, Unggah ulang)
- Selesai unggah: tanpa masalah = toast "N kotak dibuat"; ada masalah = dialog laporan langsung terbuka
- Tombol: `.on` (garis bawah hijau) = ada kotak di chart; `.warn` (titik amber) = ada tanda bermasalah

## Format JSON
- Daftar `[ {...}, {...} ]`, atau satu objek, atau satu objek per baris (JSON Lines)
- Tiap objek: `id`, `candle_1` {date `YYYY.MM.DD` (juga `-` dan `/`), time `HH:MM[:SS]`, open, high, low, close}, `candle_2` (boleh kosong = 1 candle)
- Waktu dianggap UTC (sama seperti CSV tanpa zona). `candle_1` wajib valid; objek rusak dilewati dan dihitung "data rusak dilewati"; ditolak kalau tidak ada yang valid; maks 20 MB
- Contoh file asli: `bullish_engulfing_valid.json` (357 tanda, semua 2 candle H1 XAUUSD)

## Kotak
- Digambar lewat primitive sendiri (BUKAN objek rectangle): terkunci (tidak bisa dipilih/geser), tidak ikut statistik Backtest, tidak ikut undo/redo, tidak ikut "Hapus semua gambar". Hapus lewat dialog (ketuk dua kali)
- Kiri-kanan = candle_1..candle_2 (lebar penuh slot candle), atas = high tertinggi, bawah = low terendah, diambil dari candle di chart (bukan dari angka JSON), + `PAD` 3 px
- Lapisan 'bottom' (di belakang candle, di atas grid; kotak rectangle manual tetap di atasnya). Amber = cocok, merah putus-putus = OHLC beda dengan CSV. Label `id` kecil di atas kotak (kalau kotak cukup lebar dan yang terlihat <= 80)
- Bar Replay: kotak baru muncul setelah candle terakhirnya tampil (`candle.dataByIndex`), jadi tidak membocorkan candle ke depan
- Ringan: daftar kotak urut menurut candle kiri, pencarian biner, hanya yang masuk layar digambar
- Kotak ikut tampil di mode Default juga (tombol upload saja yang hanya ada di mode Backtest)

## Pencocokan JSON vs CSV (`resolve()`, JT-3)
- Dicocokkan lewat WAKTU (pencarian biner di `pipsData.full()`)
- Waktu tidak ketemu = kotak TIDAK dibuat, masuk daftar "Waktu tidak ketemu" (dengan keterangan "di luar rentang CSV" atau "tidak ada di CSV")
- Waktu ketemu tapi OHLC beda lebih dari `TOL_POIN` (2 poin; 1 pip = 10 poin, dari `pipsPositionCore.pipSize()`) = kotak tetap dibuat tapi merah putus-putus, masuk daftar "OHLC beda" (JSON vs CSV tiap angka)
- Petunjuk otomatis di dialog: tanda di luar rentang CSV, dan tebakan selisih zona waktu (coba -14..+14 jam; muncul kalau >= 80% cocok)
- Pengguna yang memutuskan menyesuaikan CSV atau JSON. Website tidak mengubah apa pun sendiri
- CSV diganti/dihapus (`pips:data-reload`): kotak dihitung ulang, tombol diperbarui; toast peringatan hanya kalau ada yang bermasalah (ditunda 3 dtk supaya tidak tertimpa toast "CSV dimuat"; dilewati 4 dtk pertama setelah halaman dibuka karena CSV dipulihkan otomatis)

## Simpan
- localStorage `pipsJsonTanda` = `{ n: nama file, i: [[id, [t,o,h,l,c], [t,o,h,l,c] | 0], ...] }` (t = detik UTC). Kotak dihitung ulang tiap data berubah. "Mulai ulang" ikut menghapusnya
- Unggah ulang = mengganti seluruh tanda (tidak menumpuk)

## Yang bisa diutak-atik (konstanta di JT-1)
- `TOL_POIN` (toleransi OHLC), `PAD`, warna `RGB` (ok / warn), `MAX_LIST` (baris masalah di dialog), `MAX_LABEL`
