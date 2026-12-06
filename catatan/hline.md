# Garis horizontal manual — tombol sub-bar `data-tool="hline"`

Baca kalau mengerjakan: garis horizontal yang digambar sendiri (BUKAN garis Grid otomatis, itu di `catatan/indikator.md`).
Kode: `js/23-hline.js` (cari penanda "HL-n"), `js/24-hline-modal.js` + `css/18-hline-modal.css` + `#hm-page` di `index.html` (halaman pengaturan), `css/17-hline.css`, sedikit di `js/09-csv.js` (`hapusGambar`) dan `index.html` (link css + script).

## Perilaku (v72)
- Alur (v77, SAMA dengan proyeksi Buy/Sell, POS-6 di `js/11b-position-interaksi.js`): nyalakan tombol Garis horizontal di sub-bar -> crosshair muncul di tengah chart (garis putus-putus horizontal + vertikal, titik hijau, label harga di skala kanan + label waktu UTC di skala bawah) -> geser jari = crosshair bergerak RELATIF (seperti trackpad), lepas = crosshair diam -> ketuk sekali (geser <= 8 px, <= 0,5 dtk) = garis jadi di HARGA titik crosshair (bukan titik ketukan), langsung terpilih; tombol mati lagi otomatis. Kode: HL-4 (`drawCross`, `createAt(cy)`); CSS: HL-CSS-1b (disalin dari POS-CSS-2/4, id `#hl-draw`).
- Garis = price line bawaan lightweight-charts (dipasang di seri candle DAN seri line), jadi garis + label harga di skala kanan ikut chart. Warna emerald `#10b981`, tebal 1, solid. (v68) Terpilih dan tidak terpilih tampilannya SAMA; satu-satunya tanda terpilih = handle muncul (`COL_SEL` tidak dipakai lagi).
- Terpilih: SATU handle (titik bulat, area sentuh 36 px) di 80% lebar chart dari kiri sebagai posisi awal (`HX = 0.8`, hitungan dari lebar area chart tanpa skala harga).
- Crosshair VERTIKAL (garis putus-putus + label waktu UTC di skala bawah) hanya muncul selama jari menyentuh handle; lepas jari = hilang. (v67) Selama menyentuh handle, geser jari KIRI-KANAN = crosshair + handle ikut bergeser, label waktu ikut berubah (variabel `hxf`, HL-5); posisi X dipertahankan selama garis masih terpilih; begitu garis batal dipilih (atau pindah ke garis lain) handle kembali ke tempat awal 80% (v71; tidak disimpan ke localStorage). Menyentuh garis (bukan handle) TIDAK memunculkan crosshair.
- Geser garis: sentuh DI MANA SAJA pada garis terpilih (zona `#hline-hit`, +-10 px = `TOL`, lebar selebar chart) lalu seret naik-turun (= ganti harga). Handle juga bisa dipakai menggeser.
- Pilih / batal pilih: ketuk garis (toleransi +-10 px yang sama) = pilih; ketuk tempat lain di chart = batal pilih. Ketukan = jari bergeser <= 8 px dan <= 0,5 dtk. Hanya sentuhan yang mulai di kanvas chart (`#lwChart`) yang dihitung.
- Hapus satu garis: tombol hapus di panel `#hl-tb`, Delete/Backspace (keyboard), atau Undo. Garis terkunci tidak bisa dihapus. Hapus semua: menu tong sampah > "Hapus semua gambar" (ikut dihitung & dihapus lewat `pipsHLine.clearDrawings()` di `09-csv.js`).
- Undo/redo: `pipsHistory.addSource('hline', ...)`. Dicatat: buat, geser (hanya kalau harga berubah), hapus.
- Disimpan di localStorage `pipsHLines` = `[{id, p, k, st}]` (harga, terkunci 0/1, gaya). `st` = `{c: warna #rrggbb, o: opacity 0..1, w: tebal 1-4, s: gaya 0 solid/1 putus/2 titik, lb: label harga 1/0}`; data lama tanpa `st` = gaya bawaan. Gaya terakhir yang di-SIMPAN jadi gaya garis BARU: `pipsHLineStyleDef`. Ganti data CSV TIDAK menghapus garis (belum ada).

## API `window.pipsHLine`
`count()`, `getAll()` -> `[{id, price}]`, `getSelected()`, `clearDrawings()` (tanpa reset riwayat).

## Elemen & CSS
- `#hl-draw` zona gambar (tampil saat tombol menyala), `#hline-hit` zona geser, `#hline-handle` handle, `#hl-vx` crosshair vertikal (`.vl` garis, `.lt` label waktu). Semua anak `#chartWrap`, z-index 4/5.
- `#hline-hit` & `#hline-handle` sudah dimatikan sentuhannya oleh `css/02-replay.css` saat memilih bar replay; `17-hline.css` menambah `#hl-draw` & `#hl-vx`.
- Posisi handle/zona diperbarui dari `updateAllViews()` primitive (tiap chart menggambar ulang), jadi ikut geser/zoom/skala harga di frame yang sama.

## Panel pengaturan (v69 tombol, v70 fungsi)
- `#hl-tb` (HL-3b/HL-3c di js, HL-CSS-5 di css): toolbar seperti objek lain, tampil di tengah atas chart hanya saat garis terpilih. Isi: geser, pensil, salin, kunci, hapus. Mengetuk panel tidak membatalkan pilih garis.
- Kunci (`l.k`): garis tidak bisa digeser harganya (zona `#hline-hit` dimatikan sentuhannya, chart di bawahnya tetap bisa digeser) dan tidak bisa dihapus. Handle + crosshair kiri-kanan tetap jalan. Tombol memakai kelas `.locked` di `#hl-tb` (gembok tertutup, tombol hapus redup). Tersimpan di `pipsHLines`; TIDAK ikut undo/redo.
- Salin: garis baru 24 px di bawah garis terpilih (di atas kalau mentok bawah), tidak terkunci, langsung terpilih; masuk undo/redo.
- Pensil membuka halaman pengaturan (lihat bawah). Belum ada fungsinya: geser panel.

## Halaman pengaturan (v72) — `js/24-hline-modal.js`, `#hm-page`, `css/18-hline-modal.css`
- Dibuka dari pensil di `#hl-tb`. Tampilan meniru halaman Position (`#pm-page`): kelas `.rs-*`, `.pm-fld`, `.pm-bd`, `.pm-sw` dipakai ulang; aturan terikat id disalin ke `18-hline-modal.css` dengan id `#hm-*`.
- PRESISI: Harga (desimal ikut ukuran pip otomatis; harga <= 0 = garis merah, saat selesai mengetik dikembalikan + toast).
- GAYA: Warna (pemilih warna bersama; opacity ikut dipakai ke garis), Ketebalan (slider 1-4 px, kelipatan 1), Gaya garis (Solid | Putus | Titik), Label harga (Tampil | Sembunyi, = label harga di skala kanan).
- Draft mode: chart baru berubah saat SIMPAN; Kembali / ESC = batal. SIMPAN: garis terpilih berubah, masuk undo/redo (hanya kalau ada yang berubah), dan gayanya jadi gaya garis baru. Garis lain tidak berubah. Salin garis membawa gaya aslinya.
- Garis terkunci: isian harga mati (gaya tetap bisa diubah).
- API: `pipsHLine.getSelected()` -> `{id, price, k, st}`; `pipsHLine.applySelected({price, st})`. Warna label harga di skala = warna garis penuh (tanpa opacity), warna teks label otomatis gelap/terang.
- Selected & unselected tetap tampil sama; tombol pensil hanya aktif saat garis terpilih (panel hanya tampil saat itu).

## Belum ada
- Geser panel `#hl-tb`, hapus otomatis saat ganti CSV.
