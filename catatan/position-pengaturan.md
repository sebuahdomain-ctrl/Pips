# Pengaturan Long/Short (halaman pensil) — presisi, parameter, gaya

Baca kalau mengerjakan: halaman pengaturan Long/Short, hitung Entry/TP/SL/RR, warna & border.
Kode: `js/12-position-modal.js`, `#pm-page` di `index.html`, `css/12-position-modal.css` (memakai ulang kelas `.rs-*` dari `06-rect-modal.css`)

## Pengaturan Long (v36)
- Halaman `#pm-page` di `index.html`, 3 bagian:
  - PRESISI: Entry, TP, SL, RR
  - PARAMETER: Pips (ukuran 1 pip), Jarak TP, Jarak SL
  - GAYA: Warna TP, Warna SL (lingkaran), Border (slider ketebalan, tampilan sama dengan rectangle)
- Dibuka dari tombol pensil di toolbar Long (`js/12-position-modal.js`). Draft mode seperti rectangle: chart baru berubah saat SIMPAN, Kembali / ESC = batal
- Harga = sumber utama, yang lain dihitung dari harga:
  - ubah harga -> jarak pips dan RR ikut berubah
  - ubah jarak pips -> harga TP / SL ikut berubah (entry tetap)
  - ubah RR -> harga TP berubah (entry & SL tetap); RR = jarak TP / jarak SL
  - ubah Pips -> harga tetap, jarak pips dihitung ulang
- Isian tidak valid (TP <= entry, SL >= entry atau <= 0, jarak <= 0, RR <= 0, pip <= 0): garis merah saat diketik; selesai mengetik -> dikembalikan ke nilai valid terakhir + toast
- Desimal harga = dari ukuran pip otomatis (pip 0.0001 -> 5 desimal). Jarak pips 1 desimal, RR 2 desimal
- Ukuran 1 pip kustom disimpan PER LONG (`o.pip`). Kalau sama dengan otomatis -> tidak disimpan (0), Long tetap mengikuti data. Label pips TP/SL di chart memakai ukuran ini
- localStorage `pipsLongs` = `[l1, l2, entry, tp, sl, pip]` (pip 0 = otomatis; data lama 5 angka tetap terbaca)
- API di `pipsPosition` (11b-position-interaksi.js): `autoPip()`, `getSelected()`, `applySelected({pe, pt, ps, pip})`
- Label di chart (+pips TP, -pips SL, RR) hanya muncul untuk Long yang sedang dipilih (bersama pegangan resize); posisi lain tanpa label
- GAYA (warna TP/SL, border): sudah ada logika di v37 (lihat bawah)

## Gaya Long: warna + border (v37) — `11-position.js` cari "POS-STYLE", `12-position-modal.js` bagian "Gaya"
- Data per posisi: `tc/to` = warna & opacity isi TP, `sc/so` = warna & opacity isi SL, `w` = ketebalan garis (px). posisi lama tanpa field = bawaan (hijau #10b981 / merah #ef4444, opacity 0.25, 1px)
- Warna: klik bulatan -> popup pemilih warna (warna + opacity). Opacity HANYA untuk isi zona (dan pita proyeksi); garis TP/SL warna penuh
- Border: slider 1-3 px kelipatan 0,5 (sama dengan rectangle). Garis TP, Entry, SL ikut tebalnya; garis Entry tetap abu-abu
- SIMPAN: posisi terpilih berubah + jadi pengaturan terakhir (`localStorage pipsLongStyleDef`) untuk posisi BARU. posisi lama lain tidak berubah. Salin posisi membawa gaya aslinya
- `pipsPosition.getSelected()` sekarang juga mengembalikan `st`; `applySelected({..., st})` menerima gaya
- localStorage `pipsLongs` = `[l1, l2, entry, tp, sl, pip, [tc,to,sc,so,w] atau 0]`; data lama tetap terbaca
- `13-position-proyeksi.js` `band()` menerima warna berupa teks ATAU fungsi (indeks Long)
- Belum: label pips TP/SL di chart masih warna tetap (belum ikut warna Long); garis putus proyeksi tetap abu-abu; Short Position

## Switch Default / Kustom: SL di candle masuk (v55) — `13-position-proyeksi.js` `hitOf`, `12-position-modal.js` bagian "Logika candle masuk"
- Masalah: satu candle yang menyentuh Entry sekaligus SL (urutan harga di dalam candle tidak diketahui) selalu dianggap SL, bahkan kalau candle itu juga kena TP.
- Data per posisi: `kz` (1 = Kustom, tidak ada/0 = Default). Dipilih di halaman pensil, bagian PARAMETER, baris "Candle masuk" (kapsul Default | Kustom). Disimpan saat SIMPAN. Posisi baru = Default. Salin posisi membawa `kz`.
- Default: tidak berubah. Candle masuk kena SL = SL (didahulukan dari TP).
- Kustom: HANYA di candle masuk (candle pertama yang menyentuh Entry) SL diabaikan, cuma TP yang dicek. Candle sesudahnya normal (SL tetap SL). Short sama, dibalik.
  - Low <= SL, high = entry (tidak kena TP): lanjut ke candle berikutnya (belum selesai).
  - Low <= SL, high >= TP: hasil TP.
  - SL tidak tersentuh: sama seperti Default.
- `hitOf(d, o, l1, l2, pe, pt, ps, sd, kz)` punya parameter ke-9 `kz` (masuk kunci cache). Dipakai 13 (garis & pita di chart) dan 17 (Statistik), jadi chart dan Statistik selalu sama.
- localStorage `pipsLongs` = `[..., sd, kz]` (indeks ke-10); data lama tanpa indeks ini = Default. `pipsPosition.getAll()` dan `getSelected()` menyertakan `kz`; `applySelected({..., kz})` menerima.
