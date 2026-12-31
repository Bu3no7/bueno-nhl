/* Bueno Sports New Year's skin — Midnight Champagne (2026-12-31).
   Temporary skin, display only. Fireworks launch from the bottom and burst
   about a third down from the top into rotating shapes, behind the glass. */
(function () {
  if (document.querySelector('.ny-sparkle')) return;
  document.body.classList.add('ny-skin');
  var sparkle = document.createElement('div');
  sparkle.className = 'ny-sparkle'; sparkle.setAttribute('aria-hidden', 'true');
  var year = document.createElement('div');
  year.className = 'ny-year'; year.setAttribute('aria-hidden', 'true'); year.textContent = '2027';
  var cv = document.createElement('canvas');
  cv.id = 'ny-fw'; cv.setAttribute('aria-hidden', 'true');
  var count = document.createElement('div');
  count.className = 'ny-count'; count.setAttribute('aria-hidden', 'true');
  count.innerHTML = '<i></i><span id="ny-cd">2027 in --</span>';
  document.body.insertBefore(cv, document.body.firstChild);
  document.body.insertBefore(year, document.body.firstChild);
  document.body.insertBefore(sparkle, document.body.firstChild);
  document.body.appendChild(count);

  /* Countdown to midnight Jan 1 2027 America/Phoenix; then Happy New Year. */
  var end = new Date('2027-01-01T00:00:00-07:00').getTime();
  function tickCd() {
    var el = document.getElementById('ny-cd'); if (!el) return;
    var s = Math.floor((end - Date.now()) / 1000);
    if (s <= 0) { el.textContent = 'Happy New Year'; return; }
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60;
    el.textContent = '2027 in ' + h + 'h ' + String(m).padStart(2, '0') + 'm ' + String(ss).padStart(2, '0') + 's';
  }
  tickCd(); setInterval(tickCd, 1000);

  /* Fireworks (Subtle default, as mocked). Paused when tab hidden. */
  var ctx = cv.getContext('2d');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !ctx) return;
  var PAL = ['#f3e2b3', '#e8c877', '#fff3d6', '#dfe9ff', '#cfe0ff', '#ffffff'];
  var W, H, rockets = [], parts = [], shapeIdx = 0, lastLaunch = 0;
  function size() {
    var DPR = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  size(); addEventListener('resize', size);
  function ring(n) { var p = []; for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; p.push([Math.cos(a), Math.sin(a)]); } return p; }
  function star(n) { var p = []; for (var i = 0; i < n; i++) { var t = i / n, a = t * Math.PI * 2 - Math.PI / 2; var r = .45 + .55 * Math.abs(Math.sin(t * Math.PI * 5)); p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; }
  function heart(n) { var p = []; for (var i = 0; i < n; i++) { var t = i / n * Math.PI * 2; var x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); p.push([x / 17, -y / 17]); } return p; }
  function textPts(txt, n) {
    var c = document.createElement('canvas'); c.width = 220; c.height = 80;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '800 56px system-ui,sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 110, 42);
    var d = g.getImageData(0, 0, 220, 80).data, pts = [];
    for (var y = 0; y < 80; y += 2) for (var x = 0; x < 220; x += 2)
      if (d[(y * 220 + x) * 4 + 3] > 128) pts.push([(x - 110) / 80, (y - 40) / 80]);
    for (var i = pts.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
    return pts.slice(0, n);
  }
  var SHAPES = [function () { return ring(90); }, function () { return star(110); },
    function () { return heart(100); }, function () { return textPts('2027', 240); },
    function () { return textPts('B', 110); }, function () { return ring(60); }];
  function launch(now) {
    rockets.push({ x: W * (.18 + Math.random() * .64), y: H + 6,
      ty: H * (.20 + Math.random() * .12),
      vy: -(H * .011 + Math.random() * H * .003),
      hue: PAL[Math.floor(Math.random() * 3)],
      shape: SHAPES[shapeIdx++ % SHAPES.length] });
    lastLaunch = now;
  }
  function burst(r) {
    var pts = r.shape(), scale = Math.min(W, H) * .27;
    var col = PAL[Math.floor(Math.random() * PAL.length)];
    pts.forEach(function (pt) {
      parts.push({ x: r.x, y: r.y, tx: r.x + pt[0] * scale, ty: r.y + pt[1] * scale,
        vx: (Math.random() - .5) * 1.2, vy: (Math.random() - .5) * 1.2, life: 1,
        decay: .0035 + Math.random() * .004,
        col: Math.random() < .25 ? PAL[Math.floor(Math.random() * PAL.length)] : col, size: 1.8 });
    });
    for (var i = 0; i < 12; i++) {
      var a = Math.random() * Math.PI * 2, s = Math.random() * 2.4;
      parts.push({ x: r.x, y: r.y, tx: r.x + Math.cos(a) * scale * .5, ty: r.y + Math.sin(a) * scale * .5,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: .012, col: '#fff3d6', size: 1.3 });
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    if (now - lastLaunch > 3400 && rockets.length < 1) launch(now);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(function (r) {
      r.y += r.vy; r.vy *= .985;
      for (var i = 0; i < 3; i++) parts.push({ x: r.x + (Math.random() - .5) * 3, y: r.y + Math.random() * 10,
        tx: r.x, ty: r.y + 16, vx: 0, vy: .6, life: .7, decay: .05, col: r.hue, size: 1.4 });
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(r.x, r.y, 2.4, 0, 7); ctx.fill();
      if (r.y <= r.ty || r.vy > -1.2) { burst(r); return false; }
      return true;
    });
    parts = parts.filter(function (p) {
      p.life -= p.decay; if (p.life <= 0) return false;
      p.x += (p.tx - p.x) * .07 + p.vx; p.y += (p.ty - p.y) * .07 + p.vy;
      p.vx *= .94; p.vy = p.vy * .94 + .012;
      ctx.globalAlpha = Math.max(0, p.life) * .8;
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  lastLaunch = performance.now() - 2600;
  requestAnimationFrame(frame);
})();
