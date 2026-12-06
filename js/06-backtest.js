/* ================================================================
   MODE BACKTEST: switch Analisis/Backtest, halaman probabilitas
================================================================ */
(function () {
  const T = window.pipsTools;
  const body = document.body, root = document.documentElement;
  const sw = document.getElementById('bt-switch');
  const prob = document.getElementById('bt-prob');
  const page = document.getElementById('bt-page');
  const pageBody = document.getElementById('btp-body');
  if (!T || !sw || !prob || !page) return;

  // ---- warna kotak: selalu warna default (menu pengaturan warna sudah dihapus) ----
  T.setColors(T.defaultColors());
  const c0 = T.getColors();
  ['t', 'f', 'n'].forEach(k => root.style.setProperty('--bt-' + k, c0[k]));

  // ---- switch mode: Analisis <-> Backtest ----
  function setMode(on) {
    body.classList.toggle('bt-mode', on);
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
    T.prepareReplayPick();   // tool yang sedang aktif dimatikan
  }
  sw.addEventListener('click', () => setMode(!body.classList.contains('bt-mode')));

  // ---- halaman probabilitas: dihitung dari kotak backtest asli, hanya saat halaman dibuka ----
  function render() {
    const fmt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
    const pct = (v, d) => d ? fmt(v / d * 100) + '%' : '\u2013';
    const seq = (T.getSeq ? T.getSeq() : []).map(k => k.toUpperCase());   // urutan digambar
    const cnt = { t: 0, f: 0, n: 0 }; seq.forEach(k => cnt[k.toLowerCase()]++);
    const tot = cnt.t + cnt.f + cnt.n, tf = cnt.t + cnt.f;
    const runs = [];
    seq.filter(k => k !== 'N').forEach(k => { const r = runs[runs.length - 1]; if (r && r.k === k) r.len++; else runs.push({ k, len: 1 }); });
    const best = k => runs.filter(r => r.k === k).reduce((a, r) => r.len > a ? r.len : a, 0);
    const cur = runs[runs.length - 1];

    const cell = (lb, k, v) => '<div class="cell" role="button" tabindex="0" data-k="' + k + '" style="--c:var(--' + k + ')"><div class="lb">' + lb + '</div><div class="v num">' + v + '</div><div class="p num">' + pct(v, tot) + '</div></div>';
    const streak = (lb, k) => '<div class="sc" style="--c:var(--' + k + ')"><div class="lb"><i></i>' + lb + '</div>' +
      '<div class="row"><span>Terpanjang</span><b class="num">' + best(k.toUpperCase()) + 'x</b></div>' +
      '<div class="row now"><span>Sekarang</span><b class="num">' + (cur && cur.k.toLowerCase() === k ? cur.len + 'x' : '0x') + '</b></div></div>';

    const R = 76, C = 2 * Math.PI * R, GAP = 4;
    let acc = 0;
    const arcs = [['t', 'True', cnt.t], ['f', 'False', cnt.f], ['n', 'Netral', cnt.n]].map(([k, lb, v]) => {
      const len = v / (tot || 1) * C, o = { k, lb, v, len: Math.max(len - GAP, 0), off: -acc }; acc += len; return o;
    });
    const circles = arcs.map(a => '<circle class="seg" data-k="' + a.k + '" tabindex="0" cx="100" cy="100" r="' + R + '" style="--c:var(--' + a.k + ')" stroke-dasharray="0 ' + C + '" stroke-dashoffset="' + a.off + '"/>').join('');

    pageBody.innerHTML = '<div class="wrap">' +
      '<section class="card top"><p class="ttl">Ringkasan kotak</p>' +
        '<div class="donut"><svg viewBox="0 0 200 200" role="img" aria-label="Diagram donat jumlah kotak"><g transform="rotate(-90 100 100)"><circle class="trk" cx="100" cy="100" r="76"/>' + circles + '</g></svg><div class="ctr"></div></div>' +
        '<div class="cnt">' + cell('True', 't', cnt.t) + cell('False', 'f', cnt.f) + cell('Netral', 'n', cnt.n) + '</div></section>' +
      '<section class="card"><p class="ttl">Probabilitas True</p><div class="hero">' +
        '<div class="big num">' + (tf ? fmt(cnt.t / tf * 100) + '<small>%</small>' : '\u2013') + '</div>' +
        '<div class="side"><b class="num">' + cnt.t + '</b> True dari <b class="num">' + tf + '</b> kotak<br>(Netral tidak dihitung)</div>' +
        '<div class="split"><div class="bar"><i style="width:' + (tf ? cnt.t / tf * 100 : 0) + '%;background:var(--t)"></i><i style="width:' + (tf ? cnt.f / tf * 100 : 0) + '%;background:var(--f)"></i></div>' +
        '<div class="legend num"><span class="t">True ' + pct(cnt.t, tf) + '</span><span class="f">False ' + pct(cnt.f, tf) + '</span></div></div></div></section>' +
      '<section class="card"><p class="ttl">Muncul beruntun</p><div class="st">' + streak('True', 't') + streak('False', 'f') + '</div></section>' +
      '</div>';

    // donat interaktif: hover (mouse) / tap (sentuh) pada segmen atau kartu jumlah
    const dn = pageBody.querySelector('.donut'), ctr = pageBody.querySelector('.ctr'), cn = pageBody.querySelector('.cnt');
    let sel = null, hov = null, last = null;
    const paint = () => {
      const k = hov || sel, a = arcs.find(x => x.k === k);
      dn.classList.toggle('has', !!a); cn.classList.toggle('has', !!a);
      dn.querySelectorAll('.seg').forEach(e => e.classList.toggle('on', e.dataset.k === k));
      cn.querySelectorAll('.cell').forEach(e => e.classList.toggle('on', e.dataset.k === k));
      ctr.style.setProperty('--c', a ? 'var(--' + k + ')' : 'var(--text)');
      if ((k || '') !== last) {
        ctr.innerHTML = a ? '<span class="k">' + a.lb + '</span><span class="n num">' + a.v + '</span><span class="s num">' + pct(a.v, tot) + ' dari total</span>'
                          : '<span class="k">Total kotak</span><span class="n num">' + tot + '</span><span class="s">kotak</span>';
        ctr.classList.remove('pop'); void ctr.offsetWidth; ctr.classList.add('pop'); last = k || '';
      }
    };
    [...dn.querySelectorAll('.seg'), ...cn.querySelectorAll('.cell')].forEach(e => {
      const k = e.dataset.k, toggle = () => { sel = sel === k ? null : k; paint(); };
      e.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') { hov = k; paint(); } });
      e.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') { hov = null; paint(); } });
      e.addEventListener('click', toggle);
      e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(); } });
    });
    paint();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      dn.querySelectorAll('.seg').forEach((e, i) => { const a = arcs[i]; setTimeout(() => e.setAttribute('stroke-dasharray', a.len + ' ' + C), i * 140); });
    }));
  }
  function openPage() { page.classList.remove('hidden'); render(); pageBody.scrollTop = 0; }
  function closePage() { page.classList.add('hidden'); }
  prob.addEventListener('click', openPage);
  document.getElementById('btp-back').addEventListener('click', closePage);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !page.classList.contains('hidden')) closePage(); });
})();
