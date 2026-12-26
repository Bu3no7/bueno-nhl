/* ============ Sports menu (hamburger) — shared by every page ============
   Any element with [data-sports-menu] opens a bottom sheet listing all
   six sports with their official league logos (Soccer, a seven-league
   section, uses the ball mark from its own page instead). Tapping one
   navigates to that sport's page. Emoji shows only if a logo fails. */
(function () {
  const SPORTS = [
    { key: 'nhl', name: 'Hockey', href: 'nhl.html', emoji: '🏒',
      logo: 'https://assets.nhle.com/logos/nhl/svg/NHL_light.svg' },
    { key: 'nba', name: 'Basketball', href: 'nba.html', emoji: '🏀',
      logo: 'https://a.espncdn.com/i/teamlogos/leagues/500/nba.png' },
    { key: 'mlb', name: 'Baseball', href: 'mlb.html', emoji: '⚾',
      logo: 'https://a.espncdn.com/i/teamlogos/leagues/500/mlb.png' },
    { key: 'nfl', name: 'Football', href: 'nfl.html', emoji: '🏈',
      logo: 'https://a.espncdn.com/i/teamlogos/leagues/500/nfl.png' },
    { key: 'ufc', name: 'UFC', href: 'ufc.html', emoji: '🥊', invert: true,
      logo: 'https://a.espncdn.com/i/teamlogos/leagues/500/ufc.png' },
    { key: 'soccer', name: 'Soccer', href: 'soccer.html', emoji: '⚽',
      svg: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#B9E356" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 8.4 15.4 10.9 14.1 14.9H9.9L8.6 10.9Z"/><path d="M12 8.4V4.9M15.4 10.9l3.3-1.1M14.1 14.9l2.1 2.8M9.9 14.9l-2.1 2.8M8.6 10.9 5.3 9.8"/></svg>' },
  ];
  const here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const isHome = here === '' || here === 'index.html';
  const currentKey = isHome ? null
    : (SPORTS.find((s) => s.href === here) || {}).key || null;

  const sheet = document.createElement('div');
  sheet.className = 'sports-sheet';
  sheet.hidden = true;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', 'Choose a sport');
  sheet.innerHTML = `
    <div class="sports-backdrop"></div>
    <div class="sports-panel">
      <div class="sports-head">
        <span>Choose a sport</span>
        <button class="sports-close" type="button" aria-label="Close">&times;</button>
      </div>
      <a class="sports-row${isHome ? ' current' : ''}" href="index.html">
        <span class="sports-ico">⌂</span>
        <span class="sports-name">Home</span>
        ${isHome ? '<span class="sports-tag">You\'re here</span>' : '<span class="sports-arrow">›</span>'}
      </a>
      ${SPORTS.map((s) => `
      <a class="sports-row${s.key === currentKey ? ' current' : ''}" href="${s.href}">
        <span class="sports-ico">${s.svg ? s.svg : `<img src="${s.logo}" alt="" loading="lazy"${s.invert ? ' class="logo-invert"' : ''} onerror="this.parentNode.textContent='${s.emoji}'">`}</span>
        <span class="sports-name">${s.name}</span>
        ${s.key === currentKey ? '<span class="sports-tag">You\'re here</span>' : '<span class="sports-arrow">›</span>'}
      </a>`).join('')}
    </div>`;
  document.body.appendChild(sheet);

  const open = () => { sheet.hidden = false; document.body.classList.add('sheet-open'); };
  const close = () => { sheet.hidden = true; document.body.classList.remove('sheet-open'); };
  sheet.querySelector('.sports-backdrop').addEventListener('click', close);
  sheet.querySelector('.sports-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.querySelectorAll('[data-sports-menu]').forEach((b) =>
    b.addEventListener('click', open));
})();

/* ============ Liquid tabs dock v2: draggable + collapsible (2026-12-26,
   Alex approved mock v2) ============
   Icons-only floating pill: Home NHL NBA NFL Soccer UFC MLB + three
   dots (Market Odds), gold liquid blob springs between tabs. Drag the
   pill to any edge (snaps; vertical on sides), chevron collapses it to
   the current page's icon (tap that icon to bring it back), gear opens
   Dock settings with the bring-it-back explainer. Edge/collapsed/help/
   snow persist in localStorage. Nav snow pile (liquid.js Christmas)
   only runs on the full dock at the bottom — state is exposed as
   window.__buenoDock + 'bueno-dock-state' events for that gate.
   Opened player cards/sheets sit above it (dock z 240). */
(function () {
  if (document.querySelector('.bueno-dock')) return;
  var TABS = [
    ['index.html', 'Home', '<path d="M3 11 12 4l9 7"/><path d="M6 10v9h12v-9"/>'],
    ['nhl.html', 'NHL', '<circle cx="12" cy="12" r="8"/><path d="M5 8c4 2 10 2 14 0M5 16c4-2 10-2 14 0"/>'],
    ['nba.html', 'NBA', '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12"/>'],
    ['nfl.html', 'NFL', '<ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-30 12 12)"/><path d="M9.5 9.5l5 5M11 8.8l1.4 1.4M13 10.8l1.4 1.4"/>'],
    ['soccer.html', 'Soccer', '<circle cx="12" cy="12" r="8.5"/><path d="M12 8l3 2.2-1.1 3.5h-3.8L9 10.2zM12 3.5V8M20 9l-5 .2M17.5 18.5l-2.6-4.8M6.5 18.5l2.6-4.8M4 9l5 .2"/>'],
    ['ufc.html', 'UFC', '<path d="M8 3.5h8l4.5 4.5v8L16 20.5H8L3.5 16V8z"/><path d="M8.5 9.5c2 1.6 5 1.6 7 0"/>'],
    ['mlb.html', 'MLB', '<circle cx="12" cy="12" r="8.5"/><path d="M6.5 5.5c2.5 2 2.5 11 0 13M17.5 5.5c-2.5 2-2.5 11 0 13"/>'],
    ['market-odds.html', 'Market Odds', '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>']
  ];
  var here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (here === '') here = 'index.html';
  var cur = TABS.findIndex(function (t) { return t[0] === here; });
  if (cur < 0) cur = 7; /* alerts etc: blob rests on dots */
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var state = { edge: 'bottom', collapsed: false, help: true, snow: true };
  try {
    var saved = JSON.parse(localStorage.getItem('bueno-dock-v2') || 'null');
    if (saved) {
      if (['bottom','top','left','right'].indexOf(saved.edge) >= 0) state.edge = saved.edge;
      state.collapsed = !!saved.collapsed;
      state.help = saved.help !== false;
      state.snow = saved.snow !== false;
    }
  } catch (e) {}
  function save() {
    try { localStorage.setItem('bueno-dock-v2', JSON.stringify(state)); } catch (e) {}
    window.__buenoDock = state;
    document.dispatchEvent(new CustomEvent('bueno-dock-state', { detail: state }));
  }
  window.__buenoDock = state;

  var css = document.createElement('style');
  css.textContent =
    'body{padding-bottom:calc(88px + env(safe-area-inset-bottom))}' +
    '.bueno-dock{position:fixed;z-index:240;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;width:min(420px,calc(100% - 16px))}' +
    '.bueno-dock.dock-snapping{transition:left .32s cubic-bezier(.2,.9,.25,1.15),top .32s cubic-bezier(.2,.9,.25,1.15),bottom .32s cubic-bezier(.2,.9,.25,1.15),transform .32s cubic-bezier(.2,.9,.25,1.15)}' +
    '.bueno-dock.dock-dragging{cursor:grabbing;transition:none}' +
    '.bueno-dock.dock-edge-bottom{left:50%;transform:translateX(-50%);top:auto;bottom:calc(14px + env(safe-area-inset-bottom))}' +
    '.bueno-dock.dock-edge-top{left:50%;transform:translateX(-50%);top:calc(84px + env(safe-area-inset-top));bottom:auto!important}' +
    '.bueno-dock.dock-edge-left{left:10px;right:auto;top:50%;transform:translateY(-50%);bottom:auto!important;width:64px}' +
    '.bueno-dock.dock-edge-right{right:10px;left:auto;top:50%;transform:translateY(-50%);bottom:auto!important;width:64px}' +
    '.bueno-dock.dock-collapsed{width:auto!important}' +
    '.bueno-dock-in{position:relative;display:flex;align-items:center;padding:5px;border-radius:999px;background:rgba(10,18,36,.72);border:1px solid rgba(165,195,255,.28);backdrop-filter:blur(22px) saturate(1.5);-webkit-backdrop-filter:blur(22px) saturate(1.5);box-shadow:0 18px 44px rgba(0,0,0,.5),inset 1px 1px 0 rgba(190,215,255,.16)}' +
    '.bueno-dock.dock-dragging .bueno-dock-in{box-shadow:0 22px 50px rgba(0,0,0,.65),0 0 0 2px rgba(45,212,191,.65)}' +
    '.bueno-dock.dock-vertical .bueno-dock-in{flex-direction:column}' +
    '.bueno-goo{position:absolute;inset:0;filter:url(#bueno-goo);pointer-events:none}' +
    '.bueno-blob{position:absolute;top:5px;bottom:5px;border-radius:999px;background:linear-gradient(180deg,#f5d67b,#e8b84b)}' +
    '.bueno-dock.dock-vertical .bueno-blob{top:auto;bottom:auto;left:5px;right:5px}' +
    '.bueno-drop{position:absolute;top:50%;width:34px;height:34px;margin-top:-17px;border-radius:50%;background:linear-gradient(180deg,#f5d67b,#e8b84b);opacity:0}' +
    '.bueno-dock a{flex:1;position:relative;z-index:2;color:#a8b4c8;display:flex;align-items:center;justify-content:center;min-height:44px;padding:12px 2px;border-radius:999px;transition:color .25s;-webkit-tap-highlight-color:transparent}' +
    '.bueno-dock.dock-vertical a{flex:0 0 44px;width:44px;padding:2px}' +
    '.bueno-dock a svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;display:block}' +
    '.bueno-dock a.on{color:#1a1405}' +
    '.bueno-dock-ctl{flex:0 0 32px;width:32px;height:44px;border:0;border-radius:999px;background:rgba(255,255,255,.08);color:#2dd4bf;display:grid;place-items:center;padding:0;position:relative;z-index:2;-webkit-tap-highlight-color:transparent}' +
    '.bueno-dock.dock-vertical .bueno-dock-ctl{flex-basis:36px;width:44px;height:36px}' +
    '.bueno-dock-ctl svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.bueno-dock.dock-vertical .bueno-dock-chev svg{transform:rotate(90deg)}' +
    '.bueno-dock.dock-collapsed .bueno-goo,.bueno-dock.dock-collapsed .bueno-dock-ctl{display:none}' +
    '.bueno-dock.dock-collapsed a{display:none}' +
    '.bueno-dock.dock-collapsed a.on{display:flex;flex:0 0 44px;width:44px;height:44px;padding:0;background:linear-gradient(145deg,rgba(45,212,191,.45),rgba(232,193,90,.4));color:#fff}' +
    '.bueno-dock.dock-collapsed a.on::after{content:"";position:absolute;top:3px;right:3px;width:9px;height:9px;border-radius:50%;background:#2dd4bf;border:2px solid #0a1c33}' +
    '.bueno-dock:not(.dock-full-bottom) #xmasNavPile{display:none!important}' +
    '.bueno-dock-ghost{position:fixed;z-index:239;border:2px dashed rgba(45,212,191,.8);border-radius:999px;pointer-events:none;display:none;background:rgba(45,212,191,.08)}' +
    '.bueno-dock-toast{position:fixed;left:50%;bottom:calc(118px + env(safe-area-inset-bottom));transform:translate(-50%,12px);z-index:610;max-width:calc(100vw - 32px);padding:11px 16px;border-radius:999px;background:rgba(10,28,51,.92);border:1px solid rgba(45,212,191,.6);color:#c9f5ee;font-size:13.5px;font-weight:600;text-align:center;opacity:0;pointer-events:none;transition:.3s;backdrop-filter:blur(14px)}' +
    '.bueno-dock-toast.show{opacity:1;transform:translate(-50%,0)}' +
    '.bueno-dock-sheet{position:fixed;left:12px;right:12px;bottom:calc(46px + env(safe-area-inset-bottom));z-index:620;max-width:496px;margin:0 auto;border-radius:26px;background:#0d1e36;color:#eef4ff;border:1px solid rgba(255,255,255,.2);padding:18px;box-shadow:0 24px 60px rgba(0,0,0,.6);transform:translateY(16px);opacity:0;pointer-events:none;transition:.28s;font-family:inherit}' +
    '.bueno-dock-sheet.open{transform:none;opacity:1;pointer-events:auto}' +
    '.bueno-dock-sheet h2{font-size:17px;margin:0 0 4px}.bueno-dock-sheet .why{color:#9fb3cc;font-size:13.5px;line-height:1.5;margin:0 0 12px}' +
    '.bueno-dock-setrow{display:flex;align-items:center;gap:12px;padding:12px 2px;border-top:1px solid rgba(255,255,255,.09)}' +
    '.bueno-dock-setrow b{display:block;font-size:15px}.bueno-dock-setrow small{color:#9fb3cc;font-size:12.5px;line-height:1.4;display:block;margin-top:2px}' +
    '.bueno-dock-switch{margin-left:auto;flex:0 0 52px;width:52px;height:44px;border:0;background:transparent;position:relative;padding:0}' +
    '.bueno-dock-switch::before{content:"";position:absolute;left:0;top:6px;width:52px;height:32px;border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.12);box-sizing:border-box}' +
    '.bueno-dock-switch::after{content:"";position:absolute;top:10px;left:4px;width:24px;height:24px;border-radius:50%;background:#dbe7f7;transition:.22s}' +
    '.bueno-dock-switch[aria-checked="true"]::before{background:rgba(45,212,191,.45);border-color:#2dd4bf}' +
    '.bueno-dock-switch[aria-checked="true"]::after{left:24px;background:#fff}' +
    '.bueno-dock-howto{margin-top:12px;border:1px dashed rgba(232,193,90,.55);border-radius:16px;padding:12px 14px;background:rgba(232,193,90,.07);font-size:13.5px;line-height:1.65;color:#f3e5bd}' +
    '.bueno-dock-howto b{color:#e8c15a}' +
    '.bueno-dock-done{width:100%;min-height:44px;margin-top:14px;border-radius:999px;border:0;background:linear-gradient(145deg,rgba(45,212,191,.5),rgba(232,193,90,.45));color:#fff;font-weight:800;font-size:15px}';
  document.head.appendChild(css);

  var nav = document.createElement('nav');
  nav.className = 'bueno-dock'; nav.setAttribute('aria-label', 'Sports dock — draggable');
  nav.innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<filter id="bueno-goo"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/>' +
    '<feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter></defs></svg>' +
    '<div class="bueno-dock-in"><div class="bueno-goo"><div class="bueno-blob"></div><div class="bueno-drop"></div></div>' +
    TABS.map(function (t, i) {
      return '<a href="' + t[0] + '" aria-label="' + t[1] + '" title="' + t[1] + '"' +
        (i === cur ? ' class="on" aria-current="page"' : '') +
        '><svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + '</svg></a>';
    }).join('') +
    '<button type="button" class="bueno-dock-ctl bueno-dock-gear" aria-label="Dock settings" title="Dock settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg></button>' +
    '<button type="button" class="bueno-dock-ctl bueno-dock-chev" aria-label="Collapse dock" title="Collapse dock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>' +
    '</div>';
  document.body.appendChild(nav);

  var ghost = document.createElement('div'); ghost.className = 'bueno-dock-ghost'; ghost.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ghost);
  var toast = document.createElement('div'); toast.className = 'bueno-dock-toast'; toast.setAttribute('role', 'status');
  document.body.appendChild(toast);
  var sheet = document.createElement('section');
  sheet.className = 'bueno-dock-sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Dock settings');
  sheet.innerHTML =
    '<h2>Dock settings</h2>' +
    '<p class="why">The dock can shrink to one icon so it stays out of your way — it never disappears.</p>' +
    '<div class="bueno-dock-setrow"><div><b>Collapse dock</b><small>Shrinks the pill to a single icon showing the page you are on.</small></div>' +
    '<button type="button" class="bueno-dock-switch" data-sw="collapsed" role="switch" aria-label="Collapse dock"></button></div>' +
    '<div class="bueno-dock-setrow"><div><b>Help tips</b><small>Shows a short hint when you collapse or move the dock.</small></div>' +
    '<button type="button" class="bueno-dock-switch" data-sw="help" role="switch" aria-label="Help tips"></button></div>' +
    '<div class="bueno-dock-setrow"><div><b>Nav snow</b><small>Snow pile collects only on the full dock at the bottom — none when collapsed or moved to another edge.</small></div>' +
    '<button type="button" class="bueno-dock-switch" data-sw="snow" role="switch" aria-label="Nav snow"></button></div>' +
    '<div class="bueno-dock-howto"><b>Bring the dock back:</b> tap the single icon — that is your current page — and the full dock expands where it sits.<br>' +
    '<b>Move it:</b> press and drag the dock (or the collapsed icon) to any edge; it snaps and turns vertical on the sides.<br>' +
    '<b>Collapse it:</b> tap the chevron at the end of the pill, or flip Collapse dock above.</div>' +
    '<button type="button" class="bueno-dock-done">Done</button>';
  document.body.appendChild(sheet);

  var dock = nav.querySelector('.bueno-dock-in'),
      blob = nav.querySelector('.bueno-blob'),
      drop = nav.querySelector('.bueno-drop'),
      pos = cur, vel = 0, target = cur, raf = null, moved = false;
  function vertical() { return state.edge === 'left' || state.edge === 'right'; }
  function tabSize() {
    /* tabs share the pill with the gear + chevron controls (32px each
       horizontal, 36px each vertical) plus 10px padding */
    return vertical() ? 44 : (dock.clientWidth - 10 - 64) / TABS.length;
  }
  function render() {
    if (state.collapsed) return;
    var w = tabSize(), stretch = Math.min(Math.abs(vel) * 0.9, 26);
    if (vertical()) {
      var y = 5 + pos * w;
      blob.style.top = (y - stretch / 2) + 'px';
      blob.style.height = (w + stretch) + 'px';
      blob.style.left = '5px'; blob.style.right = '5px'; blob.style.width = 'auto';
      drop.style.left = '50%'; drop.style.marginLeft = '-17px';
      drop.style.top = (5 + cur * w + w / 2) + 'px';
    } else {
      var x = 5 + pos * w;
      blob.style.left = (x - stretch / 2) + 'px';
      blob.style.width = (w + stretch) + 'px';
      blob.style.top = '5px'; blob.style.bottom = '5px'; blob.style.height = 'auto';
      drop.style.marginLeft = '0';
      drop.style.left = (5 + cur * w + w / 2 - 17) + 'px';
      drop.style.top = '50%';
    }
    drop.style.opacity = Math.abs(vel) > 0.004 ? 1 : 0;
    drop.style.transform = 'scale(' + Math.max(.35, 1 - Math.abs(pos - cur) * .55) + ')';
  }
  function step() {
    vel += (target - pos) * 0.14; vel *= 0.78; pos += vel;
    if (Math.abs(target - pos) < 0.001 && Math.abs(vel) < 0.001) {
      pos = target; vel = 0; render(); raf = null; return;
    }
    render(); raf = requestAnimationFrame(step);
  }
  var toastT = null;
  function showToast(msg) {
    if (!state.help) return;
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('show'); }, 3400);
  }
  function syncSheet() {
    sheet.querySelectorAll('.bueno-dock-switch').forEach(function (sw) {
      sw.setAttribute('aria-checked', state[sw.dataset.sw] ? 'true' : 'false');
    });
  }
  function apply(animate) {
    nav.classList.remove('dock-edge-bottom','dock-edge-top','dock-edge-left','dock-edge-right');
    nav.classList.add('dock-edge-' + state.edge);
    nav.classList.toggle('dock-vertical', vertical());
    nav.classList.toggle('dock-collapsed', state.collapsed);
    nav.classList.toggle('dock-full-bottom', state.edge === 'bottom' && !state.collapsed);
    if (animate && !reduced) {
      nav.classList.add('dock-snapping');
      setTimeout(function () { nav.classList.remove('dock-snapping'); }, 360);
    }
    syncSheet(); save();
    requestAnimationFrame(render); setTimeout(render, 370);
  }
  function setCollapsed(on, quiet) {
    state.collapsed = on; apply(true);
    if (!quiet) showToast(on
      ? 'Collapsed — tap the ' + TABS[cur][1] + ' icon to bring the dock back'
      : 'Dock back. Drag it anywhere.');
  }

  nav.querySelectorAll('a').forEach(function (a, i) {
    a.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); return; }
      if (state.collapsed) { e.preventDefault(); setCollapsed(false); return; }
      if (i === cur) { e.preventDefault(); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); return; }
      if (reduced) return; /* plain navigation */
      e.preventDefault();
      cur = i; target = i;
      nav.querySelectorAll('a').forEach(function (b, j) { b.classList.toggle('on', j === i); });
      if (!raf) raf = requestAnimationFrame(step);
      setTimeout(function () { location.href = TABS[i][0]; }, 240);
    });
  });
  nav.querySelector('.bueno-dock-chev').addEventListener('click', function () {
    if (!moved) setCollapsed(true);
  });
  nav.querySelector('.bueno-dock-gear').addEventListener('click', function () {
    if (!moved) { syncSheet(); sheet.classList.add('open'); }
  });
  sheet.querySelector('.bueno-dock-done').addEventListener('click', function () {
    sheet.classList.remove('open');
  });
  sheet.querySelectorAll('.bueno-dock-switch').forEach(function (sw) {
    sw.addEventListener('click', function () {
      var key = sw.dataset.sw;
      if (key === 'collapsed') setCollapsed(!state.collapsed);
      else {
        state[key] = !state[key]; syncSheet(); save();
        if (key === 'help' && state.help) showToast('Help tips on — tap the collapsed icon to expand the dock');
      }
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') sheet.classList.remove('open');
  });

  /* Drag to any edge, snap on release with ghost preview. */
  function nearestEdge(cx, cy) {
    var d = { bottom: innerHeight - cy, top: cy, left: cx, right: innerWidth - cx };
    return Object.keys(d).reduce(function (a, b) { return d[a] < d[b] ? a : b; });
  }
  var drag = null;
  nav.addEventListener('pointerdown', function (e) {
    var r = nav.getBoundingClientRect();
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, w: r.width, h: r.height };
    moved = false;
    try { nav.setPointerCapture(e.pointerId); } catch (err) {}
  });
  nav.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!moved && Math.hypot(dx, dy) < 7) return;
    if (!moved) {
      moved = true;
      nav.classList.add('dock-dragging');
      nav.classList.remove('dock-snapping');
      nav.style.width = drag.w + 'px';
      nav.style.transform = 'none';
      nav.style.right = 'auto'; nav.style.bottom = 'auto';
    }
    var x = Math.min(Math.max(drag.ox + dx, 4), innerWidth - drag.w - 4);
    var y = Math.min(Math.max(drag.oy + dy, 4), innerHeight - drag.h - 4);
    nav.style.left = x + 'px'; nav.style.top = y + 'px';
    var edge = nearestEdge(x + drag.w / 2, y + drag.h / 2);
    var vert = edge === 'left' || edge === 'right';
    var gw = state.collapsed ? 56 : (vert ? 64 : Math.min(innerWidth - 16, 420));
    var gh = state.collapsed ? 56 : (vert ? Math.min(innerHeight - 16, 8 * 44 + 10 + 72) : 56);
    ghost.style.display = 'block';
    ghost.style.width = gw + 'px'; ghost.style.height = gh + 'px';
    ghost.style.left = (edge === 'left' ? 10 : edge === 'right' ? innerWidth - 10 - gw : (innerWidth - gw) / 2) + 'px';
    ghost.style.top = (edge === 'top' ? 84 : edge === 'bottom' ? innerHeight - 14 - gh : (innerHeight - gh) / 2) + 'px';
    e.preventDefault();
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var wasMoved = moved;
    var r = nav.getBoundingClientRect();
    drag = null;
    nav.classList.remove('dock-dragging');
    ghost.style.display = 'none';
    nav.style.width = ''; nav.style.transform = '';
    nav.style.left = ''; nav.style.top = ''; nav.style.right = ''; nav.style.bottom = '';
    if (wasMoved) {
      state.edge = nearestEdge(r.left + r.width / 2, r.top + r.height / 2);
      apply(true);
      showToast('Dock: ' + state.edge + (state.edge === 'bottom' && !state.collapsed ? '' : ' — snow pile only collects on the full dock at the bottom'));
      setTimeout(function () { moved = false; }, 80);
    }
  }
  nav.addEventListener('pointerup', endDrag);
  nav.addEventListener('pointercancel', endDrag);
  addEventListener('resize', render);
  apply(false);
})();
