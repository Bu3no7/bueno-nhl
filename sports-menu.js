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

/* ============ Liquid tabs bottom dock (2026-12-24, Alex's go) ============
   Icons-only floating pill: Home NHL NBA NFL Soccer UFC MLB + three
   dots (Market Odds). Gold liquid blob springs between tabs with a
   gooey trailing droplet; blob starts on the current page, no load
   animation. Opened player cards/sheets sit above it (dock z 240 <
   playerModal 310 / sports-sheet 600). */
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

  var css = document.createElement('style');
  css.textContent =
    'body{padding-bottom:calc(88px + env(safe-area-inset-bottom))}' +
    '.bueno-dock{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));width:min(380px,calc(100% - 20px));z-index:240}' +
    '.bueno-dock-in{position:relative;display:flex;padding:5px;border-radius:999px;background:rgba(10,18,36,.72);border:1px solid rgba(165,195,255,.28);backdrop-filter:blur(22px) saturate(1.5);-webkit-backdrop-filter:blur(22px) saturate(1.5);box-shadow:0 18px 44px rgba(0,0,0,.5),inset 1px 1px 0 rgba(190,215,255,.16)}' +
    '.bueno-goo{position:absolute;inset:0;filter:url(#bueno-goo);pointer-events:none}' +
    '.bueno-blob{position:absolute;top:5px;bottom:5px;border-radius:999px;background:linear-gradient(180deg,#f5d67b,#e8b84b)}' +
    '.bueno-drop{position:absolute;top:50%;width:34px;height:34px;margin-top:-17px;border-radius:50%;background:linear-gradient(180deg,#f5d67b,#e8b84b);opacity:0}' +
    '.bueno-dock a{flex:1;position:relative;z-index:2;color:#a8b4c8;display:flex;align-items:center;justify-content:center;padding:12px 2px;border-radius:999px;transition:color .25s;-webkit-tap-highlight-color:transparent}' +
    '.bueno-dock a svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;display:block}' +
    '.bueno-dock a.on{color:#1a1405}';
  document.head.appendChild(css);

  var nav = document.createElement('nav');
  nav.className = 'bueno-dock'; nav.setAttribute('aria-label', 'Sports');
  nav.innerHTML =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<filter id="bueno-goo"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/>' +
    '<feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter></defs></svg>' +
    '<div class="bueno-dock-in"><div class="bueno-goo"><div class="bueno-blob"></div><div class="bueno-drop"></div></div>' +
    TABS.map(function (t, i) {
      return '<a href="' + t[0] + '" aria-label="' + t[1] + '" title="' + t[1] + '"' +
        (i === cur ? ' class="on" aria-current="page"' : '') +
        '><svg viewBox="0 0 24 24" aria-hidden="true">' + t[2] + '</svg></a>';
    }).join('') + '</div>';
  document.body.appendChild(nav);

  var dock = nav.querySelector('.bueno-dock-in'),
      blob = nav.querySelector('.bueno-blob'),
      drop = nav.querySelector('.bueno-drop'),
      pos = cur, vel = 0, target = cur, raf = null;
  function tabW() { return (dock.clientWidth - 10) / TABS.length; }
  function render() {
    var w = tabW(), x = 5 + pos * w,
        stretch = Math.min(Math.abs(vel) * 0.9, 26);
    blob.style.left = (x - stretch / 2) + 'px';
    blob.style.width = (w + stretch) + 'px';
    drop.style.left = (5 + cur * w + w / 2 - 17) + 'px';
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
  nav.querySelectorAll('a').forEach(function (a, i) {
    a.addEventListener('click', function (e) {
      if (i === cur) { e.preventDefault(); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); return; }
      if (reduced) return; /* plain navigation */
      e.preventDefault();
      cur = i; target = i;
      nav.querySelectorAll('a').forEach(function (b, j) { b.classList.toggle('on', j === i); });
      if (!raf) raf = requestAnimationFrame(step);
      setTimeout(function () { location.href = TABS[i][0]; }, 240);
    });
  });
  addEventListener('resize', render);
  render();
})();
