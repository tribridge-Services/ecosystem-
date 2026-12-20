/* Rainy window for the TriBridge sign-in page.
   Three canvases: #scene (the clear window), #fog (the mist you wipe away) and #drops (running drops).
   Everything is drawn here, no images. The form sits between the scene and the fog.
   The fog never traps anyone: it clears by itself once you have wiped enough, when any field gets focus,
   when a message appears, when you tap "Clear the window", and it is never shown with reduced motion. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var scene = doc.getElementById('scene'), fog = doc.getElementById('fog'), dropsCv = doc.getElementById('drops'), skip = doc.getElementById('skip');
  var noop = { start: function () {}, clear: function () {}, active: function () { return false; } };
  if (!scene || !fog || !dropsCv || !scene.getContext) { window.TBFog = noop; return; }

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var disabled = reduce || /[?&]fog=0\b/.test(location.search);

  var sc = scene.getContext('2d'), fc = fog.getContext('2d', { willReadFrequently: true }), dc = dropsCv.getContext('2d');
  var W = 0, H = 0, sdpr = 1, fdpr = 1;
  var state = 'idle'; // idle | fog | clear
  var lights = [], beads = [], cover = null, cols = 0, rows = 0, CELL = 14, rafId = 0, last = 0;
  var BRUSH = 30;

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  /* ---------- the lights behind the glass ---------- */
  var PALETTE = [[240, 178, 92], [95, 179, 174], [223, 233, 234], [217, 138, 138], [240, 178, 92], [95, 179, 174], [140, 170, 230]];
  function makeLights() {
    var r = rng(20261220), out = [], i;
    for (i = 0; i < 34; i++) {
      var col = PALETTE[Math.floor(r() * PALETTE.length)];
      // fewer and fainter lights high up, so the form text stays easy to read
      out.push({ x: r(), y: 0.42 + Math.pow(r(), 0.8) * 0.66, r: 0.025 + r() * 0.06, c: col, a: (0.08 + r() * 0.16) * (col[0] === 223 ? 0.6 : 1) });
    }
    return out;
  }
  function disc(c, x, y, rad, col, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rgba(col, a * 0.55)); g.addColorStop(0.72, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 6.2832); c.fill();
  }
  function rainDrop(c, x, y, r) {
    var g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.05, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.7)'); g.addColorStop(0.3, 'rgba(170,200,206,0.12)'); g.addColorStop(1, 'rgba(6,16,20,0.55)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 0.6; c.stroke();
  }

  function drawScene() {
    var c = sc, m = Math.min(W, H), i, r;
    c.setTransform(sdpr, 0, 0, sdpr, 0, 0);
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#09151a'); g.addColorStop(0.55, '#12272c'); g.addColorStop(1, '#2b3430');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    var rg = c.createRadialGradient(W * 0.5, H * 1.03, 0, W * 0.5, H * 1.03, H * 0.75);
    rg.addColorStop(0, 'rgba(240,178,92,0.28)'); rg.addColorStop(1, 'rgba(240,178,92,0)');
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    for (i = 0; i < lights.length; i++) disc(c, lights[i].x * W, lights[i].y * H, lights[i].r * m * 1.3, lights[i].c, lights[i].a);
    r = rng(99);
    for (i = 0; i < 120; i++) rainDrop(c, r() * W, r() * H, 1.1 + Math.pow(r(), 2.2) * 4.6);
  }

  /* ---------- the fog ---------- */
  function paintFog() {
    var c = fc, m = Math.min(W, H), i, r;
    c.setTransform(fdpr, 0, 0, fdpr, 0, 0);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#516a70'); g.addColorStop(0.6, '#677f82'); g.addColorStop(1, '#7b8a84');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (i = 0; i < lights.length; i++) disc(c, lights[i].x * W, lights[i].y * H, lights[i].r * m * 2.6, lights[i].c, lights[i].a * 0.7);
    var rg = c.createRadialGradient(W * 0.5, H * 1.05, 0, W * 0.5, H * 1.05, H * 0.8);
    rg.addColorStop(0, 'rgba(240,190,120,0.30)'); rg.addColorStop(1, 'rgba(240,190,120,0)');
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    r = rng(5);
    var n = Math.min(9000, Math.round(W * H / 40));
    for (i = 0; i < n; i++) {
      c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,' + (0.03 + r() * 0.06) + ')' : 'rgba(0,0,0,' + (0.03 + r() * 0.05) + ')';
      c.fillRect(r() * W, r() * H, 1 + r() * 1.4, 1 + r() * 1.4);
    }
    // little beads of water: tiny clear windows with a bright rim
    c.globalCompositeOperation = 'destination-out';
    r = rng(31);
    for (i = 0; i < 150; i++) {
      var x = r() * W, y = r() * H, rad = 0.9 + Math.pow(r(), 2) * 3;
      var bg = c.createRadialGradient(x, y, 0, x, y, rad);
      bg.addColorStop(0, 'rgba(0,0,0,0.85)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = bg; c.beginPath(); c.arc(x, y, rad, 0, 6.2832); c.fill();
    }
    // hand-written hint, already wiped
    var size = Math.max(30, Math.min(54, W * 0.13));
    c.font = 'italic 400 ' + size + 'px "Segoe Print","Bradley Hand","Chalkboard SE","Marker Felt",cursive';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = 'rgba(0,0,0,0.95)'; c.strokeStyle = 'rgba(0,0,0,0.95)'; c.lineWidth = Math.max(2, size * 0.06);
    c.save(); c.translate(W / 2, H * 0.8); c.rotate(-0.04);   // low on the glass, clear of the form
    c.fillText('wipe to sign in', 0, 0); c.strokeText('wipe to sign in', 0, 0);
    c.restore();
    c.globalCompositeOperation = 'source-over';
    cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL); cover = new Uint8Array(cols * rows);
  }

  function stamp(x, y) {
    var c = fc, rad = BRUSH;
    var g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,0.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = g;
    c.beginPath(); c.arc(x, y, rad, 0, 6.2832); c.fill();
    c.globalCompositeOperation = 'source-over';
    var x0 = Math.max(0, Math.floor((x - rad * 0.7) / CELL)), x1 = Math.min(cols - 1, Math.floor((x + rad * 0.7) / CELL));
    var y0 = Math.max(0, Math.floor((y - rad * 0.7) / CELL)), y1 = Math.min(rows - 1, Math.floor((y + rad * 0.7) / CELL));
    for (var j = y0; j <= y1; j++) for (var i = x0; i <= x1; i++) cover[j * cols + i] = 1;
  }
  function wipe(x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy), steps = Math.max(1, Math.ceil(d / (BRUSH * 0.3))), s;
    for (s = 1; s <= steps; s++) {
      var x = x0 + dx * s / steps, y = y0 + dy * s / steps;
      stamp(x, y);
      if (beads.length < 22 && Math.random() < 0.05) {
        beads.push({ x: x + (Math.random() - 0.5) * BRUSH * 1.1, y: y + BRUSH * 0.85, r: 1.6 + Math.random() * 1.2, max: 3.4 + Math.random() * 2.8, vy: 0, run: false });
      }
    }
    if (beads.length && !rafId) { last = 0; rafId = requestAnimationFrame(tick); }
    checkCover();
  }

  /* ---------- running drops ---------- */
  function tick(t) {
    rafId = 0;
    var dt = last ? Math.min(40, t - last) : 16; last = t;
    var k = dt / 16, i, b;
    dc.setTransform(sdpr, 0, 0, sdpr, 0, 0);
    dc.clearRect(0, 0, W, H);
    for (i = beads.length - 1; i >= 0; i--) {
      b = beads[i];
      if (!b.run) {
        b.r += 0.012 * k;
        if (b.r >= b.max) b.run = true;
      } else {
        b.vy = Math.min(3.4, b.vy + 0.045 * k);
        var y0 = b.y; b.y += b.vy * k; b.r -= 0.0042 * k * b.vy;
        fc.globalCompositeOperation = 'destination-out';
        fc.strokeStyle = 'rgba(0,0,0,0.95)'; fc.lineCap = 'round'; fc.lineWidth = Math.max(1.4, b.r * 1.5);
        fc.beginPath(); fc.moveTo(b.x, y0); fc.lineTo(b.x, b.y); fc.stroke();
        fc.globalCompositeOperation = 'source-over';
        if (b.r < 1.25 || b.y > H + 12) { beads.splice(i, 1); continue; }
      }
      rainDrop(dc, b.x, b.y, b.r);
    }
    if (beads.length && state === 'fog') rafId = requestAnimationFrame(tick);
    else dc.clearRect(0, 0, W, H);
  }

  /* ---------- how much of the form is clear ---------- */
  function checkCover() {
    var el = doc.getElementById('out');
    if (!el || el.hidden) return;
    var rc = el.getBoundingClientRect();
    var x0 = Math.max(0, Math.floor(rc.left / CELL)), x1 = Math.min(cols - 1, Math.floor(rc.right / CELL));
    var y0 = Math.max(0, Math.floor(rc.top / CELL)), y1 = Math.min(rows - 1, Math.floor(rc.bottom / CELL));
    var tot = 0, hit = 0;
    for (var j = y0; j <= y1; j++) for (var i = x0; i <= x1; i++) { tot++; hit += cover[j * cols + i]; }
    if (tot && hit / tot >= 0.34) clear();
  }

  /* ---------- pointer handling ---------- */
  var pos = null;
  function point(e) { return { x: e.clientX, y: e.clientY }; }
  function onDown(e) {
    if (state !== 'fog') return;
    if (e.target && e.target.closest && e.target.closest('a,button')) return;
    pos = point(e); wipe(pos.x, pos.y, pos.x, pos.y);
  }
  function onMove(e) {
    if (state !== 'fog' || !pos) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { pos = null; return; }
    var p = point(e); wipe(pos.x, pos.y, p.x, p.y); pos = p;
  }
  function onUp() { pos = null; }
  function onFocus() { clear(); }

  /* ---------- sizing ---------- */
  function measure() {
    var rc = scene.getBoundingClientRect();
    return { w: Math.round(rc.width), h: Math.round(rc.height) };
  }
  function size(force) {
    var m = measure();
    if (!force && Math.abs(m.w - W) < 40 && Math.abs(m.h - H) < 40) return false;
    W = m.w; H = m.h;
    sdpr = Math.min(2, window.devicePixelRatio || 1); fdpr = Math.min(1.5, window.devicePixelRatio || 1);
    scene.width = Math.round(W * sdpr); scene.height = Math.round(H * sdpr);
    dropsCv.width = Math.round(W * sdpr); dropsCv.height = Math.round(H * sdpr);
    fog.width = Math.round(W * fdpr); fog.height = Math.round(H * fdpr);
    return true;
  }

  function begin() {
    state = 'fog';
    root.classList.add('fogged');
    fog.style.transition = 'none'; fog.style.opacity = '1'; fog.style.display = 'block';
    paintFog();
    if (skip) skip.hidden = false;
    window.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
    doc.addEventListener('focusin', onFocus);
  }
  function end(instant) {
    var was = state === 'fog';
    state = 'clear'; pos = null;
    root.classList.remove('fogged');
    if (skip) skip.hidden = true;
    window.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
    doc.removeEventListener('focusin', onFocus);
    beads.length = 0;
    dc.clearRect(0, 0, W, H);
    if (!was || instant) { fog.style.display = 'none'; return; }
    fog.style.transition = 'opacity .9s ease'; fog.style.opacity = '0';
    setTimeout(function () { if (state === 'clear') fog.style.display = 'none'; }, 950);
  }
  function clear(instant) { if (state === 'idle') { state = 'clear'; fog.style.display = 'none'; return; } if (state === 'fog') end(instant); }
  function start() {
    if (disabled || state === 'fog') return;
    if (!W) size(true);
    begin();
  }

  /* ---------- boot ---------- */
  lights = makeLights();
  size(true); drawScene();
  fog.style.display = 'none';
  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (size(false)) { drawScene(); if (state === 'fog') { paintFog(); } }
    }, 200);
  });
  if (skip) skip.addEventListener('click', function () { clear(); });
  window.TBFog = { start: start, clear: clear, active: function () { return state === 'fog'; } };
})();
