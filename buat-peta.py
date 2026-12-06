# buat-peta.py — membuat ulang PETA.md dari kode (tanpa token AI).
# Cara pakai: di folder Wpips jalankan  python3 buat-peta.py
# Jalankan lagi setiap kali kode berubah supaya nomor baris di PETA.md tidak meleset.
# File baru? Tambahkan satu baris deskripsi di kamus `desc`. Blok HTML baru? Tambahkan id-nya di `ids`.
import re,glob,os
D=os.path.dirname(os.path.abspath(__file__))+'/'
desc={
'js/01-chart.js':'data contoh, buat chart, tipe chart, jembatan ke replay',
'js/02-replay.js':'bar replay (pilih bar, play, step, kecepatan)',
'js/03-rect.js':'rectangle: gambar, geser, simpan, render, undo hook',
'js/04-fullscreen.js':'tombol layar penuh',
'js/05-fs-landscape.js':'layar penuh + landscape',
'js/06-backtest.js':'mode backtest + halaman probabilitas (Kotak)',
'js/07-rect-modal.js':'modal pengaturan rectangle (draft, SIMPAN)',
'js/08-color-picker.js':'popup pemilih warna',
'js/09-csv.js':'upload CSV, simpan IndexedDB, dialog, Mulai ulang',
'js/10-history.js':'undo/redo (snapshot kotak + posisi Long/Short)',
'js/11-position.js':'Position (Long & Short) 1/4 INTI: state, koordinat, gaya, kunci, simpan/muat (wadah pipsPositionCore)',
'js/11a-position-gambar.js':'Position (Long & Short) 2/4 RENDER: pip, label, gambar di kanvas',
'js/11b-position-interaksi.js':'Position (Long & Short) 3/4 INTERAKSI: pilih, crosshair, geser/resize, tap, API pipsPosition',
'js/11c-position-toolbar.js':'Position (Long & Short) 4/4 TOOLBAR + undo/redo + tombol Short',
'js/12-position-modal.js':'halaman pengaturan Position (Long/Short) (pensil)',
'js/13-position-proyeksi.js':'proyeksi hasil trade (garis & pita di kanvas)',
'js/16-statistik.js':'switch Kotak | Posisi di halaman Statistik',
'js/20-indikator.js':'popup indikator: buka/tutup (tampilan saja)',
'js/21-grid.js':'halaman pengaturan Grid (interaksi form + API pipsGridUI)',
'js/22-grid-garis.js':'logika garis Grid di chart (primitive lapisan bawah, simpan localStorage)',
'js/27-snr-halaman.js':'halaman pengaturan SnR (fractal n bebas, warna, switch, bentuk, ukuran)',
'js/26-snr.js':'indikator SnR non-repainting (fractal 2n+1 bar, titik merah/biru, hidup/mati dari popup Indikator)',
'js/25-json-tanda.js':'unggah JSON penanda candle -> kotak terkunci (baca, cocokkan ke CSV, gambar, laporan, simpan)',
'js/23-hline.js':'garis horizontal manual: buat (ketuk), geser di mana saja pada garis, handle 80% + crosshair vertikal, undo/redo, API pipsHLine',
}
DASH=re.compile(r'^\s*/\*\s*-{3,}\s*(.*?)\s*-*\s*\*/\s*$')
DASH2=re.compile(r'^\s*//\s*-{3,}\s*(.*?)\s*-*\s*$')
NAMED=re.compile(r'^\s*/\*\s*((?:POS|RECT|CSV|JT)-[A-Z]+)\s*:\s*(.*)$')
FUN=re.compile(r'^ {0,2}(?:async\s+)?function\s+([A-Za-z0-9_$]+)')
def clean(t,n=58):
    t=re.sub(r'\s*\*/\s*$','',t).strip(' -:')
    return (t[:n]+'…') if len(t)>n else t
out=[]
out.append('# PETA KODE — Pips (Wpips)\n')
out.append('Daftar bagian & fungsi tiap file, supaya Claude (dan kamu) langsung tahu harus buka bagian mana.')
out.append('(Dibuat otomatis oleh `buat-peta.py`; jalankan ulang setelah kode berubah.)')
out.append('Nomor baris = patokan versi ini. Kalau kode berubah dan nomor meleset, cari lewat penanda (mis. `RECT-5`, `POS-4`) atau nama fungsi.\n')
out.append('Cara pakai: file ini TIDAK perlu ditempel tiap chat. Pakai untuk mencari lokasi, lalu tempel `CATATAN.md` + `catatan/<fitur>.md` + potongan kode dari rentang baris yang dibutuhkan (bukan seluruh file).\n')
out.append('## index.html')
H=open(D+'index.html',encoding='utf-8').read().split('\n')
ids=['top-bar','sub-bar','tools-normal','tools-bt','chartWrap','replay-bar','rp-line','bt-page','btp-pos','rs-page','pm-page','ind-pop','jt-dlg']
hits=[]
for i,l in enumerate(H):
    for x in ids:
        if re.search(r'id="%s"'%x,l): hits.append((i+1,x))
sc=[i+1 for i,l in enumerate(H) if '<script src="js/' in l]
out.append(f'- baris 1-{hits[0][0]-1}: head (font, library chart, `<link>` CSS)')
for k,(n,x) in enumerate(hits):
    out.append(f'- baris {n}: `#{x}`')
out.append(f'- baris {sc[0]}-{sc[-1]}: `<script>` JS (urutan penting; ada blok HTML halaman di sela-selanya)\n')
out.append('## js/')
for f in sorted(glob.glob(D+'js/*.js')):
    rel='js/'+os.path.basename(f)
    L=open(f,encoding='utf-8').read().split('\n')
    if L and L[-1]=='': L=L[:-1]
    kb=os.path.getsize(f)/1024
    out.append(f'\n### {rel} ({len(L)} baris, {kb:.0f} KB) — {desc.get(rel,"")}')
    marks=[]
    for i,l in enumerate(L):
        m=DASH.match(l) or DASH2.match(l)
        if m and m.group(1): marks.append((i+1,clean(m.group(1)))); continue
        m=NAMED.match(l)
        if m: marks.append((i+1,clean(m.group(1)+': '+m.group(2))))
    funs=[(i+1,FUN.match(l).group(1)) for i,l in enumerate(L) if FUN.match(l)]
    if not marks:
        if funs: out.append('- fungsi: '+', '.join(f'`{n}` ({ln})' for ln,n in funs))
        else: out.append('- (tidak ada fungsi level-atas; kode berjalan langsung)')
        continue
    first=marks[0][0]
    pre=[n for ln,n in funs if ln<first]
    out.append(f'- 1-{first-1}: awal file (kepala + kode pembuka)'+(' — fungsi: '+', '.join(f'`{n}`' for n in pre) if pre else ''))
    for k,(ln,t) in enumerate(marks):
        end=marks[k+1][0]-1 if k+1<len(marks) else len(L)
        fs=[n for l2,n in funs if ln<=l2<=end]
        out.append(f'- {ln}-{end}: **{t}**'+(' — '+', '.join(f'`{n}`' for n in fs) if fs else ''))
out.append('\n## css/')
for f in sorted(glob.glob(D+'css/*.css')):
    rel='css/'+os.path.basename(f)
    L=open(f,encoding='utf-8').read().split('\n')
    kb=os.path.getsize(f)/1024
    ms=[]
    for i,l in enumerate(L):
        m=re.match(r'^\s*/\*\s*(?:-{3,}|={3,}|═{3,})\s*(.+?)\s*(?:-{3,}|={3,})?\s*\*/\s*$',l)
        if m: ms.append((i+1,clean(m.group(1),52)))
    s=f'- `{rel}` ({len(L)} baris, {kb:.0f} KB)'
    if ms: s+=': '+'; '.join(f'{ln} {t}' for ln,t in ms)
    out.append(s)
open(D+'PETA.md','w',encoding='utf-8').write('\n'.join(out)+'\n')
