/* Bueno Sports Liquid Glass layer (2026-12-23). Display/navigation only:
   engines, pricing and data pipelines are untouched. */
(function () {
  document.body.classList.add('liquid');

  /* Home center pulsing rings background (A): inject fixed rings behind glass. */
  var pageName = location.pathname.split('/').pop() || '';
  if ((pageName === '' || pageName === 'index.html') && !document.querySelector('.liquid-rings-bg')) {
    document.body.classList.add('home-rings');
    var rbg = document.createElement('div'); rbg.className = 'liquid-rings-bg'; rbg.setAttribute('aria-hidden','true');
    var rings = document.createElement('div'); rings.className = 'lr-rings'; rbg.appendChild(rings);
    var core = document.createElement('div'); core.className = 'lr-core'; rings.appendChild(core);
    [180,300,440,600,780].forEach(function (s, i) {
      var b = document.createElement('div'); b.className = 'lr-base' + (i % 2 ? ' gold' : '');
      b.style.cssText = 'width:' + s + 'px;height:' + s + 'px;margin:' + (-s/2) + 'px 0 0 ' + (-s/2) + 'px';
      rings.appendChild(b);
    });
    for (var ri = 0; ri < 6; ri++) {
      var r = document.createElement('div');
      r.className = 'lr-ring' + (ri % 2 === 0 ? ' gold' : '') + (ri % 3 === 2 ? ' thin' : '');
      r.style.animationDelay = (ri * 4.2 / 6).toFixed(2) + 's';
      rings.appendChild(r);
    }
    var dot = document.createElement('div'); dot.className = 'lr-dot'; rings.appendChild(dot);
    document.body.insertBefore(rbg, document.body.firstChild);
  }

  /* NFL aerial navy field background (H): inject fixed field behind glass. */
  if ((location.pathname.split('/').pop() || '') === 'nfl.html' && !document.querySelector('.liquid-field-bg')) {
    document.body.classList.add('nfl-field');
    document.querySelectorAll('.fieldbg').forEach(function(el){el.remove();});
    var bg = document.createElement('div'); bg.className = 'liquid-field-bg'; bg.setAttribute('aria-hidden','true');
    var fb = document.createElement('div'); fb.className = 'lf-box'; bg.appendChild(fb);
    var add = function (cls, css, text) { var d = document.createElement('div'); d.className = cls; if (css) d.style.cssText = css; if (text) d.textContent = text; fb.appendChild(d); };
    add('lf-ez top', '', 'BUENO'); add('lf-ez bot', '', 'BUENO');
    [18.8,26.6,34.4,42.2,50,57.8,65.6,73.4,81.2].forEach(function (t, i) {
      add('lf-yard' + ([1,3,4,5,7].indexOf(i) >= 0 ? ' major' : ''), 'top:' + t + '%');
    });
    for (var t = 14.9; t < 87; t += 3.9) { if (Math.abs(t - 50) < 2.2) continue; add('lf-hash', 'top:' + t + '%;left:41%'); add('lf-hash', 'top:' + t + '%;right:41%'); }
    [['10','3%','21%',''],['30','3%','36.5%',''],['30','86%','60%',' flip'],['10','86%','75.5%',' flip']].forEach(function (n) {
      add('lf-num' + n[3], 'left:' + n[1] + ';top:' + n[2], n[0]);
    });
    add('lf-mid', '', '50');
    document.body.insertBefore(bg, document.body.firstChild);
  }

  /* CHRISTMAS-WREATH temporary skin (2026-12-23, remove Dec 26): site-wide
     wreath rings + snowfall + lights + mini tree, pointer-events none.
     Alex 2026-12-23: no pulsing rings AND no wreath on Soccer/Football
     (too much stacked with the pitch/field backdrops) — snow/lights/tree
     still show there; wreath + rings stay on Home/NHL/etc. */
  if (!document.querySelector('.xmas-back')) {
    var xb = document.createElement('div'); xb.className = 'xmas-back'; xb.setAttribute('aria-hidden','true');
    if (pageName !== 'soccer.html' && pageName !== 'nfl.html') {
      var wreath = document.createElement('div'); wreath.className = 'xmas-wreath'; xb.appendChild(wreath);
      for (var oi = 0; oi < 14; oi++) {
        var orn = document.createElement('i'), ang = oi / 14 * 6.283;
        orn.style.cssText = 'left:' + (50 + 50 * Math.cos(ang)) + '%;top:' + (50 + 50 * Math.sin(ang)) + '%;background:' + (oi % 3 ? '#dc2626' : '#f2c14e') + ';box-shadow:0 0 10px rgba(0,0,0,.5)';
        wreath.appendChild(orn);
      }
    }
    if (pageName !== 'soccer.html' && pageName !== 'nfl.html') {
      [0, 1.4, 2.8].forEach(function (d, i) {
        var rp = document.createElement('div'); rp.className = 'xmas-ringpulse';
        rp.style.animationDelay = d + 's'; if (i === 1) rp.style.borderColor = 'rgba(45,212,191,.8)';
        xb.appendChild(rp);
      });
    }
    document.body.insertBefore(xb, document.body.firstChild);
    var xf = document.createElement('div'); xf.className = 'xmas-front'; xf.setAttribute('aria-hidden','true');
    var snow = document.createElement('div'); snow.className = 'xmas-snow'; xf.appendChild(snow);
    for (var si = 0; si < 60; si++) {
      var fl = document.createElement('i'), sz = 2 + (si * 37 % 40) / 10;
      fl.style.cssText = 'left:' + ((si * 61.8) % 100) + '%;width:' + sz + 'px;height:' + sz + 'px;animation-duration:' + (5 + (si * 29 % 70) / 10) + 's;animation-delay:' + (-(si * 13 % 90) / 10) + 's';
      snow.appendChild(fl);
    }
    var lights = document.createElement('div'); lights.className = 'xmas-lights';
    for (var li = 0; li < 14; li++) { var bulb = document.createElement('i'); bulb.style.animationDelay = (li * 0.17) + 's'; lights.appendChild(bulb); }
    xf.appendChild(lights);
    var tree = document.createElement('div'); tree.className = 'xmas-tree';
    tree.innerHTML = '<div class="xt-star">★</div><div class="xt-pine"></div><div class="xt-pine2"></div><div class="xt-trunk"></div><div class="xt-gift"></div>';
    xb.appendChild(tree); /* behind glass: never covers cards */
    document.body.appendChild(xf);

    /* Nav snow (2026-12-25, mock v4): snow collects on the bottom dock;
       swipe brushes it off, swirl rolls a snowball, stack 3 = snowman.
       Alex 2026-12-26: pile only on the FULL dock at the bottom — none
       when the dock is collapsed or moved to another edge, and the
       Dock settings Nav snow switch turns it off. Removed with the
       Christmas skin. */
    (function () {
      var nav = document.querySelector('.bueno-dock');
      var dock = nav && nav.querySelector('.bueno-dock-in');
      if (!nav || !dock) return;
      var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      var fall = document.createElement('canvas'); fall.id = 'xmasFall'; fall.setAttribute('aria-hidden','true');
      document.body.appendChild(fall);
      var pile = document.createElement('canvas'); pile.id = 'xmasNavPile';
      pile.setAttribute('aria-label', 'Snow piled on the navigation. Swipe to push it off, swirl to roll a snowball.');
      nav.appendChild(pile);
      var tap = document.createElement('button'); tap.id = 'xmasSnowmanTap'; tap.type = 'button';
      tap.setAttribute('aria-label', 'Snowman. Tap to knock it down.');
      document.body.appendChild(tap);
      var fx = fall.getContext('2d'), px = pile.getContext('2d');
      var DPR = Math.min(devicePixelRatio || 1, 2), W = 0, H = 0, pileW = 0, pileH = 52;
      var N = 84, heights = new Float32Array(N), MAXH = 21;
      var flakes = [], bursts = [];
      var SLOT_R = [23, 18, 13], stacked = 0, snowmanDone = false, wobble = 0, ball = null;
      function dockRect() { return dock.getBoundingClientRect(); }
      function snowAllowed() {
        var d = window.__buenoDock;
        return !d || (d.edge === 'bottom' && !d.collapsed && d.snow !== false);
      }
      document.addEventListener('bueno-dock-state', function () {
        if (snowAllowed()) { resize(); }
        else { pile.style.display = 'none'; tap.style.pointerEvents = 'none'; }
      });
      function slotPos(i) {
        var r = dockRect(), x = r.left + 42, baseY = r.top - 19;
        if (i === 0) return {x:x, y:baseY, r:SLOT_R[0]};
        if (i === 1) return {x:x, y:baseY - 35, r:SLOT_R[1]};
        return {x:x, y:baseY - 61, r:SLOT_R[2]};
      }
      function setProgress() { tap.style.pointerEvents = snowmanDone ? 'auto' : 'none'; }
      function drawBall(x, y, r, face) {
        var g = fx.createRadialGradient(x - r*.35, y - r*.4, r*.15, x, y, r);
        g.addColorStop(0,'#ffffff'); g.addColorStop(.7,'#e8f3ff'); g.addColorStop(1,'#b9d6f5');
        fx.beginPath(); fx.arc(x, y, r, 0, 6.29); fx.fillStyle = g;
        fx.shadowColor = 'rgba(170,210,255,.5)'; fx.shadowBlur = 12; fx.fill(); fx.shadowBlur = 0;
        fx.strokeStyle = 'rgba(150,190,235,.55)'; fx.lineWidth = 1; fx.stroke();
        if (face) {
          fx.fillStyle = '#12233f';
          fx.beginPath(); fx.arc(x-4.5,y-3,1.7,0,6.29); fx.arc(x+4.5,y-3,1.7,0,6.29); fx.fill();
          fx.beginPath(); fx.moveTo(x,y); fx.lineTo(x+13,y+2.5); fx.lineTo(x,y+4.5); fx.closePath();
          fx.fillStyle = '#f59e0b'; fx.fill();
          fx.strokeStyle = '#12233f'; fx.lineWidth = 1.4; fx.beginPath();
          fx.arc(x, y+3, 5.5, .35, Math.PI-.6); fx.stroke();
        }
      }
      function drawSnowman(now) {
        if (!snowmanDone) for (var i = stacked; i < 3; i++) {
          var s = slotPos(i);
          fx.beginPath(); fx.arc(s.x, s.y, s.r, 0, 6.29);
          fx.setLineDash([4,5]);
          fx.strokeStyle = 'rgba(190,220,255,' + (i === stacked ? .65 : .3) + ')';
          fx.lineWidth = 1.6; fx.stroke(); fx.setLineDash([]);
        }
        var wob = wobble > 0 ? Math.sin(now/45) * wobble * 4 : 0;
        for (var j = 0; j < stacked; j++) {
          var p = slotPos(j);
          drawBall(p.x + wob*(j+1)/3, p.y, p.r, snowmanDone && j === 2);
        }
        if (snowmanDone) {
          var b = slotPos(1), h = slotPos(2);
          fx.strokeStyle = '#8a5a33'; fx.lineWidth = 3; fx.lineCap = 'round';
          fx.beginPath();
          fx.moveTo(b.x-15,b.y); fx.lineTo(b.x-34,b.y-13);
          fx.moveTo(b.x-27,b.y-9); fx.lineTo(b.x-31,b.y-18);
          fx.moveTo(b.x+15,b.y); fx.lineTo(b.x+34,b.y-13);
          fx.moveTo(b.x+27,b.y-9); fx.lineTo(b.x+31,b.y-18);
          fx.stroke();
          fx.fillStyle = '#e11d48'; fx.beginPath();
          fx.ellipse(h.x+wob, h.y+h.r-1, h.r*.95, 4.6, 0, 0, 6.29); fx.fill();
          fx.fillRect(h.x+6+wob, h.y+h.r, 7, 15);
          fx.fillStyle = '#12233f';
          fx.beginPath(); fx.arc(b.x+wob*.7,b.y-4,1.8,0,6.29); fx.arc(b.x+wob*.7,b.y+5,1.8,0,6.29); fx.fill();
        }
        if (ball) drawBall(ball.x, ball.y, ball.r, false);
      }
      function seedPile(full) {
        for (var i = 0; i < N; i++) {
          var t = i/(N-1), edge = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
          heights[i] = full ? (5 + 13*Math.pow(edge,.7) + 3.2*Math.sin(t*19) + 2.1*Math.sin(t*43+1.7)) : 0;
          heights[i] = Math.max(0, Math.min(MAXH, heights[i]));
        }
      }
      seedPile(true);
      function resize() {
        W = innerWidth; H = innerHeight;
        fall.width = W*DPR; fall.height = H*DPR; fx.setTransform(DPR,0,0,DPR,0,0);
        var r = pile.getBoundingClientRect(); pileW = r.width;
        pile.width = pileW*DPR; pile.height = pileH*DPR; px.setTransform(DPR,0,0,DPR,0,0);
        var dr = dockRect();
        tap.style.left = (dr.left + 4) + 'px'; tap.style.top = (dr.top - 104) + 'px';
      }
      addEventListener('resize', resize);
      function heightAt(clientX) {
        var r = dockRect(), t = (clientX - (r.left - 8)) / (r.width + 16);
        if (t < 0 || t > 1) return -1;
        var i = t*(N-1), i0 = Math.floor(i), f = i - i0;
        return heights[i0]*(1-f) + heights[Math.min(N-1, i0+1)]*f;
      }
      function addSnow(clientX, amt) {
        var r = dockRect(), c = ((clientX - (r.left - 8)) / (r.width + 16)) * (N-1);
        for (var i = 0; i < N; i++) {
          var d = Math.abs(i - c);
          if (d < 4) heights[i] = Math.min(MAXH, heights[i] + amt*(1 - d/4));
        }
      }
      function newFlake(top) {
        return {x: Math.random()*W, y: top ? -6 : Math.random()*H, r: .9 + Math.random()*2.1,
          vy: 26 + Math.random()*46, vx: -7 + Math.random()*14,
          ph: Math.random()*6.28, sw: .4 + Math.random()*.9};
      }
      resize();
      if (!reduced) for (var fi = 0; fi < 135; fi++) flakes.push(newFlake(false));
      function avalanche() {
        for (var i = 1; i < N-1; i++) {
          var avg = (heights[i-1] + heights[i+1]) / 2;
          if (heights[i] - avg > 2.4) {
            var move = (heights[i] - avg - 2.4) * .18;
            heights[i] -= move; heights[i-1] += move/2; heights[i+1] += move/2;
          }
        }
      }
      function drawPile() {
        px.clearRect(0, 0, pileW, pileH);
        var pts = [];
        for (var i = 0; i < N; i++) {
          var t = i/(N-1), x = t*pileW;
          var base = pileH - 5 + 15*Math.pow(Math.abs(t-.5)*2, 7);
          pts.push([x, base - heights[i], base]);
        }
        var grad = px.createLinearGradient(0, pileH-30, 0, pileH);
        grad.addColorStop(0,'#ffffff'); grad.addColorStop(.55,'#eaf4ff'); grad.addColorStop(1,'#bcd9f7');
        px.beginPath(); px.moveTo(pts[0][0], pts[0][2]); px.lineTo(pts[0][0], pts[0][1]);
        for (var j = 1; j < N-1; j++) {
          px.quadraticCurveTo(pts[j][0], pts[j][1], (pts[j][0]+pts[j+1][0])/2, (pts[j][1]+pts[j+1][1])/2);
        }
        px.lineTo(pts[N-1][0], pts[N-1][1]); px.lineTo(pts[N-1][0], pts[N-1][2]);
        for (var k = N-1; k >= 0; k--) px.lineTo(pts[k][0], pts[k][2]);
        px.closePath(); px.fillStyle = grad;
        px.shadowColor = 'rgba(190,220,255,.45)'; px.shadowBlur = 9; px.shadowOffsetY = -2;
        px.fill(); px.shadowBlur = 0;
        px.fillStyle = 'rgba(255,255,255,.95)';
        for (var s = 0; s < N; s += 3) if (heights[s] > 3 && ((s*37) % 11) < 4) {
          px.beginPath(); px.arc(pts[s][0], pts[s][1] + 1.5, 1.05, 0, 6.29); px.fill();
        }
      }
      var last = performance.now();
      function frame(now) {
        var dt = Math.min(.05, (now - last)/1000); last = now;
        var allowed = snowAllowed();
        pile.style.display = allowed ? '' : 'none';
        if (!allowed) tap.style.pointerEvents = 'none';
        var r = dockRect(), pileTop = r.top - 2;
        fx.clearRect(0, 0, W, H);
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          f.ph += dt*f.sw; f.x += (f.vx + Math.sin(f.ph)*13)*dt; f.y += f.vy*dt;
          if (f.x < -8) f.x = W + 8; if (f.x > W + 8) f.x = -8;
          var h = allowed ? heightAt(f.x) : -1;
          if (h >= 0 && f.y >= pileTop - h) { addSnow(f.x, 1.20); Object.assign(f, newFlake(true)); continue; }
          if (f.y > H + 8) Object.assign(f, newFlake(true));
          fx.beginPath(); fx.arc(f.x, f.y, f.r, 0, 6.29);
          fx.fillStyle = 'rgba(240,248,255,' + (.45 + f.r*.2) + ')'; fx.fill();
        }
        for (var b = bursts.length - 1; b >= 0; b--) {
          var p = bursts[b];
          p.vy += 430*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.life -= dt;
          if (p.life <= 0 || p.y > H + 10) { bursts.splice(b, 1); continue; }
          fx.beginPath(); fx.arc(p.x, p.y, p.r, 0, 6.29);
          fx.fillStyle = 'rgba(245,250,255,' + Math.min(.95, p.life*1.6) + ')'; fx.fill();
        }
        if (wobble > 0) wobble = Math.max(0, wobble - dt*1.4);
        if (ball && ball.mode === 'fly') {
          ball.t += dt*2.4;
          var e = 1 - Math.pow(1 - Math.min(1, ball.t), 3);
          ball.x = ball.sx + (ball.tx - ball.sx)*e;
          ball.y = ball.sy + (ball.ty - ball.sy)*e - Math.sin(e*Math.PI)*36;
          ball.r = ball.sr + (SLOT_R[stacked] - ball.sr)*e;
          if (ball.t >= 1) {
            stacked++; ball = null; wobble = .7;
            if (stacked >= 3) {
              snowmanDone = true;
              var hp = slotPos(2);
              for (var q = 0; q < 70; q++) bursts.push({x: hp.x + (Math.random()-.5)*70, y: hp.y + (Math.random()-.5)*70,
                vx: (Math.random()-.5)*190, vy: -60 - Math.random()*130, r: 1 + Math.random()*2.6, life: .7 + Math.random()*.7});
              if (navigator.vibrate) navigator.vibrate([25,40,25]);
            } else if (navigator.vibrate) navigator.vibrate(18);
            setProgress();
          }
        }
        if (allowed) { drawSnowman(now); avalanche(); drawPile(); }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      var dragging = false, lastX = 0, lastY = 0, gesture = null;
      function brush(clientX, clientY, dx, dy) {
        var r = dockRect(), c = ((clientX - (r.left - 8)) / (r.width + 16)) * (N-1);
        var speed = Math.min(1, Math.abs(dx)/26 + .25), removed = 0;
        for (var i = 0; i < N; i++) {
          var d = Math.abs(i - c), rad = 9;
          if (d < rad) {
            var take = heights[i]*(1 - d/rad)*.34*speed;
            heights[i] -= take; removed += take;
            var ahead = Math.round(i + Math.sign(dx || 1)*7);
            if (ahead >= 0 && ahead < N) heights[ahead] = Math.min(MAXH, heights[ahead] + take*.30);
          }
        }
        var n = Math.min(46, Math.round(removed*7));
        for (var k = 0; k < n; k++) bursts.push({
          x: clientX + (Math.random()-.5)*54, y: clientY + (Math.random()-.5)*10,
          vx: dx*9 + (Math.random()-.5)*90 + (dx >= 0 ? 55 : -55),
          vy: -40 - Math.random()*95 + dy*4, r: 1 + Math.random()*2.6, life: .55 + Math.random()*.6});
        if (navigator.vibrate && removed > 1.6) navigator.vibrate(6);
      }
      function collectPixels(cx, amt) {
        var r = dockRect(), c = ((cx - (r.left - 8)) / (r.width + 16)) * (N-1), got = 0;
        for (var i = 0; i < N; i++) {
          var d = Math.abs(i - c);
          if (d < 11) { var take = Math.min(heights[i], amt*(1 - d/11)); heights[i] -= take; got += take; }
        }
        return got;
      }
      pile.addEventListener('pointerdown', function (e) {
        dragging = true; lastX = e.clientX; lastY = e.clientY;
        gesture = {mode:'undecided', sx:e.clientX, sy:e.clientY, path:0, turn:0, lastAng:null,
          cx:e.clientX, cy:e.clientY - 16};
        try { pile.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      });
      pile.addEventListener('pointermove', function (e) {
        if (!dragging || !gesture) return;
        var dx = e.clientX - lastX, dy = e.clientY - lastY, step = Math.hypot(dx, dy);
        if (step < 2) return;
        gesture.path += step;
        if (step > 3) {
          var ang = Math.atan2(dy, dx);
          if (gesture.lastAng !== null) {
            var da = ang - gesture.lastAng;
            while (da > Math.PI) da -= 2*Math.PI;
            while (da < -Math.PI) da += 2*Math.PI;
            if (Math.abs(da) < 1.2) gesture.turn += da;
          }
          gesture.lastAng = ang;
        }
        var dispX = e.clientX - gesture.sx, dispY = e.clientY - gesture.sy;
        if (gesture.mode === 'undecided') {
          if (!snowmanDone && !ball && gesture.path > 64 && Math.abs(gesture.turn) > 1.85) {
            gesture.mode = 'swirl';
            ball = {x: gesture.cx, y: gesture.cy, r: 7, mode: 'swirl'};
          } else if (Math.abs(dispX) > 26 && Math.abs(dispX) > Math.abs(dispY)*1.25) {
            gesture.mode = 'brush'; brush(e.clientX, e.clientY, dispX, 0);
          }
        }
        if (gesture.mode === 'brush') brush(e.clientX, e.clientY, dx, dy);
        else if (gesture.mode === 'swirl' && ball) {
          gesture.cx += (e.clientX - gesture.cx)*.16;
          gesture.cy += ((e.clientY - 14) - gesture.cy)*.16;
          var target = SLOT_R[Math.min(2, stacked)];
          var got = collectPixels(gesture.cx, .16);
          ball.r = Math.min(target, ball.r + step*.022 + got*.05);
          ball.x = gesture.cx; ball.y = Math.min(gesture.cy, dockRect().top - ball.r + 4);
          for (var k = 0; k < 3; k++) {
            var a = Math.random()*6.29, rr = ball.r + 16 + Math.random()*22;
            bursts.push({x: ball.x + Math.cos(a)*rr, y: ball.y + Math.sin(a)*rr*.7,
              vx: -Math.cos(a)*70, vy: -Math.sin(a)*46 - 12, r: .9 + Math.random()*1.7, life: .34});
          }
        }
        lastX = e.clientX; lastY = e.clientY; e.preventDefault();
      });
      function endDrag() {
        if (gesture && gesture.mode === 'swirl' && ball) {
          var target = SLOT_R[Math.min(2, stacked)];
          if (ball.r >= target*.72) {
            var s = slotPos(stacked);
            ball.mode = 'fly'; ball.sx = ball.x; ball.sy = ball.y; ball.sr = ball.r;
            ball.tx = s.x; ball.ty = s.y; ball.t = 0;
          } else {
            addSnow(ball.x, ball.r*.5);
            for (var k = 0; k < 22; k++) bursts.push({x: ball.x + (Math.random()-.5)*30, y: ball.y + (Math.random()-.5)*20,
              vx: (Math.random()-.5)*90, vy: 20 + Math.random()*60, r: 1 + Math.random()*2, life: .5});
            ball = null; setProgress();
          }
        } else if (gesture && gesture.mode === 'undecided' && gesture.path < 8) {
          brush(lastX, lastY, 5, 0);
        }
        dragging = false; gesture = null;
      }
      pile.addEventListener('pointerup', endDrag);
      pile.addEventListener('pointercancel', endDrag);
      tap.addEventListener('click', function () {
        if (!stacked && !snowmanDone) return;
        for (var i = 0; i < stacked; i++) {
          var p = slotPos(i);
          for (var k = 0; k < 34; k++) bursts.push({x: p.x + (Math.random()-.5)*p.r*1.6, y: p.y + (Math.random()-.5)*p.r*1.6,
            vx: (Math.random()-.5)*230, vy: -30 - Math.random()*110, r: 1 + Math.random()*2.8, life: .65 + Math.random()*.6});
        }
        stacked = 0; snowmanDone = false; seedPile(true); setProgress();
        if (navigator.vibrate) navigator.vibrate(30);
      });
      setProgress();
    })();
  }

  var logo = '<a class="bueno-logo sm liquid-logo" href="index.html" aria-label="Bueno Sports home">' +
    '<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="bueno-ascent-grad" gradientUnits="userSpaceOnUse" x1="20" y1="200" x2="220" y2="52"><stop offset="0" stop-color="#3ADBE3"/><stop offset="1" stop-color="#F5B942"/></linearGradient></defs><polyline points="20,200 70,168 110,178 150,118 190,88 220,52" fill="none" stroke="url(#bueno-ascent-grad)" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/><circle cx="220" cy="52" r="21" fill="#F5B942"/></svg>' +
    '<span class="word">Bueno•Sports</span></a>';
  var bar = document.querySelector('.page-topbar');
  if (bar && !bar.querySelector('.bueno-logo')) {
    /* Hamburger removed 2026-12-26: logo starts the bar. sports-menu.js
       normally injects it first; this is the guarded fallback. */
    bar.insertAdjacentHTML('afterbegin', logo);
  }
  /* Sub-page top tabs (option C): move the sport's subnav under the
     header; lift the rolling score ticker out into its fitted glass
     pill above the sports nav whenever a page script creates it. */
  var sub = document.querySelector('.bottom-nav, nav.bottom');
  if (sub && bar) {
    sub.classList.add('liquid-top-tabs');
    bar.insertAdjacentElement('afterend', sub);
    var moveTicker = function () {
      var tk = sub.querySelector('.stk-ticker');
      if (tk) { tk.classList.add('liquid-ticker-pill'); document.body.appendChild(tk); }
    };
    moveTicker();
    new MutationObserver(moveTicker).observe(sub, {childList:true});
  }

  /* Hero logo stays the page's existing embedded Gold Ascent image; binary PNGs cannot ride the GitHub snapshot push. */

  /* Bottom dock = liquid tabs, injected by sports-menu.js (2026-12-24). */

  function expandThen(el, go) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
    var r = el.getBoundingClientRect(), c = el.cloneNode(true);
    c.className += ' liquid-expand-clone';
    c.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    document.body.appendChild(c);
    requestAnimationFrame(function () { c.classList.add('open'); });
    setTimeout(go, 340);
  }
  document.addEventListener('click', function (e) {
    var tile = e.target.closest('.liquid-tile, .sport-card');
    if (tile) {
      var href = tile.getAttribute('href');
      e.preventDefault();
      expandThen(tile, function () {
        if (tile.dataset.action === 'market-odds') {
          document.querySelectorAll('.liquid-expand-clone').forEach(function (x) { x.remove(); });
          var b = document.getElementById('moHomeBtn'); if (b) { b.click(); b.scrollIntoView({behavior:'smooth'}); }
        } else if (href) location.href = href;
      });
      return;
    }
    var row = e.target.closest('tr, .player-row, .board-row, .pick, .tdlook, button');
    if (row) document.documentElement.style.setProperty('--liquid-origin-y', Math.max(0, Math.min(100, row.getBoundingClientRect().top / innerHeight * 100)) + '%');
  }, true);

  var mo = new MutationObserver(function () {
    document.querySelectorAll('.modal:not(.hidden), .modal-card, .sheet, #view-player.active, .player-card').forEach(function (el) {
      if (el.offsetParent !== null && !el.classList.contains('liquid-card-open')) el.classList.add('liquid-card-open');
    });
  });
  mo.observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['class','hidden','style']});

  var q = document.querySelector('.quicklinks-card');
  if (q && !q.querySelector('.liquid-ql-toggle')) {
    q.classList.add('liquid-ql', 'collapsed');
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'liquid-ql-toggle'; btn.setAttribute('aria-expanded','false');
    btn.innerHTML = '<span>Quick links</span><span class="liquid-chev" aria-hidden="true">▾</span>';
    btn.addEventListener('click', function () {
      var open = q.classList.toggle('collapsed') === false;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    q.insertBefore(btn, q.firstChild);
  }

  var board = document.getElementById('liquidBoardRows');
  if (!board) return;
  var fetchJson = function (p) {
    var f = window.dataFetch ? dataFetch(p, {cache:'no-store'}) : fetch(p);
    return f.then(function (r) { if (!r.ok) throw 0; return r.json(); });
  };
  var implied = function (o) { o = parseFloat(o); return isNaN(o) ? null : (o > 0 ? 100/(o+100) : -o/(-o+100)); };
  var fair = function (p) { return p >= .5 ? '-' + Math.round(100*p/(1-p)) : '+' + Math.round(100*(1-p)/p); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  Promise.allSettled([fetchJson('data/market-odds.json'), fetchJson('data/soccer-eng.1.json'), fetchJson('data/nfl-bestbook.json').then(function (bb) { return fetchJson('data/nfl-2026-w' + bb.week + '.json'); })]).then(function (res) {
    var rows = [], used = {};
    var moData = res[0].status === 'fulfilled' ? res[0].value : null;
    function bestSport(key, label, href) {
      var sp = moData && moData.sports && moData.sports[key], best = null;
      if (sp) Object.keys(sp.markets || {}).forEach(function (mk) {
        ((sp.markets[mk] || {}).rows || []).forEach(function (r) {
          if (r.alt || r.modelP == null || r.bestOdds == null) return;
          var imp = implied(r.bestOdds); if (imp == null) return;
          var edge = r.modelP - imp;
          if (!best || edge > best.edge) best = {sport:label, href:href, name:r.name, team:r.team, market:(sp.markets[mk].label || mk) + (r.line != null ? ' ' + r.line : ''), p:r.modelP, book:r.bestBook, odds:r.bestOdds, edge:edge};
        });
      });
      if (best) { rows.push(best); used[best.name] = 1; }
      else rows.push({sport:label, href:href, name:'No slate priced right now', market:'Check back on game day', p:null});
    }
    bestSport('nhl', 'NHL', 'nhl.html');
    bestSport('nba', 'NBA', 'nba.html');
    bestSport('nfl', 'Football', 'nfl.html');
    if (rows[2].p == null && res[2].status === 'fulfilled') {
      var fp = (res[2].value.players || []).filter(function (x) { return x.td && x.status !== 'Out'; }).sort(function (a,b) { return b.td.any - a.td.any; })[0];
      if (fp) { rows[2] = {sport:'Football', href:'nfl.html', name:fp.name, team:fp.team, market:'Anytime TD · Week ' + res[2].value.week, p:fp.td.any}; used[fp.name] = 1; }
    }
    var soc = res[1].status === 'fulfilled' ? res[1].value : null;
    var spick = soc && (soc.players || []).slice().sort(function (a,b) { return (b.anytime||0)-(a.anytime||0); })[0];
    if (spick) rows.push({sport:'Soccer', href:'soccer.html', name:spick.name, team:spick.team, market:'Anytime goalscorer · ' + (soc.leagueName || ''), p:spick.anytime});
    else rows.push({sport:'Soccer', href:'soccer.html', name:'No slate priced right now', market:'Check back on game day', p:null});
    // Market Odds: biggest remaining gap, distinct player.
    var best = null;
    if (moData) Object.keys(moData.sports || {}).forEach(function (key) {
      var sp = moData.sports[key];
      Object.keys(sp.markets || {}).forEach(function (mk) {
        ((sp.markets[mk] || {}).rows || []).forEach(function (r) {
          if (r.alt || used[r.name] || r.modelP == null || r.bestOdds == null) return;
          var imp = implied(r.bestOdds); if (imp == null) return;
          var edge = r.modelP - imp;
          if (!best || edge > best.edge) best = {sport:'Market Odds', href:'market-odds.html', name:r.name, team:r.team, market:(sp.markets[mk].label || mk) + (r.line != null ? ' ' + r.line : ''), p:r.modelP, book:r.bestBook, odds:r.bestOdds, edge:edge};
        });
      });
    });
    if (best) rows.push(best);
    board.innerHTML = rows.map(function (r) {
      var right = r.p == null ? '' : '<span class="liquid-board-p">' + Math.round(r.p*100) + '%</span><span class="liquid-board-fair">fair ' + fair(r.p) + (r.book ? ' · ' + esc(r.book) + ' ' + esc(r.odds) : '') + '</span>';
      return '<a class="liquid-board-row" href="' + r.href + '"><span class="liquid-sport-pill">' + esc(r.sport) + '</span><span class="liquid-board-main"><b>' + esc(r.name) + (r.team ? ' <small>(' + esc(r.team) + ')</small>' : '') + '</b><small>' + esc(r.market || '') + '</small></span><span class="liquid-board-right">' + right + '</span></a>';
    }).join('');
  });
})();
