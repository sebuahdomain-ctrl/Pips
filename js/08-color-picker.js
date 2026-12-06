/* Popup pemilih warna. API: window.pipsColorPicker.open({ color:'#rrggbb', opacity:0..1, onOk(color, opacity) }), close(), isOpen() */
(function () {
  const PALETTE = ['#ff9800','#ff5722','#f44336','#e91e63','#ff4081','#9c27b0','#673ab7','#3f51b5','#26547c','#1c6b8f','#00bcd4','#009688','#4caf50','#8bc34a','#cddc39','#ffeb3b','#9e9e9e','#ffffff'];

  const root = document.createElement('div');
  root.id = 'cp-overlay'; root.className = 'hidden';
  root.innerHTML =
    '<div class="cp" id="cp" role="dialog" aria-label="Pilih warna">' +
      '<div class="cp-l">' +
      '<div class="cp-sv" id="cp-sv"><div class="knob" id="cp-svk"></div></div>' +
      '<div class="cp-lb"><span>Warna</span></div>' +
      '<div class="cp-track" id="cp-huet"><div class="cp-hue" id="cp-hue"><div class="knob" id="cp-huek"></div></div></div>' +
      '<div class="cp-lb"><span>Opasitas</span><b id="cp-pct">45%</b></div>' +
      '<div class="cp-op"><div class="cp-slider" id="cp-op"><i></i><b></b></div></div>' +
      '</div><div class="cp-r">' +
      '<div class="cp-now"><div class="cp-prevwrap"><div class="cp-prev" id="cp-prev"></div></div>' +
        '<input class="cp-hex" id="cp-hex" maxlength="7" spellcheck="false" autocomplete="off" aria-label="Kode warna"></div>' +
      '<div class="cp-sec">WARNA YANG DISIMPAN</div>' +
      '<div class="cp-grid" id="cp-grid"></div>' +
      '<div class="cp-act"><button class="no" id="cp-no" type="button">BATAL</button><button class="ok" id="cp-ok" type="button">OKE</button></div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(root);

  const $ = (id) => document.getElementById(id);
  const S = { h: 200, s: .88, v: .96, a: .45 };
  let onOk = null;

  function hsv2hex(h, s, v) {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  }
  function hex2hsv(hex) {
    const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: mx ? d / mx : 0, v: mx };
  }
  const rgba = (hex, a) => 'rgba(' + parseInt(hex.slice(1, 3), 16) + ',' + parseInt(hex.slice(3, 5), 16) + ',' + parseInt(hex.slice(5, 7), 16) + ',' + a + ')';
  const clamp = (v) => Math.max(0, Math.min(1, v));

  const grid = $('cp-grid');
  PALETTE.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cp-sw'; b.style.background = c; b.dataset.c = c; b.setAttribute('aria-label', c);
    grid.appendChild(b);
  });

  function paint(fromHex) {
    const hex = hsv2hex(S.h, S.s, S.v);
    $('cp').style.setProperty('--h', Math.round(S.h));
    $('cp-svk').style.left = (S.s * 100) + '%'; $('cp-svk').style.top = ((1 - S.v) * 100) + '%';
    $('cp-svk').style.background = hex;
    $('cp-huek').style.left = (S.h / 360 * 100) + '%'; $('cp-huek').style.background = 'hsl(' + S.h + ' 100% 50%)';
    $('cp-prev').style.background = rgba(hex, S.a);
    if (!fromHex) { $('cp-hex').value = hex.toUpperCase(); $('cp-hex').classList.remove('bad'); }
    $('cp-pct').textContent = Math.round(S.a * 100) + '%';
    $('cp-op').style.setProperty('--p', S.a);
    grid.querySelectorAll('.cp-sw').forEach((b) => b.classList.toggle('on', b.dataset.c === hex));
  }

  function drag(el, fn) {
    el.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} el._d = 1; fn(e); });
    el.addEventListener('pointermove', (e) => { if (el._d) fn(e); });
    const end = () => { el._d = 0; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  drag($('cp-sv'), (e) => { const r = $('cp-sv').getBoundingClientRect(); S.s = clamp((e.clientX - r.left) / r.width); S.v = 1 - clamp((e.clientY - r.top) / r.height); paint(); });
  drag($('cp-huet'), (e) => { const r = $('cp-hue').getBoundingClientRect(); S.h = clamp((e.clientX - r.left) / r.width) * 360; paint(); });
  drag($('cp-op'), (e) => { const r = $('cp-op').getBoundingClientRect(); S.a = Math.round(clamp((e.clientX - r.left - 10) / (r.width - 20)) * 100) / 100; paint(); });

  $('cp-hex').addEventListener('input', () => {
    let v = $('cp-hex').value.trim(); if (v[0] !== '#') v = '#' + v;
    if (/^#[0-9a-f]{6}$/i.test(v)) { const o = hex2hsv(v); S.h = o.h; S.s = o.s; S.v = o.v; $('cp-hex').classList.remove('bad'); paint(true); }
    else $('cp-hex').classList.add('bad');
  });
  grid.addEventListener('click', (e) => {
    const b = e.target.closest('.cp-sw'); if (!b) return;
    const o = hex2hsv(b.dataset.c); S.h = o.h; S.s = o.s; S.v = o.v; paint();
  });

  function close() { root.classList.add('hidden'); onOk = null; }
  function open(opt) {
    opt = opt || {};
    const c = /^#[0-9a-f]{6}$/i.test(opt.color || '') ? opt.color : '#10b981';
    const o = hex2hsv(c);
    S.h = o.h; S.s = o.s; S.v = o.v;
    S.a = isFinite(opt.opacity) ? clamp(opt.opacity) : .45;
    onOk = typeof opt.onOk === 'function' ? opt.onOk : null;
    root.classList.remove('hidden');
    paint();
  }
  $('cp-ok').addEventListener('click', () => {
    const cb = onOk, hex = hsv2hex(S.h, S.s, S.v), a = S.a;
    close();
    if (cb) cb(hex, a);
  });
  $('cp-no').addEventListener('click', close);
  root.addEventListener('pointerdown', (e) => { if (e.target === root) close(); });   // klik area gelap = batal

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.classList.contains('hidden')) close(); });

  window.pipsColorPicker = { open, close, isOpen: () => !root.classList.contains('hidden') };
})();
