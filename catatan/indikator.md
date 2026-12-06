# Indikator — tombol top bar + popup daftar

Baca kalau mengerjakan: tombol Indikator, popup daftar indikator, nanti logika indikator di chart.
Kode: `index.html` (`#btn-indikator`, `#ind-pop`, `#gr-page`), `css/15-indikator.css`, `css/16-grid.css`, `js/20-indikator.js`, `js/21-grid.js`, `js/22-grid-garis.js`, `js/26-snr.js`

## v82: popup jadi daftar baris + toggle on/off
- Popup `#ind-pop` sekarang daftar baris (`.ind-list` > `.ind-row`), BUKAN kartu grid. Urutan: Grid, SnR, Supertrend, RSI, MACD, Bollinger Bands. Tiap baris = simbol (`button.ind-ic`, `data-set`) + nama + toggle (`button.ind-sw`, role switch). Baris aktif = kelas `on`
- Tinggi daftar pas 4 baris (`max-height: 208px` = 4 x 52px); baris ke-5 dst. digulir (`overflow-y: auto`, `touch-action: pan-y`)
- Sentuh SIMBOL = pengaturan indikator: Grid membuka `#gr-page` (`js/21-grid.js`, `js/22-grid-garis.js` memasang klik di `.ind-ic[data-set="grid"]`). SnR dan 4 indikator lain belum punya halaman pengaturan (simbol tidak berbuat apa-apa)
- Sentuh bagian lain baris = toggle on/off (`js/20-indikator.js` IND-2). Popup tidak menutup. Status dibaca ulang tiap popup dibuka
  - Grid: `window.pipsGrid.isOn()/setOn(v)` (dari `js/22-grid-garis.js`); setOn menyimpan ke `pipsGrid` dan mengisi ulang form. Belum pernah SIMPAN = toggle on memakai nilai bawaan `DEF`
  - SnR: `window.pipsSnr.isOn()/setOn(v)` (tersimpan `pipsSnr`). Kartu `ind-tile`, kelas `ind-on`, dan toast "SnR aktif" dihapus
  - Supertrend, RSI, MACD, Bollinger: toggle tampilan saja, status hanya di memori (hilang saat refresh), belum ada logika
- Bagian di bawah yang menyebut "kartu" / `ind-tile` / grid 2 kolom = riwayat lama (sebelum v82)

## Status (v61): TAMPILAN SAJA
- Ketuk tombol Indikator (`#btn-indikator`) di top bar -> popup `#ind-pop` muncul di tengah layar (modal, latar gelap 55%)
- Tutup: tombol X (`#ind-close`), ketuk area gelap di luar kartu, atau ESC. Tombol Indikator menyala emerald selama popup terbuka (`body.ind-open`)
- Isi: 6 kartu dalam grid 2 kolom, tiap kartu = ikon + nama: Grid, Supertrend, SnR, RSI, MACD, Bollinger Bands (v78: Moving Average diganti SnR atas permintaan pengguna; RSI, MACD, Bollinger Bands pilihan Claude, boleh diganti)
- Kartu `button.ind-tile` punya `data-ind` (grid, supertrend, snr, rsi, macd, bb) tapi BELUM ada aksi apa pun
- Gaya: mockup C (kartu grid dengan ikon); warna dari tema (`--bg-panel`, `--line`, `--emerald-soft`); z-index 72 (di atas halaman 70/71, di bawah pemilih warna 75)

## Menyusul
- Aksi ketuk kartu (tambah/hapus indikator di chart), daftar indikator aktif, pengaturan per indikator

## Halaman pengaturan Grid (v62): TAMPILAN SAJA
- Ketuk kartu Grid (`data-ind="grid"`) -> popup daftar tertutup, halaman penuh `#gr-page` terbuka (z-index 73)
- Isi: STATUS (switch "Grid aktif"), PARAMETER (switch mode Koordinat | Pips, teks petunjuk, 2 baris input, Jumlah garis), GARIS (bulatan warna, slider tebal 1-3 px kelipatan 0,5, pilihan putus-putus/titik/solid). Tanpa preview
- Switch "Grid aktif" mati -> isi PARAMETER meredup (tidak bisa disentuh); judul PARAMETER tetap
- Blok mode statis: teks petunjuk dan baris input kedua mode ditumpuk (`.gr-stack`, grid satu sel) jadi tinggi tetap dan posisi tidak bergeser; ganti mode = kotak penanda meluncur + isi geser & pudar (0,25 dtk)
- Kembali / ESC = tutup halaman dan buka lagi daftar indikator; SIMPAN = tutup halaman saja (belum menyimpan)
- Belum ada: simpan pengaturan, garis grid di chart. Semua nilai hanya di tampilan
- Gaya disamakan dengan modal rectangle (kelas `gr-*` sendiri, tidak memakai `rs-*`). Kode: `js/21-grid.js` cari "GR-n"

## Logika Grid (v63): garis di chart — `js/22-grid-garis.js`
- Garis horizontal digambar lewat primitive di kanvas chart, lapisan BAWAH (di belakang candle & objek). Pola sama dengan rectangle/position (primitive di candle + line, aktif sesuai tipe chart)
- Garis muncul setelah SIMPAN; tersimpan di localStorage `pipsGrid` (tetap ada setelah refresh). Switch "Grid aktif" mati lalu SIMPAN = garis hilang. Kembali/ESC tanpa SIMPAN = perubahan dibuang (form dikembalikan ke nilai tersimpan saat halaman dibuka lagi)
- Jumlah garis = TOTAL (termasuk garis acuan). Sisa dibagi dua, ke atas dapat pembulatan ke atas
  - Koordinat: Koordinat 1 = garis ATAS, Koordinat 2 = garis BAWAH, jarak = K1 - K2; garis diteruskan ke atas dari K1 dan ke bawah dari K2. K1 harus > K2 (kalau tidak: toast, halaman tetap terbuka)
  - Pips: garis di titik tengah, jarak = pips x ukuran 1 pip otomatis (sama dengan `pipSize()` di 11a: 1 pip = 10 poin dari desimal data); jarak harus > 0
- Ringan: tanpa loop sendiri (digambar saat chart menggambar ulang); hanya garis yang masuk layar dihitung (rentang indeks dari harga atas/bawah layar); satu path + satu stroke; jarak antar garis di layar < 4 px = tidak digambar
- `js/21-grid.js` menyediakan `window.pipsGridUI.get()/set()` (baca/isi form). Tombol SIMPAN dicegat 22 pada fase capture supaya validasi jalan sebelum halaman menutup
- Warna garis (v64): bulatan warna `#gr-dot` membuka pemilih warna bersama (`window.pipsColorPicker`, sama seperti rectangle & position) lengkap dengan opasitas (bawaan 100%); disimpan di `pipsGrid` sebagai `col` + `op`. ESC saat pemilih warna terbuka hanya menutup pemilih, bukan halaman Grid

## Indikator SnR (v79, diperbarui v80): logika di chart — `js/26-snr.js`
- Sumber: `Support_and_Resistance.mq4` (MT4). Logika & tampilan sama persis (v80: titik menempel di ujung ekor)
- Fractal 5 bar, perbandingan ketat (High/Low bar tengah harus lebih ekstrem dari 2 bar kiri dan 2 bar kanan). Fractal atas -> Resistance = High-nya; fractal bawah -> Support = Low-nya; tanpa fractal baru, level lama dibawa ke kanan. Titik muncul di tiap candle (bulat, jari-jari 2 px, Resistance `#FF0000`, Support `#0000FF`), digambar lewat primitive (lapisan normal) di kanvas chart
- `step(i)` hanya memakai candle 0..i. Fractal di bar j baru dikenali di bar j+2, tapi level baru digambar mulai bar j (ujung ekor): saat terkonfirmasi, titik di bar j & j+1 diisi level baru (sama seperti MT4). v79 sempat memulai titik di bar j+2 sehingga melayang dari ujung ekor, ditolak pengguna di v80. Selain 2 titik itu, titik yang sudah tergambar tidak pernah berubah. Level baru baru bisa dipakai trading mulai bar j+2
- Ikut data yang sedang tampil, termasuk Replay: event `pips:data-set` (ganti data / mundur), `pips:data-push` (maju 1 candle), `pips:data-reload` (CSV/data contoh). Candle baru dihitung incremental (sekali per candle)
- Hidup/mati: ketuk kartu SnR di popup (popup menutup + toast). Kartu aktif diberi kelas `ind-on` (garis emerald). Tersimpan di localStorage `pipsSnr` = `{on}`. Bawaan mati. Tidak ada halaman pengaturan: MT4 asli hanya punya input alert (belum dibuat), warna & ukuran titik tetap
- Uji logika (node, 3000 candle acak): hasil sama persis dengan MT4 penuh, setiap awal level tepat di High/Low bar fractal, dan menambah data tidak mengubah titik yang sudah lewat 2 bar
- Belum ada: alert close di atas Resistance / di bawah Support, parameter periode fractal

## Halaman pengaturan SnR (v83): TAMPILAN SAJA — `js/27-snr-halaman.js`, `css/20-snr-halaman.css`
- Ketuk simbol SnR (`.ind-ic[data-set="snr"]`) di popup -> popup menutup, halaman penuh `#sn-page` terbuka (z-index 73, kelas `sn-*`, gaya disamakan dengan halaman Grid). Kembali/ESC = balik ke daftar; SIMPAN = tutup halaman saja
- Isi (5 pengaturan): FRACTAL = pilihan 2 | 3 | 4 (candle kiri-kanan, bawaan 2 = 5 bar); LEVEL = baris Resistance dan Support, masing-masing bulatan warna (pemilih warna bersama, bawaan `#ff0000` / `#0000ff`) + switch tampilkan; TAMPILAN = pilihan Titik | Garis + slider ukuran 1-4 px (bawaan 2px; label jadi "Tebal garis" saat Garis dipilih)
- BELUM ada logika: nilai tidak disimpan dan tidak mengubah indikator di `js/26-snr.js` (fractal tetap 5 bar, merah/biru, titik 2 px). Switch hidup/mati SnR tetap di popup Indikator
- Menyusul: sambungkan form ke `pipsSnr` (simpan), periode fractal ke SNR-2, warna/ukuran/bentuk ke SNR-3, saklar Resistance/Support ke penggambaran

## v84: rapi halaman SnR + Fractal input bebas
- `#sn-page` dibagi 3 kartu (`.sn-card`): FRACTAL, LEVEL, TAMPILAN; tiap baris `.sn-row` = label kiri + kontrol kanan. Bentuk Titik|Garis dan slider ukuran sekarang satu kartu
- FRACTAL: bukan lagi pilihan 2/3/4 tapi `<input id="sn-fr" type=number>` bebas (bawaan 2, minimal 1, batas aman 999) + tombol - / +. Nilai tidak sah (kosong/<1) kembali ke nilai sah terakhir saat blur/Enter. Teks `#sn-fr-sub` menampilkan total candle = 2n+1
- Masih tampilan saja (belum tersambung ke js/26-snr.js), sama seperti v83

## v85: logika TAMPILAN halaman SnR (fractal BELUM)
- `js/26-snr.js` (SNR-1, SNR-3, SNR-5): gaya `{rOn, sOn, cR, oR, cS, oS, shape, size}` tersimpan di localStorage `pipsSnr` bersama `on` (bawaan: keduanya tampil, merah/biru opasitas 1, titik, 2 px). API baru `pipsSnr.getStyle()` / `setStyle(o)`
- Titik = bulatan jari-jari `size` px per candle; Garis = poligaris bersambung selama ada level (putus di NaN), lebar `size` px. Opasitas lewat `globalAlpha`. Level yang switch-nya mati tidak digambar
- `js/27-snr-halaman.js` (SNP-5): halaman dibuka -> form dibaca dari `getStyle`; SIMPAN -> `setStyle` lalu tutup; Kembali/ESC -> buang perubahan
- Menyusul: input Fractal (angka bebas) ke hitungan SNR-2

## v86: logika periode fractal SnR
- `js/26-snr.js` (SNR-1, SNR-2, SNR-5): gaya punya kunci `fractal` (n, bawaan 2, min 1, maks 999, tersimpan di `pipsSnr`). Fractal = n candle kiri + n candle kanan, perbandingan ketat; n=2 sama persis dengan versi sebelumnya (MT4)
- `step(i)`: j = i - n, dicek saat i >= 2n; fractal j terkonfirmasi di bar j+n, lalu bar j .. i-1 diisi level baru (n titik), titik lain tidak berubah. Pemeriksaan berhenti dini kalau atas & bawah sama-sama gugur
- `setStyle({fractal})` yang mengubah n -> `recalc()` hitung ulang semua level dari candle yang sedang ada (ikut Replay). Perubahan gaya lain tidak menghitung ulang
- `js/27-snr-halaman.js` (SNP-5): `load` mengisi input dari `getStyle().fractal`; SIMPAN mengirim `fractal: F`. Kembali/ESC membuang perubahan
- Level baru baru bisa dipakai trading mulai bar j+n (semakin besar n, semakin telat konfirmasinya)
