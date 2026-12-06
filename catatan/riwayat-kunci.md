# Undo/Redo & Kunci objek (berlaku untuk kotak DAN Long/Short)

Baca kalau mengerjakan: undo/redo, gembok, atau apa pun yang menyentuh dua jenis objek sekaligus.
Kode: `js/10-history.js`, `js/03-rect.js` (RECT-12, RECT-LOCK), `js/11-position.js` (POS-LOCK; hook undo/redo ada di `js/11c-position-toolbar.js`)

## Undo / Redo (v26, bertahap) — `js/03-rect.js`, cari "RECT-12"
- Cara kerja: tiap aksi selesai -> snapshot semua rectangle ke tumpukan (`hist`); undo/redo pindah snapshot lalu pulihkan
- `record()` = catat langkah baru (buang redo), `touch()` = ubah keadaan sekarang tanpa langkah baru
- Maks 50 langkah (`HMAX`), hanya di memori (reset saat reload), toggle UI (fullscreen/panel backtest) tidak dicatat
- Tombol: `#btn-undo`, `#btn-redo` (index.html), mati otomatis kalau tidak ada riwayat (CSS `.tool-btn:disabled`)
- API uji: `pipsTools.undo()`, `pipsTools.redo()`, `pipsTools.histInfo()`
- `clearAll()` (ganti data CSV) mereset riwayat
- TAHAP 2 SELESAI: gambar, hapus, salin (copySel) sudah dicatat
- TAHAP 3 (belum): geser/resize -> di `endDrag` ganti `touch()` jadi `record()`
- TAHAP 4 (belum): warna/gaya (`applySelected`), ganti kategori (`setKind`) -> ganti `touch()` jadi `record()`; ganti tipe chart candle↔line belum ada hook
- TAHAP 5 (belum): shortcut Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z

## Kunci objek (v44) — `js/03-rect.js` cari "RECT-LOCK", `js/11-position.js` cari "POS-LOCK", CSS: bagian "LOCK" di `03-rect.css` & `11-position.css`
- Tombol gembok `.l` di toolbar `#rect-tb` (kotak, termasuk kotak backtest) dan `#pos-tb` (Long, termasuk Buy backtest), posisi tepat sebelum tombol Hapus. Gembok terbuka = bebas, tertutup = terkunci (latar hijau tipis). Short & garis horizontal belum punya toolbar, jadi belum ada tombolnya
- Terkunci: tidak bisa digeser, diubah ukurannya, atau dihapus (tombol Hapus redup + Delete/Backspace diabaikan). Pegangan bulat disembunyikan. Zona sentuh (`#rect-hit` / `#pos-hit`) dimatikan, jadi sentuhan tembus ke chart (chart tetap bisa digeser); tap objek tetap memilih, tap kosong tetap batal pilih
- Tetap jalan saat terkunci: pensil (pengaturan), ganti kategori, salin. Salinan lahir TIDAK terkunci. Catatan: lewat pengaturan Long (pensil) harga entry/TP/SL masih bisa diubah
- Status kunci disimpan di `Set` berdasarkan `id` objek (`lid()`, `isLk()`), bukan di dalam objek. `id` ikut tersalin ke snapshot undo/redo, jadi undo/redo tidak membuka/mengunci apa pun dan tombol kunci tidak membuat langkah riwayat
- localStorage: `pipsRects` = field `lk:1` di objek gaya (indeks ke-6 tiap kotak); `pipsLongs` = indeks ke-9 (`1` = terkunci); data lama tanpa field itu = tidak terkunci
- `clearAll()` (ganti data CSV) ikut mengosongkan kunci
- Belum diuji di browser (CDN chart tidak bisa dimuat di lingkungan pembuatan), baru cek sintaks
