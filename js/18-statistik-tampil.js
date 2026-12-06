/* ================================================================
   STATISTIK POSISI — BAGIAN TAMPILAN
   Mengisi #ps-wrap (di index.html, #btp-pos) dari hasil 17-statistik-hitung.js.
   Kelas CSS = css/13-statistik.css (semua ps-*). Kalau ANGKA salah, cek 17. Kalau TAMPILAN salah, cek file ini.
   Dirender ulang tiap kali tombol "Posisi" di halaman Statistik diketuk (tidak live).
   Waktu di riwayat = UTC (sama seperti bar replay).
================================================================ */
(function () {
  'use strict';
  const H = window.pipsStatHitung;
  const wrap = document.getElementById('ps-wrap'), sw = document.getElementById('btp-s2');
  if (!H || !wrap || !sw) return;

  // ---------- format angka (koma desimal, minus tipografis) ----------
  const abs = Math.abs;
  const num = (v, d) => (v === null || v === undefined || !isFinite(v)) ? '\u2013' : v.toFixed(d === undefined ? 1 : d).replace('.', ',');
  const sgn = (v, d) => (v === null || v === undefined || !isFinite(v)) ? '\u2013' : (v < 0 ? '\u2212' : '+') + abs(v).toFixed(d === undefined ? 1 : d).replace('.', ',');
  const cls = v => (v > 0 ? 'ps-pos' : v < 0 ? 'ps-neg' : '');
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const p2 = v => (v < 10 ? '0' : '') + v;
  function tgl(sec) {   // detik UTC -> "04 Okt, 21:40"
    const d = new Date(sec * 1000);
    return p2(d.getUTCDate()) + ' ' + BLN[d.getUTCMonth()] + ', ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes());
  }
  function dur(s) {     // detik -> "35m" / "2j 41m" / "1h 03j" (h = hari)
    if (s === null || s === undefined || !isFinite(s)) return '\u2013';
    const m = Math.round(s / 60), h = Math.floor(m / 60), mm = m % 60;
    if (h >= 24) return Math.floor(h / 24) + 'h ' + p2(h % 24) + 'j';
    return h > 0 ? h + 'j ' + p2(mm) + 'm' : mm + 'm';
  }
  const row = (a, b) => '<div class="ps-fr"><span>' + a + '</span><b class="ps-m">' + b + '</b></div>';
  const rowC = (a, b, c) => '<div class="ps-fr"><span>' + a + '</span><b class="ps-m ' + c + '">' + b + '</b></div>';

  // ---------- kurva akumulasi pips (SVG) ----------
  function kurva(cv) {
    const n = cv.length, X0 = 6, X1 = 300, Y0 = 150, Y1 = 10, F = 'font-family="JetBrains Mono, monospace" font-size="10" fill="#5f736a"';
    if (!n) return '<p class="ps-note mid" style="padding:28px 0">Belum ada data</p>';
    const lo = Math.min(0, Math.min.apply(null, cv)), hi0 = Math.max(0, Math.max.apply(null, cv)), hi = hi0 === lo ? lo + 1 : hi0;
    const Y = v => Y0 - (v - lo) / (hi - lo) * (Y0 - Y1);
    const X = i => (n === 1 ? X0 : X0 + i * (X1 - X0) / (n - 1));
    const col = cv[n - 1] >= 0 ? '#10b981' : '#ef4444';
    const pts = cv.map((v, i) => X(i).toFixed(1) + ' ' + Y(v).toFixed(1));
    const line = 'M' + pts.join('L'), z = Y(0).toFixed(1);
    const area = line + 'L' + X(n - 1).toFixed(1) + ' ' + z + 'L' + X(0).toFixed(1) + ' ' + z + 'Z';
    const mid = (lo + hi) / 2;
    return '<svg class="ps-chart" viewBox="0 0 340 170" role="img" aria-label="Kurva akumulasi pips">' +
      '<defs><linearGradient id="psGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".25"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<g stroke="#1c2622"><line x1="6" x2="300" y1="150" y2="150"/><line x1="6" x2="300" y1="80" y2="80"/><line x1="6" x2="300" y1="10" y2="10"/></g>' +
      (lo < 0 ? '<line x1="6" x2="300" y1="' + z + '" y2="' + z + '" stroke="#5f736a" stroke-dasharray="3 3"/>' : '') +
      '<text x="306" y="153" ' + F + '>' + num(lo, 0) + ' p</text><text x="306" y="83" ' + F + '>' + num(mid, 0) + ' p</text><text x="306" y="13" ' + F + '>' + num(hi, 0) + ' p</text>' +
      (n > 1 ? '<path d="' + area + '" fill="url(#psGr)"/><path d="' + line + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round"/>'
             : '<circle cx="' + X0 + '" cy="' + Y(cv[0]).toFixed(1) + '" r="3.5" fill="' + col + '"/>') +
      '<text x="6" y="166" ' + F + '>#1</text><text x="300" y="166" text-anchor="end" ' + F + '>#' + n + '</text></svg>';
  }

  // ---------- bangun seluruh halaman (string HTML) ----------
  function bangun(s, info) {
    const n = s.n, none = n === 0;
    const wr = s.winrate === null ? 0 : s.winrate;
    const bar = '<div class="ps-bar"><i style="width:' + wr + '%;background:var(--g)"></i><i style="width:' + (none ? 0 : 100 - wr) + '%;background:var(--r)"></i></div>';
    const effTxt = s.eff === null ? '\u2013' : num(s.eff, 2);
    const cur = s.cur ? '<b class="ps-m ' + (s.cur.win ? 'ps-pos' : 'ps-neg') + '">' + s.cur.len + (s.cur.win ? ' Win' : ' Loss') + '</b>' : '<b class="ps-m">\u2013</b>';
    const last = s.trades.slice(-15);
    const lw = last.filter(t => t.win).length;
    const chips = last.length ? last.map((t, i) =>
      '<span class="ps-chip ' + (t.win ? 'w' : 'l') + (i === last.length - 1 ? ' cur' : '') + '" title="Trade #' + t.id + ': ' + (t.win ? 'Win' : 'Loss') + ' (' + sgn(t.pips, 0) + ' pips, ' + t.side.toUpperCase() + ')">' + (t.win ? 'W' : 'L') + '</span>').join('')
      : '<span class="ps-note">Belum ada posisi yang kena TP/SL</span>';
    const rows = s.trades.slice(-5).reverse().map(t =>
      '<tr><td><div class="ps-m">#' + t.id + '</div><div class="ps-sub">' + tgl(t.t) + '</div></td>' +
      '<td><span class="ps-ty ' + (t.side === 'buy' ? 'b' : 's') + '">' + t.side.toUpperCase() + '</span></td>' +
      '<td class="ps-m">' + dur(t.hold) + '</td>' +
      '<td class="ps-m"><span style="color:var(--dim)">1:</span>' + num(t.rr, 2) + '</td>' +
      '<td class="r ps-m ' + (t.win ? 'ps-pos' : 'ps-neg') + '">' + sgn(t.pips, 1) + ' pips</td>' +
      '<td class="r"><span class="ps-pill ' + (t.win ? 'w' : 'l') + '"><i></i>' + (t.win ? 'Hit TP' : 'Hit SL') + '</span></td></tr>').join('')
      || '<tr><td colspan="6" class="ps-sub" style="text-align:center;padding:18px">Belum ada posisi yang kena TP/SL</td></tr>';
    const sw_ = s.streakWin, sl_ = s.streakLoss;
    const catatan = 'Dihitung dari ' + n + ' posisi Buy/Sell yang sudah kena TP/SL pada candle yang tampil.' +
      (info.belum ? ' ' + info.belum + ' posisi belum kena TP/SL, tidak dihitung.' : '');

    return '' +
      '<button type="button" class="ps-csv" id="ps-csv"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12"/><polyline points="7 11 12 16 17 11"/><path d="M5 20h14"/></svg><span>Unduh data CSV</span><small class="ps-m">' + n + ' posisi Buy/Sell</small></button>' +

      '<div class="ps-grid k">' +
      '<div class="ps-c"><div class="ps-top"><span class="ps-lab">Winrate</span><span class="ps-tag">' + (none ? '\u2013' : num(wr) + '%') + '</span></div>' +
        '<div class="ps-val ps-m">' + (none ? '\u2013' : num(wr) + '%') + '<small>/ ' + n + ' trade</small></div>' + bar +
        '<div class="ps-leg ps-m"><span class="ps-pos">' + s.win + ' Win</span><span class="ps-neg">' + s.loss + ' Loss</span></div></div>' +
      '<div class="ps-c"><div class="ps-top"><span class="ps-lab">Total Pips</span><span class="ps-tag">Net</span></div>' +
        '<div class="ps-val ps-m"><span class="' + cls(s.totalPips) + '">' + (none ? '0,0' : sgn(s.totalPips)) + '</span><small>pips</small></div>' +
        '<div class="ps-rows">' + rowC('Dari TP', none ? '0,0' : sgn(s.fromTp), 'ps-pos') + rowC('Dari SL', none ? '0,0' : sgn(-s.fromSl), 'ps-neg') + row('Buy / Sell', s.buy + ' / ' + s.sell) + '</div></div>' +
      '<div class="ps-c"><div class="ps-top"><span class="ps-lab">Average RR</span></div>' +
        '<div class="ps-val ps-m">' + (s.avgRR === null ? '\u2013' : '<small>1 :</small>' + num(s.avgRR, 2)) + '</div>' +
        '<div class="ps-rows">' + rowC('Profit Factor', s.pf === Infinity ? '\u221E' : num(s.pf, 2), s.pf > 1 ? 'ps-pos' : s.pf !== null && s.pf < 1 ? 'ps-neg' : '') +
          row('Expectancy', s.expectancy === null ? '\u2013' : sgn(s.expectancy) + ' pips') + '</div></div>' +
      '<div class="ps-c"><div class="ps-top"><span class="ps-lab">Avg Holding</span></div>' +
        '<div class="ps-val ps-m">' + dur(s.holdAvg) + '</div>' +
        '<div class="ps-rows">' + row('Tercepat', dur(s.holdMin)) + row('Terlama', dur(s.holdMax)) + row('Rata-rata candle', s.candleAvg === null ? '\u2013' : '\u2248 ' + Math.round(s.candleAvg) + ' candle') + '</div></div>' +
      '</div>' +

      '<div class="ps-c"><h3 class="ps-h">Target &amp; Risiko<span>Rata-rata pips</span></h3><div class="ps-two">' +
        '<div class="ps-bx g"><div class="ps-nm"><span>Average TP</span><i style="background:var(--g)"></i></div><div class="ps-big ps-m ps-pos">' + sgn(s.avgTp) + '<small>pips</small></div><div class="ps-rows">' + row('Tertinggi', sgn(s.maxTp)) + '</div></div>' +
        '<div class="ps-bx r"><div class="ps-nm"><span>Average SL</span><i style="background:var(--r)"></i></div><div class="ps-big ps-m ps-neg">' + (s.avgSl === null ? '\u2013' : sgn(-s.avgSl)) + '<small>pips</small></div><div class="ps-rows">' + row('Terburuk', s.maxSl === null ? '\u2013' : sgn(-s.maxSl)) + '</div></div>' +
        '</div>' +
        '<div class="ps-chead"><span>Efisiensi TP vs SL (' + (s.eff === null ? '\u2013' : effTxt + ' : 1') + ')</span><span class="ps-m">' + (none ? '\u2013' : num(wr, 0) + '% / ' + num(100 - wr, 0) + '%') + '</span></div>' +
        bar.replace('<div class="ps-bar">', '<div class="ps-bar" style="margin-top:0">') +
        '<p class="ps-note" style="margin-top:12px">' + (s.eff === null ? 'Butuh minimal 1 Win dan 1 Loss untuk membandingkan jarak TP dan SL.' : 'Rata-rata jarak TP kamu <b class="ps-m ps-pos">' + effTxt + 'x</b> lebih besar dari SL.') + '</p></div>' +

      '<div class="ps-c"><h3 class="ps-h">Consecutive Streak<span>Saat ini: ' + cur + '</span></h3><div class="ps-two">' +
        '<div class="ps-bx g"><div class="ps-nm"><span class="ps-pos">Max Consecutive Profit</span></div><div class="ps-big ps-m ps-pos">' + (sw_ ? sw_.len : 0) + '<small>trade</small></div><div class="ps-rows">' + rowC('Akumulasi pips', sw_ ? sgn(sw_.pips) : '\u2013', 'ps-pos') + row('Rata-rata streak', s.streakWinAvg === null ? '\u2013' : num(s.streakWinAvg) + ' trade') + '</div></div>' +
        '<div class="ps-bx r"><div class="ps-nm"><span class="ps-neg">Max Consecutive Loss</span></div><div class="ps-big ps-m ps-neg">' + (sl_ ? sl_.len : 0) + '<small>trade</small></div><div class="ps-rows">' + rowC('Akumulasi drawdown', sl_ ? sgn(sl_.pips) : '\u2013', 'ps-neg') + row('Rata-rata streak', s.streakLossAvg === null ? '\u2013' : num(s.streakLossAvg) + ' trade') + '</div></div>' +
        '</div>' +
        '<div class="ps-chead"><span>' + (last.length ? last.length : 15) + ' trade terakhir (terbaru di kanan)</span><span class="ps-m">' + lw + 'W / ' + (last.length - lw) + 'L</span></div>' +
        '<div class="ps-chips">' + chips + '</div></div>' +

      '<div class="ps-c"><h3 class="ps-h">Kurva Akumulasi Pips<span>' + n + ' posisi</span></h3>' + kurva(s.curve) + '</div>' +

      '<div class="ps-c"><h3 class="ps-h">Riwayat Posisi<span>' + Math.min(5, n) + ' dari ' + n + '</span></h3><div class="ps-tw"><table>' +
        '<thead><tr><th>ID &amp; Waktu</th><th>Tipe</th><th>Holding</th><th>R : R</th><th class="r">Hasil</th><th class="r">Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +

      '<p class="ps-note mid">' + catatan + '</p>';
  }

  function render() {
    const info = H.ambil();
    wrap.innerHTML = bangun(H.statistik(info.trades), info);
  }

  sw.addEventListener('click', render);   // dihitung ulang tiap halaman Posisi dibuka
  window.pipsStatTampil = { bangun: bangun, render: render };
})();
