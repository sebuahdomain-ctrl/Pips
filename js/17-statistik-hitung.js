/* ================================================================
   STATISTIK POSISI — BAGIAN HITUNGAN (tidak menyentuh DOM)
   Dipakai 18-statistik-tampil.js. Kalau angka salah, cek file INI. Kalau tampilan salah, cek 18.

   Alur:
   1) ambil()      = baca semua posisi Buy/Sell (Long/Short berflag bt) + candle yang tampil, tentukan hasil tiap posisi
   2) statistik(t) = dari daftar trade -> semua angka halaman Posisi (fungsi murni, gampang diuji)

   Aturan (sudah diputuskan):
   - Hanya posisi dari tombol Buy/Sell mode Backtest (flag bt). Long/Short mode Default tidak dihitung.
   - Hasil = sama persis dengan garis proyeksi di chart (pakai pipsPositionProj.hitOf): mulai dari candle pertama
     yang menyentuh Entry, lalu cek tiap candle; kena dua-duanya di satu candle -> SL didahulukan.
     Kecuali posisi diset Kustom (o.kz): di candle masuk SL diabaikan (lihat js/13-position-proyeksi.js).
   - Posisi yang belum kena TP/SL (atau belum ada candle menyentuh Entry) TIDAK dihitung, cuma dicatat jumlahnya.
   - Pakai candle yang sedang tampil (ikut bar replay), jadi hasil tidak "mengintip" candle yang masih tersembunyi.
   - Holding = waktu candle kena TP/SL dikurangi waktu candle pertama yang menyentuh Entry (detik, UTC).
     Satu candle yang sama = 0. Jumlah candle = selisih indeks keduanya.
   - Pips: Win = +jarak TP, Loss = -jarak SL (dalam pip; pip kustom per posisi kalau ada, kalau tidak otomatis).
   - Urutan & nomor trade (#1, #2, ...) = menurut waktu masuk (candle pertama menyentuh Entry). Sama waktu: urutan digambar.
   Hasil dihitung ulang tiap halaman Posisi dibuka (tidak live).
================================================================ */
(function () {
  'use strict';

  // ---------- 1) Ambil data & tentukan hasil tiap posisi ----------
  // Hasil: { trades: [...], belum: jumlah posisi bt yang belum selesai, total: semua posisi bt }
  // Satu trade: { id, side: 'buy'|'sell', t (detik, waktu masuk), tx (detik, waktu keluar), hold (detik), candles, rr, pips (bertanda), win, entry, tp, sl }
  function ambil() {
    const kosong = { trades: [], belum: 0, total: 0 };
    const L = window.pipsPosition, P = window.pipsPositionProj, S = window.pipsSeries;
    if (!L || !L.getAll || !P || !P.hitOf || !S || !S[0] || !S[0].data) return kosong;
    const d = S[0].data();   // candle yang sedang tampil (ikut replay)
    if (!d || !d.length) return kosong;
    const auto = L.autoPip();
    const out = { trades: [], belum: 0, total: 0 };
    const mentah = [];
    L.getAll().forEach((o, urut) => {
      if (!o.bt) return;
      out.total++;
      const sd = o.side === 'short' ? 1 : 0;
      const h = P.hitOf(d, null, o.l1, o.l2, o.entry, o.tp, o.sl, sd, o.kz);
      if (!h || (h.p !== o.tp && h.p !== o.sl)) { out.belum++; return; }   // belum kena TP/SL
      const win = h.p === o.tp;
      const pip = o.pip > 0 ? o.pip : auto;
      const tpPips = Math.abs(o.tp - o.entry) / pip, slPips = Math.abs(o.entry - o.sl) / pip;
      if (!isFinite(tpPips + slPips) || !d[h.s] || !d[h.i]) { out.belum++; return; }
      mentah.push({
        urut: urut, side: sd ? 'sell' : 'buy', t: d[h.s].time,
        hold: Math.max(0, d[h.i].time - d[h.s].time), candles: h.i - h.s,
        rr: slPips > 0 ? tpPips / slPips : null,
        pips: win ? tpPips : -slPips, win: win,
        tx: d[h.i].time, entry: o.entry, tp: o.tp, sl: o.sl   // waktu keluar (detik) + harga, dipakai CSV (19-statistik-csv.js)
      });
    });
    mentah.sort((a, b) => a.t - b.t || a.urut - b.urut);
    mentah.forEach((m, i) => { m.id = i + 1; delete m.urut; });
    out.trades = mentah;
    return out;
  }

  // ---------- 2) Semua angka statistik dari daftar trade ----------
  const jumlah = a => a.reduce((s, v) => s + v, 0);
  const rata = a => (a.length ? jumlah(a) / a.length : null);

  // Pecah urutan trade jadi "run" beruntun: [{ win, len, pips }]
  function runs(trades) {
    const r = [];
    trades.forEach(t => {
      const z = r[r.length - 1];
      if (z && z.win === t.win) { z.len++; z.pips += t.pips; } else r.push({ win: t.win, len: 1, pips: t.pips });
    });
    return r;
  }
  // Run terpanjang di antara yang menang / kalah (sama panjang: ambil yang pips-nya lebih besar efeknya)
  function terpanjang(rs, win) {
    let b = null;
    rs.forEach(z => { if (z.win === win && (!b || z.len > b.len)) b = z; });
    return b;
  }

  function statistik(trades) {
    const n = trades.length;
    const wins = trades.filter(t => t.win), loss = trades.filter(t => !t.win);
    const fromTp = jumlah(wins.map(t => t.pips));          // total pips dari TP (positif)
    const fromSl = -jumlah(loss.map(t => t.pips));         // total pips dari SL (dibuat positif)
    const rs = runs(trades), mw = terpanjang(rs, true), ml = terpanjang(rs, false);
    const rrs = trades.map(t => t.rr).filter(v => v !== null && isFinite(v));
    const holds = trades.map(t => t.hold);
    const avgTp = rata(wins.map(t => t.pips)), avgSl = loss.length ? fromSl / loss.length : null;
    let cum = 0;
    return {
      n: n, win: wins.length, loss: loss.length,
      winrate: n ? wins.length / n * 100 : null,
      totalPips: fromTp - fromSl, fromTp: fromTp, fromSl: fromSl,
      buy: trades.filter(t => t.side === 'buy').length, sell: trades.filter(t => t.side === 'sell').length,
      avgRR: rata(rrs),
      pf: fromSl > 0 ? fromTp / fromSl : (fromTp > 0 ? Infinity : null),   // Infinity = tidak ada Loss
      expectancy: n ? (fromTp - fromSl) / n : null,
      holdAvg: rata(holds), holdMin: n ? Math.min.apply(null, holds) : null, holdMax: n ? Math.max.apply(null, holds) : null,
      candleAvg: rata(trades.map(t => t.candles)),
      avgTp: avgTp, maxTp: wins.length ? Math.max.apply(null, wins.map(t => t.pips)) : null,
      avgSl: avgSl, maxSl: loss.length ? -Math.min.apply(null, loss.map(t => t.pips)) : null,   // positif; "terburuk"
      eff: avgTp !== null && avgSl ? avgTp / avgSl : null,                                     // jarak TP rata-rata : SL rata-rata
      streakWin: mw ? { len: mw.len, pips: mw.pips } : null,
      streakLoss: ml ? { len: ml.len, pips: ml.pips } : null,                                   // pips negatif
      streakWinAvg: rata(rs.filter(z => z.win).map(z => z.len)),
      streakLossAvg: rata(rs.filter(z => !z.win).map(z => z.len)),
      cur: rs.length ? { win: rs[rs.length - 1].win, len: rs[rs.length - 1].len } : null,
      curve: trades.map(t => (cum += t.pips)),                                                  // akumulasi pips setelah tiap trade
      trades: trades
    };
  }

  window.pipsStatHitung = { ambil: ambil, statistik: statistik };
})();
