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
  }

  var logo = '<a class="bueno-logo sm liquid-logo" href="index.html" aria-label="Bueno Sports home">' +
    '<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="bueno-ascent-grad" gradientUnits="userSpaceOnUse" x1="20" y1="200" x2="220" y2="52"><stop offset="0" stop-color="#3ADBE3"/><stop offset="1" stop-color="#F5B942"/></linearGradient></defs><polyline points="20,200 70,168 110,178 150,118 190,88 220,52" fill="none" stroke="url(#bueno-ascent-grad)" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/><circle cx="220" cy="52" r="21" fill="#F5B942"/></svg>' +
    '<span class="word">Bueno•Sports</span></a>';
  var bar = document.querySelector('.page-topbar');
  if (bar && !bar.querySelector('.bueno-logo')) {
    var first = bar.querySelector('.top-nav-btn, [data-sports-menu]');
    if (first) first.insertAdjacentHTML('afterend', logo); else bar.insertAdjacentHTML('afterbegin', logo);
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

  var path = location.pathname.split('/').pop() || 'index.html';
  var nav = document.createElement('nav'); nav.className = 'liquid-bottom-nav'; nav.setAttribute('aria-label', 'Sports');
  [['index.html','Home'],['nhl.html','NHL'],['nba.html','NBA'],['nfl.html','Football'],['soccer.html','Soccer'],['ufc.html','UFC'],['market-odds.html','Odds']].forEach(function (it) {
    var a = document.createElement('a'); a.href = it[0]; a.textContent = it[1];
    if (path === it[0] || (path === '' && it[0] === 'index.html')) a.className = 'on';
    nav.appendChild(a);
  });
  document.body.appendChild(nav);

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
