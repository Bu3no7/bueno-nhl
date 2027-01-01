/* Bueno Sports Liquid Glass layer (2026-12-23). Display/navigation only:
   engines, pricing and data pipelines are untouched. */
(function () {
  document.body.classList.add('liquid');

  var pageName = location.pathname.split('/').pop() || '';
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

  /* $100 ATD giveaway pill guard (2027-01-01, Alex): the giveaway entry
     is a small pill directly above the MARKET ODDS button on Home. It
     kept disappearing on Alex's phone across refreshes (stale HTML + stale
     liquid.js held together, bfcache restore). This guard runs on load,
     on pageshow (bfcache), on visibility return, on any DOM removal via
     MutationObserver, and on a few timed re-checks: if the pill is
     missing, misplaced, or hidden, it is (re)inserted right above the
     Market Odds button. It also removes the old big giveaway card if a
     stale cached index.html meets this newer liquid.js. The New Year
     countdown pill is fixed top-right and never overlaps this in-flow
     pill. Stops after the Sunday Jan 3 giveaway. */
  (function () {
    if (Date.now() > new Date('2027-01-04T00:00:00-07:00').getTime()) return;
    var CSS =
      '.atd-giveaway-pill{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:10px;' +
      'text-decoration:none;color:#f5ecd7;background:linear-gradient(160deg,#1a1408,#0a0a0a 65%);' +
      'border:1.5px solid rgba(212,175,55,.65);border-radius:999px;padding:11px 16px;margin:0 0 12px;' +
      'box-shadow:0 0 22px rgba(212,175,55,.16);-webkit-tap-highlight-color:transparent}' +
      '.atd-giveaway-pill:active{transform:scale(.99)}' +
      '.atd-giveaway-pill-main{font-size:14.5px;font-weight:800;letter-spacing:.04em;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.atd-giveaway-pill-main b{color:#e8c766}' +
      '.atd-giveaway-pill-sub{display:block;font-size:11px;font-weight:600;letter-spacing:.02em;color:#cbbf9f;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.atd-giveaway-pill-cta{flex:none;background:linear-gradient(180deg,#e8c766,#b8912e);color:#171106;' +
      'font-weight:800;font-size:12.5px;border-radius:999px;padding:7px 12px;white-space:nowrap}' +
      '@media(max-width:360px){.atd-giveaway-pill{padding:10px 12px;gap:8px}.atd-giveaway-pill-main{font-size:13px}.atd-giveaway-pill-sub{font-size:10.5px}.atd-giveaway-pill-cta{padding:6px 10px;font-size:12px}}';
    var busy = false;
    function ensurePill() {
      if (busy) return;
      var btn = document.getElementById('moHomeBtn');
      if (!btn || !btn.parentNode) return;
      busy = true;
      try {
        document.querySelectorAll('.atd-giveaway-card').forEach(function (el) { el.remove(); });
        if (!document.getElementById('atd-giveaway-pill-css')) {
          var st = document.createElement('style');
          st.id = 'atd-giveaway-pill-css';
          st.textContent = CSS;
          btn.parentNode.insertBefore(st, btn);
        }
        var pill = document.getElementById('atdGiveawayPill');
        if (!pill) {
          pill = document.createElement('a');
          pill.className = 'atd-giveaway-pill';
          pill.id = 'atdGiveawayPill';
          pill.href = 'giveaway.html';
          pill.setAttribute('aria-label', 'Enter the $100 ATD giveaway');
          pill.innerHTML =
            '<span class="atd-giveaway-pill-main"><b>$100 GIVEAWAY</b> \u00b7 Pick the TDs' +
            '<span class="atd-giveaway-pill-sub">24 touchdown picks \u00b7 locks Sun 10:30 AM</span></span>' +
            '<span class="atd-giveaway-pill-cta">Enter&nbsp;\u203a</span>';
        }
        if (pill.nextElementSibling !== btn) btn.parentNode.insertBefore(pill, btn);
        if (pill.hidden) pill.hidden = false;
        if (pill.style.display === 'none') pill.style.display = '';
      } finally { busy = false; }
    }
    ensurePill();
    [400, 1200, 3000, 6000, 10000].forEach(function (ms) { setTimeout(ensurePill, ms); });
    addEventListener('pageshow', ensurePill);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) ensurePill(); });
    var landing = document.getElementById('view-landing');
    if (landing && window.MutationObserver) {
      var queued = false;
      new MutationObserver(function () {
        if (queued || busy) return;
        queued = true;
        setTimeout(function () { queued = false; ensurePill(); }, 60);
      }).observe(landing, { childList: true, subtree: true });
    }
  })();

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
