/* Pips position — v23 (dipecah dari satu file jadi 4: 11-position.js inti, 11a-position-gambar.js, 11b-position-interaksi.js, 11c-position-toolbar.js; perilaku TIDAK berubah. Riwayat versi lama ada di CATATAN.md) */
/* ═══════════════════════════════════════════════════════════════
   OBJEK: POSITION (Long & Short)
   Alur: klik tombol Long -> crosshair muncul -> geser bebas sepuasnya (lepas jari tidak membuat apa-apa)
   -> KETUK SEKALI di chart -> Long/Short jadi di titik crosshair. Lalu bisa dipilih, digeser, dan di-resize (6 pegangan bulat).

   Pola ringan sama seperti rectangle (03-rect.js):
   - Saat jari menyentuh, semua dihitung & digambar di PIKSEL (live). Waktu & harga baru dihitung SEKALI saat jari diangkat.
   - Semua posisi digambar di kanvas chart (primitive), bukan elemen DOM. Per kelompok warna satu kali set warna.
   - Hanya bicara lewat jembatan window.pipsChart / pipsSeries / pipsData. 03-rect.js tidak diubah.

   Bentuk: zona hijau (profit) di atas entry, zona merah (stop) di bawah entry.
   Label (POS-4, hanya tampil saat Long dipilih, bersama pegangan resize): +pips TP di atas garis TP, -pips SL di bawah garis SL (di luar zona), RR "1 : x" tepat di atas garis Entry. 1 pip = 10 poin; poin dibaca dari jumlah desimal data.
   Proyeksi hasil trade (garis putus-putus + pita tebal) ada di js/13-position-proyeksi.js (window.pipsPositionProj), dipanggil dari drawAll di bawah.
   Border KIRI-KANAN tidak ada (menyatu dengan isi); hanya 3 garis datar: TP (hijau), Entry (abu), SL (merah).

   6 pegangan bulat putih (gaya sama dengan pegangan rectangle):
     4 pojok  -> HANYA TP/SL naik-turun (vertikal, lebar tidak berubah)
     kiri-tengah (ujung kiri garis entry)  -> resize BEBAS (sisi kiri + posisi entry; TP & SL tetap di tempatnya)
     kanan-tengah (ujung kanan garis entry) -> HANYA lebar
   Sentuh di dalam kotak = geser seluruh posisi.

   FILE: 11-position.js = POS-1..3 (inti)  |  11a-position-gambar.js = POS-4  |  11b-position-interaksi.js = POS-5..9  |  11c-position-toolbar.js = POS-10.
   Variabel yang dipakai lebih dari satu file ada di window.pipsPositionCore (huruf C di kode). Urutan <script> di index.html WAJIB: 11, 11a, 11b, 11c.

   Daftar isi — cari kode "POS-n":
   POS-1  State, elemen DOM, konfigurasi
   POS-2  Helper koordinat (waktu/harga <-> piksel)
   POS-3  Simpan / muat
   POS-4  Render di kanvas chart
   POS-5  Pilih / batal pilih / hapus + zona sentuh
   POS-6  Crosshair interaktif + membuat posisi saat chart diketuk sekali
   POS-7  Geser & ubah ukuran (6 pegangan)
   POS-8  Tap untuk memilih
   POS-9  API untuk modul lain
   POS-10 Toolbar (geser, salin, hapus) + undo/redo
   ═══════════════════════════════════════════════════════════════ */
(function () {
  const chart = window.pipsChart, candle = window.pipsSeries[0], lineS = window.pipsSeries[1];
  const ts = chart.timeScale(), wrap = document.getElementById('chartWrap');
  const btn = document.querySelector('#sub-bar .tool-btn[data-tool="long"]');
  if (!btn) return;
  const C = window.pipsPositionCore = {};   // wadah variabel bersama untuk 11a / 11b / 11c
  const trig = [{ el: btn, bt: 1, sd: 0 }];   // tombol pemicu gambar posisi: Long mode Analisis (satu-satunya tombol Long; logika backtest). bt=1 -> posisi diberi flag backtest (dihitung di Statistik > Posisi)
  const trigOn = () => trig.some(t => t.el.classList.contains('selected'));

  /* ---------- POS-1: State, elemen DOM, konfigurasi ---------- */
  const KEY = 'pipsLongs';
  const TP_FILL = 'rgba(16,185,129,0.25)', SL_FILL = 'rgba(239,68,68,0.25)';
  const TP_LINE = '#10b981', EN_LINE = '#94a3b8', SL_LINE = '#ef4444';
  /* POS-STYLE: gaya (warna + border) seperti rectangle. tc/to = warna & opacity isi TP, sc/so = warna & opacity isi SL, w = ketebalan garis (px).
     Opacity hanya untuk isi zona; garis TP/SL memakai warna penuh. Garis Entry ikut ketebalan, warnanya tetap abu-abu.
     posisi lama tanpa field gaya = gaya bawaan (ST_BASE). posisi baru memakai pengaturan terakhir (stDef, disimpan saat SIMPAN di halaman pengaturan). */
  const ST_KEY = 'pipsLongStyleDef';
  const ST_BASE = { tc: '#10b981', to: 0.25, sc: '#ef4444', so: 0.25, w: 1 };
  const HEXRE = /^#[0-9a-f]{6}$/i;
  const okA = (v) => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1;
  function cleanSt(s) {   // object {tc,to,sc,so,w} -> salinan bersih, atau null kalau ada yang tidak valid
    if (!s || typeof s !== 'object') return null;
    if (!HEXRE.test(s.tc) || !HEXRE.test(s.sc) || !okA(s.to) || !okA(s.so)) return null;
    if (typeof s.w !== 'number' || !isFinite(s.w) || s.w < 0.5 || s.w > 5) return null;
    return { tc: s.tc.toLowerCase(), to: s.to, sc: s.sc.toLowerCase(), so: s.so, w: s.w };
  }
  const hexA = (h, a) => 'rgba(' + parseInt(h.slice(1, 3), 16) + ',' + parseInt(h.slice(3, 5), 16) + ',' + parseInt(h.slice(5, 7), 16) + ',' + a + ')';
  const stRaw = (o) => ({ tc: o.tc || ST_BASE.tc, to: o.to !== undefined ? o.to : ST_BASE.to, sc: o.sc || ST_BASE.sc, so: o.so !== undefined ? o.so : ST_BASE.so, w: o.w || ST_BASE.w });
  const stCache = new WeakMap();   // gaya siap pakai per posisi; dicek ulang lewat field mentahnya (ikut benar saat undo/redo)
  function stOf(o) {
    const r = stRaw(o), k = r.tc + '|' + r.to + '|' + r.sc + '|' + r.so + '|' + r.w;
    let c = stCache.get(o);
    if (c && c.k === k) return c;
    c = { k: k, tf: hexA(r.tc, r.to), sf: hexA(r.sc, r.so), tl: r.tc, sl: r.sc, w: r.w };
    stCache.set(o, c); return c;
  }
  const setSt = (o, s) => { o.tc = s.tc; o.to = s.to; o.sc = s.sc; o.so = s.so; o.w = s.w; };
  C.stDef = ST_BASE;
  try { C.stDef = cleanSt(JSON.parse(localStorage.getItem(ST_KEY) || 'null')) || ST_BASE; } catch (e) {}
  C.positions = [], C.sel = null, C.live = null, C.gd = null, C.lineMode = false;
  C.on = false;   // crosshair aktif (posisi & titiknya ada di 11b-position-interaksi.js)
  C.lastKey = '';


  /* ---------- POS-2: Helper koordinat ---------- */
  const psw = () => { try { return chart.priceScale('right').width() || 60; } catch (e) { return 60; } };
  const tsH = () => { try { return (ts.height && ts.height()) || 26; } catch (e) { return 26; } };
  const paneW = () => Math.max(0, wrap.clientWidth - psw());
  const paneH = () => Math.max(0, wrap.clientHeight - tsH());
  const X = l => ts.logicalToCoordinate(l), Y = p => candle.priceToCoordinate(p);
  // Peta waktu <-> piksel dibuat sendiri dari dua candle acuan (sama persis dengan rectangle): tidak snap ke candle.
  function tmap() {
    const w = paneW(); if (w < 20) return null;
    let la = ts.coordinateToLogical(0), lb = ts.coordinateToLogical(w);
    if (la === null || lb === null) return null;
    la = Math.round(la); lb = Math.round(lb);
    if (!(lb - la >= 2)) return null;
    const xa = X(la), xb = X(lb);
    if (xa === null || xb === null || !isFinite(xa) || !isFinite(xb) || xb === xa) return null;
    return { la, xa, s: (xb - xa) / (lb - la) };
  }
  const toX = (l, m) => m.xa + (l - m.la) * m.s;
  const toL = (x, m) => { m = m || tmap(); return m ? m.la + (x - m.xa) / m.s : null; };
  const toP = y => candle.coordinateToPrice(y);
  const pos = e => { const r = wrap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cl = a => [Math.max(0, Math.min(paneW(), a[0])), Math.max(0, Math.min(paneH(), a[1]))];
  const clampX = x => Math.max(0, Math.min(paneW(), x));
  const clampY = y => Math.max(0, Math.min(paneH(), y));
  // Geometri piksel satu posisi: { x1, x2, yT (TP), yE (entry), yS (SL) }. Saat disentuh pakai angka live.
  function geo(o, m) {
    if (C.live && C.live.o === o) return C.live;
    m = m || tmap(); if (!m) return null;
    const a = toX(o.l1, m), b = toX(o.l2, m), t = Y(o.sd ? o.ps : o.pt), e = Y(o.pe), s = Y(o.sd ? o.pt : o.ps);   // yT = garis ATAS layar, yS = garis BAWAH layar. Long: atas = TP. Short (o.sd): atas = SL, bawah = TP
    if (t === null || e === null || s === null || !isFinite(a + b + t + e + s)) return null;
    return { x1: Math.min(a, b), x2: Math.max(a, b), yT: t, yE: e, yS: s };
  }
  function handles(b) {   // 6 pegangan: [x, y, kunci-x, kunci-y]. 4 pojok (TP/SL) = HANYA vertikal (kunci-x null)
    return [[b.x1, b.yT, null, 'yT'], [b.x2, b.yT, null, 'yT'], [b.x1, b.yS, null, 'yS'], [b.x2, b.yS, null, 'yS'], [b.x1, b.yE, 'x1', 'yE'], [b.x2, b.yE, 'x2', null]];
  }
  // Piksel sementara -> waktu & harga (dipanggil sekali saat jari diangkat)
  // POS-SNAP: waktu dibulatkan ke candle terdekat (indeks bilangan bulat) HANYA saat jari dilepas. Saat digeser tetap bebas (piksel).
  function snapL(l) {
    const d = window.pipsData && window.pipsData.full ? window.pipsData.full() : null;
    let r = Math.round(l);
    if (d && d.length) r = Math.max(0, Math.min(d.length - 1, r));
    return r;
  }
  function commit(o, L, m) {
    let l1 = toL(L.x1, m), l2 = toL(L.x2, m);
    const pT = toP(L.yT), pe = toP(L.yE), pB = toP(L.yS);
    const pt = o.sd ? pB : pT, ps = o.sd ? pT : pB;   // Short: garis atas = SL, garis bawah = TP
    if ([l1, l2, pt, pe, ps].some(v => v === null || !isFinite(v))) return false;
    l1 = snapL(l1); l2 = snapL(l2);   // kiri & kanan sama-sama nempel ke candle
    if (l1 > l2) { const t = l1; l1 = l2; l2 = t; }
    if (l1 === l2) {   // minimal selebar satu candle
      const d = window.pipsData && window.pipsData.full ? window.pipsData.full() : null;
      if (d && d.length && l2 >= d.length - 1) l1 = l2 - 1; else l2 = l1 + 1;
    }
    o.l1 = l1; o.l2 = l2; o.pt = pt; o.pe = pe; o.ps = ps; return true;
  }

  /* POS-LOCK: kunci objek. Status di Set berdasarkan id objek (bukan di dalam objek), jadi undo/redo tidak ikut membuka/mengunci.
     id ikut tersalin ke snapshot riwayat (lid() dipanggil saat snapshot). Disimpan di localStorage `pipsLongs` indeks ke-8 (1 = terkunci). */
  let uid = 0; const locks = new Set();
  const lid = o => o.id || (o.id = ++uid), isLk = o => !!o && locks.has(o.id);
  /* ---------- POS-3: Simpan / muat ---------- */
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(C.positions.map(o => [o.l1, o.l2, o.pe, o.pt, o.ps, o.pip || 0, o.tc ? [o.tc, o.to, o.sc, o.so, o.w] : 0, o.bt ? 1 : 0, isLk(o) ? 1 : 0, o.sd ? 1 : 0, o.kz ? 1 : 0]))); } catch (e) {} };
  try {
    (JSON.parse(localStorage.getItem(KEY) || '[]') || []).forEach(a => {
      if (a.length >= 5 && a.slice(0, 5).every(isFinite) && Math.abs(a[0]) < 1e5 && Math.abs(a[1]) < 1e5) { const o = { l1: a[0], l2: a[1], pe: a[2], pt: a[3], ps: a[4] }; if (a[5] > 0 && isFinite(a[5])) o.pip = a[5]; if (Array.isArray(a[6])) { const st = cleanSt({ tc: a[6][0], to: a[6][1], sc: a[6][2], so: a[6][3], w: a[6][4] }); if (st) setSt(o, st); } if (a[7] === 1) o.bt = 1; if (a[8] === 1) locks.add(lid(o)); if (a[9] === 1) o.sd = 1; if (a[10] === 1) o.kz = 1; C.positions.push(o); }
    });
  } catch (e) {}
  /* Dibagikan ke file 11a/11b/11c */
  Object.assign(C, { candle, lineS, ts, wrap, btn, trig, trigOn, EN_LINE, ST_KEY, cleanSt, stRaw, stOf, setSt, psw, tsH, paneW, paneH, Y, tmap, toX,
    toL, toP, pos, cl, clampX, clampY, geo, handles, commit, locks, lid, isLk, save });
})();
