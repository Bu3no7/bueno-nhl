/* ============ UFC page (2026-11-28) — data-driven port of the approved mock.
   Loads the staged UFC JSONs at runtime via dataFetch (jsDelivr CDN with
   same-origin fallback) and renders the mock's layout from them.
   No odds, no model prices anywhere on this page — the model stays parked. */
(function () {
  'use strict';

  var FILES = [
    'data/ufc-schedule.json',
    'data/ufc-fighters.json',
    'data/ufc-results.json',
    'data/ufc-faces.json',
    'data/ufc-types.json',
    'data/ufc-leaders.json',
    'data/ufc-fighter-detail.json'
  ];

  var D = {}; // loaded data, keyed by short name
  var fightersByNorm = {};
  var facesByNorm = {};
  var detailByNorm = {};
  var scheduleFaceByNorm = {}; // norm name -> ESPN fighterId from the schedule

  // ---------- small helpers ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  }
  function normName(s) {
    return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }
  function lastName(name) {
    var parts = String(name || '').trim().split(/\s+/);
    return parts[parts.length - 1];
  }
  function initials(name) {
    var parts = String(name || '').trim().split(/[\s-]+/).filter(Boolean);
    return ((parts[0] || '?')[0] + ((parts[1] || '')[0] || '')).toUpperCase();
  }
  // Date handling: all dates are UTC calendar dates; noon-UTC instant keeps
  // the weekday right when formatted in America/Phoenix.
  var TZ = 'America/Phoenix';
  function noonUTC(ymd) { return new Date(ymd + 'T12:00:00Z'); }
  function fmtLong(ymd) {
    return new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' }).format(noonUTC(ymd));
  }
  function fmtShort(ymd) {
    return new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric' }).format(noonUTC(ymd)).replace(',', ' ·');
  }
  function fmtMonDay(ymd) {
    return new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short', day: 'numeric', year: 'numeric' }).format(noonUTC(ymd));
  }
  function fmtTime(iso) {
    return new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso));
  }
  function fmtClock(secs) {
    var m = Math.floor(secs / 60), s = secs % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function cmToFtIn(cm) {
    var totalIn = Math.round(cm / 2.54);
    return Math.floor(totalIn / 12) + '′' + (totalIn % 12) + '″';
  }
  function methodShort(finish) {
    var f = String(finish || '').toUpperCase();
    if (f === 'SUBMISSION' || f === 'SUB') return 'SUB';
    if (f === 'KO/TKO' || f === 'KO' || f === 'TKO') return 'KO/TKO';
    if (f === 'U-DEC' || f === 'S-DEC' || f === 'M-DEC') return f;
    if (f === 'DEC' || f.indexOf('DEC') >= 0) return 'DEC';
    return f || 'DEC';
  }
  function methodVerb(method) {
    var m = methodShort(method);
    if (m === 'KO/TKO') return 'stops';
    if (m === 'SUB') return 'submits';
    return 'outpoints';
  }
  function methodVerbPast(method) {
    var m = methodShort(method);
    if (m === 'KO/TKO') return 'stopped';
    if (m === 'SUB') return 'submitted';
    return 'outpointed';
  }

  // ---------- data access ----------
  function fighterFor(name) { return fightersByNorm[normName(name)] || null; }
  function faceUrlFor(name) {
    var f = facesByNorm[normName(name)];
    if (f && f.headshotUrl) return f.headshotUrl;
    var id = scheduleFaceByNorm[normName(name)];
    if (id) return 'https://a.espncdn.com/i/headshots/mma/players/full/' + id + '.png';
    return null;
  }
  function detailFor(name) { return detailByNorm[normName(name)] || null; }
  function recordText(f) {
    if (!f) return null;
    return f.wins + '–' + f.losses;
  }
  function streakHTML(f) {
    if (!f || !f.streak) return '';
    var cls = String(f.streak).charAt(0) === 'W' ? 'streak w' : 'streak';
    return ' <span class="' + cls + '">' + esc(f.streak) + '</span>';
  }
  function formDots(name) {
    var d = detailFor(name);
    var hist = (d && d.history) || [];
    if (!hist.length) return '<span class="form-none">No UFC fights on file</span>';
    var last5 = hist.slice(0, 5);
    var words = last5.map(function (h) { return h.result === 'W' ? 'win' : 'loss'; });
    var dots = last5.map(function (h) {
      return '<span class="fdot ' + (h.result === 'W' ? 'w' : 'l') + '" aria-hidden="true">' + (h.result === 'W' ? 'W' : 'L') + '</span>';
    }).join('');
    return '<div class="form" role="img" aria-label="Form, last five fights, newest first: ' + words.join(', ') + '">' + dots + '</div>';
  }
  function formDotsWithCap(name) {
    var d = detailFor(name);
    var hist = (d && d.history) || [];
    if (!hist.length) return '<span class="form-none">No UFC fights on file</span>';
    return formDots(name) + '<div class="form-cap">Last 5 · newest first</div>';
  }

  // Finish-split ring around a face. Gold arcs sized by KO/Sub/Dec share.
  // Arc math mirrors the mock: each arc is (share*100 - 1.5) long, 1.5 gaps,
  // starting at offset -0.8; a lone method renders a plain full circle.
  function ringSVG(f, sizeClass) {
    if (!f) return '';
    var total = (f.koWins || 0) + (f.subWins || 0) + (f.decWins || 0);
    if (!total) return '';
    var parts = [
      { cls: 'fr-ko', n: f.koWins || 0, label: 'KO' },
      { cls: 'fr-sub', n: f.subWins || 0, label: 'submission' },
      { cls: 'fr-dec', n: f.decWins || 0, label: 'decision' }
    ].filter(function (p) { return p.n > 0; });
    var aria = 'Finish split ring: ' + (f.koWins || 0) + ' KO wins, ' + (f.subWins || 0) + ' submission wins, ' + (f.decWins || 0) + ' decision wins';
    var circles = '';
    if (parts.length === 1) {
      circles = '<circle class="' + parts[0].cls + '" cx="50" cy="50" r="46"/>';
    } else {
      var off = -0.8;
      circles = parts.map(function (p) {
        var len = Math.round((p.n / total * 100 - 1.5) * 10) / 10;
        var s = '<circle class="' + p.cls + '" cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="' + len.toFixed(1) + ' ' + (100 - len).toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/>';
        off = off - len - 1.5;
        return s;
      }).join('');
    }
    return '<svg class="fring' + (sizeClass ? ' ' + sizeClass : '') + '" viewBox="0 0 100 100" role="img" aria-label="' + esc(aria) + '"><circle class="fr-track" cx="50" cy="50" r="46"/><g transform="rotate(-90 50 50)">' + circles + '</g></svg>';
  }
  function ringLabels() {
    return '<div class="ring-labels" aria-hidden="true"><span>KO</span><span class="sep">·</span><span class="s-sub">SUB</span><span class="sep">·</span><span class="s-dec">DEC</span></div>';
  }
  function splitCap(f) {
    if (!f) return 'No record on file';
    return '<b>' + (f.koWins || 0) + ' KO</b> · <b>' + (f.subWins || 0) + ' SUB</b> · <b>' + (f.decWins || 0) + ' DEC</b>';
  }
  // Face block. size: 'fo' (hero), 'db' (card detail), 'fc' (fighter card),
  // 'm' (small rows, no ring). Returns the full facecol/ringwrap block when
  // the fighter has a record with wins, otherwise a plain face.
  function faceBlock(name, size) {
    var f = fighterFor(name);
    var url = faceUrlFor(name);
    var init = '<span class="' + (size === 'm' ? 'db-init' : size === 'fo' ? 'fo-init' : 'db-init') + '" aria-hidden="true">' + esc(initials(name)) + '</span>';
    var img = url ? '<img src="' + esc(url) + '" alt="' + esc(name) + ' headshot" loading="lazy" onerror="this.remove()">' : '';
    var faceCls = size === 'fo' ? 'fo-face' : size === 'fc' ? 'fc-face' : size === 'm' ? 'mface' : 'db-face';
    if (size === 'm' || !f || ((f.koWins || 0) + (f.subWins || 0) + (f.decWins || 0)) === 0) {
      return '<div class="' + faceCls + '">' + init + img + '</div>';
    }
    var ring = ringSVG(f, size === 'fo' || size === 'fc' ? '' : 'sm');
    var labels = ringLabels();
    var cap = size === 'fo' ? '<div class="ring-cap">Wins: ' + splitCap(f) + '</div>' : '';
    return '<div class="facecol"><div class="ringwrap"><div class="' + faceCls + '">' + init + img + '</div>' + ring + '</div>' + labels + cap + '</div>';
  }
  function nameBtn(name) {
    return '<button class="fname-btn" type="button" data-open-fighter="' + esc(name) + '">' + esc(name) + '</button>';
  }

  // ---------- hero + stat strip ----------
  function renderHero() {
    var ev = D.schedule.events[0];
    var main = ev.bouts.slice().sort(function (a, b) { return (a.matchNumber || 99) - (b.matchNumber || 99); })[0];
    $('heroNextDate').textContent = fmtShort(ev.date);
    var prefix = ev.name.match(/^UFC (\d+)/) ? 'UFC ' + ev.name.match(/^UFC (\d+)/)[1] : 'UFC Fight Night';
    $('heroNextMeta').textContent = prefix + ' · ' + fmtTime(ev.startsAt) + ' · ' + ev.bouts.length + ' bouts';
    $('heroNextFight').innerHTML = esc(main.red.name) + ' <span class="vs">vs</span> ' + esc(main.blue.name);
    var totalBouts = D.schedule.events.reduce(function (n, e) { return n + e.bouts.length; }, 0);
    var totalResults = D.results.events.reduce(function (n, e) { return n + e.bouts.length; }, 0);
    $('statStrip').innerHTML =
      '<div class="stat"><div class="n">' + totalBouts + '</div><div class="l">Bouts booked across the next two cards</div></div>' +
      '<div class="stat"><div class="n">' + D.fighters.activeCount + '</div><div class="l">Active fighters with records on file</div></div>' +
      '<div class="stat"><div class="n">' + totalResults + '</div><div class="l">Results in from the last four events</div></div>' +
      '<div class="stat"><div class="n">' + D.fighters.totalNames.toLocaleString('en-US') + '</div><div class="l">Fighters in the database, back to 2010</div></div>';
    var target = new Date(ev.startsAt).getTime();
    var cd = $('cd');
    (function tick() {
      var diff = target - Date.now();
      if (diff <= 0) { cd.textContent = 'Card is live'; return; }
      var d = Math.floor(diff / 86400000);
      var h = Math.floor(diff % 86400000 / 3600000);
      var m = Math.floor(diff % 3600000 / 60000);
      var s = Math.floor(diff % 60000 / 1000);
      function p(n) { return (n < 10 ? '0' : '') + n; }
      cd.textContent = d + 'd ' + p(h) + 'h ' + p(m) + 'm ' + p(s) + 's';
    })();
    setInterval(function () {
      var diff = target - Date.now();
      if (diff <= 0) { cd.textContent = 'Card is live'; return; }
      var d = Math.floor(diff / 86400000);
      var h = Math.floor(diff % 86400000 / 3600000);
      var m = Math.floor(diff % 3600000 / 60000);
      var s = Math.floor(diff % 60000 / 1000);
      function p(n) { return (n < 10 ? '0' : '') + n; }
      cd.textContent = d + 'd ' + p(h) + 'h ' + p(m) + 'm ' + p(s) + 's';
    }, 1000);
  }

  // ---------- upcoming cards ----------
  function eventKey(ev) {
    var m = ev.name.match(/^UFC (\d+)/);
    return m ? m[1] : 'fn';
  }
  function eventShortLabel(ev) {
    var m = ev.name.match(/^UFC (\d+)/);
    var d = new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short', day: 'numeric' }).format(noonUTC(ev.date));
    return m ? 'UFC ' + m[1] + ' · ' + d : 'Fight Night · ' + d;
  }
  function mainBout(ev) {
    return ev.bouts.slice().sort(function (a, b) { return (a.matchNumber || 99) - (b.matchNumber || 99); })[0];
  }
  function boutCountText(ev) {
    return ev.bouts.length < 12 ? ev.bouts.length + ' bouts booked so far' : ev.bouts.length + ' bouts';
  }
  function faceoffHTML(ev) {
    var key = eventKey(ev);
    var main = mainBout(ev);
    function side(person, corner, cornerLabel) {
      var f = fighterFor(person.name);
      var rec = f ? esc(recordText(f)) + streakHTML(f) : 'No record on file';
      return '<div class="fo-fighter' + (corner === 'blue' ? ' right' : '') + '">' +
        '<div class="corner ' + corner + '">' + cornerLabel + '</div>' +
        faceBlock(person.name, 'fo') +
        '<div class="fname">' + nameBtn(person.name) + '</div>' +
        '<div class="rec">' + rec + '</div>' +
        formDotsWithCap(person.name) +
        '</div>';
    }
    // last-out lines sit side by side under the grid; rebuild them here
    var red = fighterFor(main.red.name), blue = fighterFor(main.blue.name);
    function lastOut(f) {
      if (!f || !f.lastFight) return '<span></span>';
      return '<span>Last out: ' + (f.lastFight.result === 'W' ? 'beat ' : 'lost to ') + esc(f.lastFight.opponent) + ' — ' + fmtMonDay(f.lastFight.date) + '</span>';
    }
    return '<div class="faceoff" id="faceoff-' + key + '">' +
      '<div class="fo-in">' +
      '<div class="fo-tag"><span>Main event</span><span class="div-badge">' + esc(main.weightClass) + '</span><span>' + main.scheduledRounds + ' rounds</span></div>' +
      '<div class="fo-grid">' +
      side(main.red, 'red', 'Red corner') +
      '<div class="vs-badge" aria-hidden="true">VS</div>' +
      side(main.blue, 'blue', 'Blue corner') +
      '</div>' +
      '<div class="fo-last">' + lastOut(red) + '<span class="r">' + lastOut(blue).replace(/^<span>/, '').replace(/<\/span>$/, '') + '</span></div>' +
      '</div></div>';
  }
  function boutRowHTML(b) {
    function side(person, corner) {
      var f = fighterFor(person.name);
      var rc = f ? esc(recordText(f)) + ' · ' + esc(f.streak || '') : 'No record on file';
      if (corner === 'blue') {
        return '<div class="f r"><span class="nm">' + nameBtn(person.name) + '</span><span class="dotc blue"></span><div class="rc">' + rc + '</div></div>';
      }
      return '<div class="f"><span class="dotc red"></span><span class="nm">' + nameBtn(person.name) + '</span><div class="rc">' + rc + '</div></div>';
    }
    return '<li class="bout">' + side(b.red, 'red') +
      '<div class="mid"><div class="wc">' + esc(b.weightClass) + '</div><div class="rd">' + b.scheduledRounds + ' rounds</div></div>' +
      side(b.blue, 'blue') + '</li>';
  }
  function renderEvents() {
    var tabs = '', panels = '';
    D.schedule.events.forEach(function (ev, i) {
      var key = eventKey(ev);
      var main = mainBout(ev);
      tabs += '<button class="tab" role="tab" id="tab-' + key + '" aria-selected="' + (i === 0 ? 'true' : 'false') + '" aria-controls="panel-' + key + '" data-panel="panel-' + key + '">' +
        esc(eventShortLabel(ev)) + ' <span class="sub">' + esc(lastName(main.red.name)) + ' vs ' + esc(lastName(main.blue.name)) + '</span></button>';
      var sorted = ev.bouts.slice().sort(function (a, b) { return (a.matchNumber || 99) - (b.matchNumber || 99); });
      // The main event gets the face-off hero above; the list shows the rest
      // of the card (same as the approved mock).
      var mainCard = sorted.filter(function (b) { return b.cardSegment === 'main' && b.matchNumber !== 1; });
      var prelims = sorted.filter(function (b) { return b.cardSegment !== 'main'; });
      panels += '<article class="event" id="panel-' + key + '" role="tabpanel" aria-labelledby="tab-' + key + '"' + (i === 0 ? '' : ' hidden') + '>' +
        '<div class="event-head">' +
        '<span class="name">' + esc(ev.name) + '</span>' +
        '<span class="meta"><strong>' + esc(fmtLong(ev.date)) + '</strong> · First bout ' + esc(fmtTime(ev.startsAt)) + ' · ' + esc(boutCountText(ev)) + '</span>' +
        (i === 0 ? '<a class="detail-link" href="#detail">Full card detail</a>' : '') +
        '</div>' +
        faceoffHTML(ev) +
        (mainCard.length ? '<div class="seg">Main card</div><ul class="bouts">' + mainCard.map(boutRowHTML).join('') + '</ul>' : '') +
        (prelims.length ? '<div class="seg">Prelims</div><ul class="bouts">' + prelims.map(boutRowHTML).join('') + '</ul>' : '') +
        '</article>';
    });
    $('eventTabs').innerHTML = tabs;
    $('eventPanels').innerHTML = panels;
  }

  // ---------- card detail (first event only, like the mock) ----------
  function dbSideHTML(person) {
    var f = fighterFor(person.name);
    var rec = f ? esc(recordText(f)) + ' · ' + esc(f.streak || '') : 'No record on file';
    return '<div class="db-side">' +
      faceBlock(person.name, 'db') +
      '<div class="db-info">' +
      '<div class="db-name"><button class="db-name-btn" type="button" data-open-fighter="' + esc(person.name) + '" aria-haspopup="dialog">' + esc(person.name) + '</button></div>' +
      '<div class="db-rec">' + rec + '</div>' +
      formDots(person.name) +
      '</div></div>';
  }
  function dbSideRightHTML(person) {
    var f = fighterFor(person.name);
    var rec = f ? esc(recordText(f)) + ' · ' + esc(f.streak || '') : 'No record on file';
    return '<div class="db-side right">' +
      faceBlock(person.name, 'db') +
      '<div class="db-info">' +
      '<div class="db-name"><button class="db-name-btn" type="button" data-open-fighter="' + esc(person.name) + '" aria-haspopup="dialog">' + esc(person.name) + '</button></div>' +
      '<div class="db-rec">' + rec + '</div>' +
      formDots(person.name) +
      '</div></div>';
  }
  function renderDetail() {
    var ev = D.schedule.events[0];
    var key = eventKey(ev);
    var sorted = ev.bouts.slice().sort(function (a, b) { return (a.matchNumber || 99) - (b.matchNumber || 99); });
    var mainCard = sorted.filter(function (b) { return b.cardSegment === 'main'; });
    var prelims = sorted.filter(function (b) { return b.cardSegment !== 'main'; });
    var d = new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short', day: 'numeric' }).format(noonUTC(ev.date));
    $('detailSub').textContent = 'The ' + d + ' card opened up — every bout with faces, form, finish splits and division tags.';
    function dbout(b, isMain) {
      var rf = fighterFor(b.red.name), bf = fighterFor(b.blue.name);
      var mid = '<div class="db-mid">' +
        (isMain ? '<span class="db-main-tag">Main event</span><a class="db-fo-link" href="#faceoff-' + key + '">Face-off ↑</a>' : '') +
        '<span class="div-badge">' + esc(b.weightClass) + '</span>' +
        '<div class="db-rounds">' + b.scheduledRounds + ' rounds</div>' +
        '<div class="db-splits"><div class="mini-split"><div class="ms-cap">' + splitCap(rf) + '</div></div><div class="db-vs" aria-hidden="true">vs</div><div class="mini-split"><div class="ms-cap">' + splitCap(bf) + '</div></div></div></div>';
      return '<li class="dbout' + (isMain ? ' dbout-main' : '') + '">' + dbSideHTML(b.red) + mid + dbSideRightHTML(b.blue) + '</li>';
    }
    $('detailBody').innerHTML =
      '<article class="event detail-card">' +
      '<div class="event-head"><span class="name">' + esc(ev.name) + '</span>' +
      '<span class="meta"><strong>' + esc(fmtLong(ev.date)) + '</strong> · First bout ' + esc(fmtTime(ev.startsAt)) + ' · ' + esc(boutCountText(ev)) + '</span></div>' +
      (mainCard.length ? '<div class="seg">Main card</div><ul class="bouts dbouts">' + mainCard.map(function (b) { return dbout(b, b.matchNumber === 1); }).join('') + '</ul>' : '') +
      (prelims.length ? '<div class="seg">Prelims</div><ul class="bouts dbouts">' + prelims.map(function (b) { return dbout(b, false); }).join('') + '</ul>' : '') +
      '</article>';
  }

  // ---------- fighter types ----------
  function typeRowHTML(name) {
    var f = fighterFor(name);
    var div = f ? f.division : '';
    var rec = f ? esc(recordText(f)) : '';
    return '<div class="trow"><div class="mface">' + faceBlock(name, 'm') + '</div>' +
      '<div class="tinfo"><div class="tname">' + nameBtn(name) + '</div>' +
      '<div class="tmeta">' + (div ? '<span class="div-badge">' + esc(div) + '</span>' : '') + '<span class="trec">' + rec + '</span></div></div></div>';
  }
  function renderTypes() {
    var html = '';
    D.types.types.forEach(function (t, i) {
      var members = Object.keys(D.types.assignments).filter(function (n) { return D.types.assignments[n] === t.key; });
      members.sort(function (a, b) {
        var fa = fighterFor(a), fb = fighterFor(b);
        var da = (fa && fa.lastFight && fa.lastFight.date) || '', db = (fb && fb.lastFight && fb.lastFight.date) || '';
        if (da !== db) return db < da ? -1 : 1;
        return a < b ? -1 : 1;
      });
      var top = members.slice(0, 10), rest = members.slice(10);
      var open = i === 0;
      html += '<div class="acc">' +
        '<button class="acc-btn" type="button" aria-expanded="' + open + '">' + esc(t.name) + '<span class="acc-count">' + t.count + ' active</span></button>' +
        '<div class="acc-panel"' + (open ? '' : ' hidden') + '>' +
        '<p class="rule-line">' + esc(t.rule) + '</p>' +
        '<div class="type-grid">' + top.map(typeRowHTML).join('') + '</div>' +
        (rest.length ?
          '<div class="type-more" hidden><div class="type-grid">' + rest.map(typeRowHTML).join('') + '</div></div>' +
          '<p class="type-note" data-short="Showing 10 of ' + t.count + ' on the active roster — newest first, by last fight date." data-full="Showing all ' + t.count + ' on the active roster — newest first, by last fight date.">Showing 10 of ' + t.count + ' on the active roster — newest first, by last fight date.</p>' +
          '<button class="showall-btn" type="button" aria-expanded="false" data-show="Show all ' + t.count + '">Show all ' + t.count + '</button>'
          : '') +
        '</div></div>';
    });
    $('typesBody').innerHTML = html;
  }

  // ---------- stats leaders ----------
  var BOARD_RULES = {
    'ko-wins': 'UFC KO/TKO wins among fighters active since Jan 1, 2024, recomputed from every fight on file back to 2010. Ties break on total wins.',
    'sub-wins': 'UFC submission wins among fighters active since Jan 1, 2024, recomputed from every fight on file back to 2010. Ties break on total wins.',
    'win-streaks': 'Current win streaks entering each fighter\u2019s next bout — a loss or a draw ends the run.',
    'fastest-finishes': 'Quickest KO/TKO and submission finishes in the results file, 2010–2026, by total fight time. All ten ended in the first round; faces shown where the face file has one.'
  };
  function leaderRowHTML(row, rank, boardKey) {
    var f = fighterFor(row.name);
    var div = row.division || (f && f.division) || '';
    var rec = '';
    if (row.wins != null && row.losses != null) rec = row.wins + '–' + row.losses;
    else if (f) rec = recordText(f);
    var tmeta;
    if (boardKey === 'fastest-finishes') {
      var tsub = 'def. ' + row.opponent + ' · ' + methodShort(row.method) + (row.finishDetails ? ' — ' + row.finishDetails : '') + ' · ' + fmtMonDay(row.date);
      tmeta = '<span class="tsub">' + esc(tsub) + '</span>' + (div ? '<span class="div-badge">' + esc(div) + '</span>' : '');
    } else {
      tmeta = (div ? '<span class="div-badge">' + esc(div) + '</span>' : '') + '<span class="trec">' + esc(rec) + '</span>';
    }
    var v, k;
    if (boardKey === 'fastest-finishes') { v = fmtClock(row.timeSecs); k = 'Round ' + (row.round || 1); }
    else if (boardKey === 'win-streaks') { v = row.value; k = 'Win streak'; }
    else if (boardKey === 'sub-wins') { v = row.value; k = 'Sub wins'; }
    else { v = row.value; k = 'KO wins'; }
    return '<div class="lrow"><span class="lrank">' + rank + '</span><div class="mface">' + faceBlock(row.name, 'm') + '</div>' +
      '<div class="tinfo"><div class="tname">' + nameBtn(row.name) + '</div><div class="tmeta">' + tmeta + '</div></div>' +
      '<div class="lstat"><div class="v">' + esc(v) + '</div><div class="k">' + esc(k) + '</div></div></div>';
  }
  function renderLeaders() {
    var html = '';
    D.leaders.boards.forEach(function (board, i) {
      var open = i === 0;
      var countLabel = board.key === 'win-streaks' ? 'Top ' + board.rows.length + ' · active roster' : 'Top ' + board.rows.length + ' · ' + (board.scope || 'active roster');
      html += '<div class="acc">' +
        '<button class="acc-btn" type="button" aria-expanded="' + open + '">' + esc(board.title) + '<span class="acc-count">' + esc(countLabel) + '</span></button>' +
        '<div class="acc-panel"' + (open ? '' : ' hidden') + '>' +
        '<p class="rule-line">' + esc(board.rule || BOARD_RULES[board.key] || board.scope || '') + '</p>' +
        '<div class="lead-list">' + board.rows.map(function (r, idx) { return leaderRowHTML(r, idx + 1, board.key); }).join('') + '</div>' +
        '</div></div>';
    });
    $('leadersBody').innerHTML = html;
  }

  // ---------- results ----------
  function eventMainBout(ev) {
    var m = ev.event.match(/:\s*(.+?)\s+vs\.?\s+(.+)$/i);
    if (m) {
      var a = normName(lastName(m[1])), b = normName(lastName(m[2]));
      var found = ev.bouts.filter(function (x) {
        return (normName(lastName(x.red)) === a && normName(lastName(x.blue)) === b) ||
               (normName(lastName(x.red)) === b && normName(lastName(x.blue)) === a);
      });
      if (found.length) return found[0];
    }
    var five = ev.bouts.filter(function (x) { return x.rounds === 5 || x.titleBout; });
    if (five.length) return five[0];
    return ev.bouts[0];
  }
  function resultLine(b, withMiss) {
    var miss = '';
    if (withMiss) {
      [ ['red', b.red, b.redWeighIn], ['blue', b.blue, b.blueWeighIn] ].forEach(function (s) {
        if (s[2] && s[2].miss) miss += '<span class="miss-badge">Missed weight · ' + esc(s[1]) + ' ' + Number(s[2].lbs).toFixed(1) + ' lb</span>';
      });
    }
    var loser = b.winner === b.red ? b.blue : b.red;
    return '<div class="r"><span class="pair">' + nameBtn(b.red) + ' <span class="vs">vs</span> ' + nameBtn(b.blue) + '</span>' +
      '<div class="meta"><span class="m-chip ' + (methodShort(b.method) === 'KO/TKO' ? 'ko' : methodShort(b.method) === 'SUB' ? 'sub' : 'dec') + '">' + esc(methodShort(b.method)) + ' · R' + b.round + '</span>' +
      '<span class="result-txt"><strong>' + esc(b.winner) + '</strong> def. ' + esc(loser) + '</span>' + miss +
      '<span class="wc">' + esc(b.weightClass) + '</span></div></div>';
  }
  function renderResults() {
    var sorted = D.results.events.slice().sort(function (a, b) { return b.date < a.date ? -1 : 1; });
    var latest = sorted[0];
    var main = eventMainBout(latest);
    var loser = main.winner === main.red ? main.blue : main.red;
    var wl = lastName(main.winner), ll = lastName(loser);
    $('resultsSub').textContent = 'The last card, finished first — plus the three before it.';
    $('resultHero').innerHTML =
      '<div class="rh-date">' + esc(fmtShort(latest.date)) + '</div>' +
      '<div class="rh-fight">' + esc(main.winner) + ' ' + methodVerb(main.method) + ' ' + esc(ll) + '</div>' +
      '<div class="rh-how">' + esc(main.weightClass) + ' · ' + esc(wl) + ' def. ' + esc(ll) + ' — ' + esc(methodShort(main.method)) + ', R' + main.round + '.</div>' +
      '<div class="rh-chip-row"><span class="m-chip ' + (methodShort(main.method) === 'KO/TKO' ? 'ko' : methodShort(main.method) === 'SUB' ? 'sub' : 'dec') + '">' + esc(methodShort(main.method)) + ' · R' + main.round + '</span><span class="rh-event">' + esc(latest.event) + '</span></div>';
    $('resultsList').innerHTML = latest.bouts.filter(function (b) { return b !== main; }).map(function (b) { return resultLine(b, true); }).join('');
    var minis = sorted.slice(1).map(function (ev) {
      var m = eventMainBout(ev);
      var l = m.winner === m.red ? m.blue : m.red;
      var line = '<strong>' + esc(m.winner) + '</strong> def. ' + esc(l) + ' — ' + esc(methodShort(m.method)) + ', R' + m.round + '.';
      var otherTitle = ev.bouts.filter(function (x) { return x !== m && x.titleBout; })[0];
      if (otherTitle) {
        var ol = otherTitle.winner === otherTitle.red ? otherTitle.blue : otherTitle.red;
        line += ' ' + esc(otherTitle.winner) + ' ' + methodVerbPast(otherTitle.method) + ' ' + esc(ol) + ' in R' + otherTitle.round + '.';
      }
      return '<div class="mini"><div class="mini-date">' + esc(fmtShort(ev.date)) + '</div>' +
        '<div class="mini-event">' + esc(ev.event) + '</div><div class="r">' + line + '</div></div>';
    }).join('');
    $('miniCards').innerHTML = minis;
  }

  // ---------- fighter card overlay ----------
  var overlayOpen = false;
  function tapeRows(d) {
    var rows = [];
    if (d.heightCm) rows.push({ k: 'Height', v: cmToFtIn(d.heightCm) + ' <small>' + Math.round(d.heightCm) + ' cm</small>' });
    if (d.reachCm) rows.push({ k: 'Reach', v: Math.round(d.reachCm / 2.54) + '″ <small>' + Math.round(d.reachCm) + ' cm</small>' });
    if (d.stance) rows.push({ k: 'Stance', v: esc(d.stance) });
    if (d.age) rows.push({ k: 'Age', v: d.age + ' <small>at last fight</small>' });
    if (d.totalUfcFights) rows.push({ k: 'UFC fights', v: d.totalUfcFights });
    if (d.totalTitleBouts) rows.push({ k: 'Title bouts', v: d.totalTitleBouts });
    return rows;
  }
  function fcAcc(title, inner, open) {
    return '<div class="acc"><button class="acc-btn" type="button" aria-expanded="' + (open ? 'true' : 'false') + '">' + title + '</button>' +
      '<div class="acc-panel"' + (open ? '' : ' hidden') + '>' + inner + '</div></div>';
  }
  function openFighterCard(name) {
    var f = fighterFor(name);
    var d = detailFor(name);
    var body = $('fcBody');
    if (!f && !d) {
      body.innerHTML = '<p style="padding:28px 20px;text-align:center">No record on file for ' + esc(name) + '.</p>';
    } else {
      var wins = f ? f.wins : 0, losses = f ? f.losses : 0;
      var last = d && d.history && d.history[0];
      var lastHow = '';
      if (last) {
        var lastParts = [];
        if (last.finish || last.method) lastParts.push(methodShort(last.finish || last.method));
        if (last.round != null) lastParts.push('R' + last.round);
        lastHow = lastParts.length ? ' — ' + lastParts.join(', ') : '';
      }
      var lastLine = last
        ? 'Last fight: ' + (last.result === 'W' ? 'beat' : 'lost to') + ' <strong>' + esc(last.opponent) + '</strong>' + esc(lastHow) + ' · ' + fmtMonDay(last.date)
        : 'No UFC fights on file';
      var sections = '';
      // Tale of the tape
      var tape = d ? tapeRows(d) : [];
      sections += fcAcc('Tale of the tape',
        tape.length ? '<div class="kv">' + tape.map(function (r) { return '<div class="row"><span class="k">' + r.k + '</span><span class="v">' + r.v + '</span></div>'; }).join('') + '</div>'
          : '<p class="rule-line">No tape on file.</p>', true);
      // Finish profile
      if (f) {
        var total = wins + losses, decSplit = d && d.decSplit;
        var pct = function (n) { return wins ? Math.round(n / wins * 100) + '%' : '0%'; };
        var fin = '<div class="cap-line">' + wins + ' wins: ' + splitCap(f) + '</div><div class="kv">' +
          '<div class="row"><span class="k">KO/TKO wins</span><span class="v">' + (f.koWins || 0) + ' <small>' + pct(f.koWins || 0) + '</small></span></div>' +
          '<div class="row"><span class="k">Submission wins</span><span class="v">' + (f.subWins || 0) + ' <small>' + pct(f.subWins || 0) + '</small></span></div>' +
          '<div class="row"><span class="k">Decision wins</span><span class="v">' + (f.decWins || 0) + ' <small>' + pct(f.decWins || 0) + '</small></span></div></div>';
        if (decSplit && (decSplit.unanimous || decSplit.split || decSplit.majority)) {
          fin += '<div class="cap-line" style="margin-top:12px">Decisions by split</div><div class="kv">' +
            '<div class="row"><span class="k">Unanimous</span><span class="v">' + (decSplit.unanimous || 0) + '</span></div>' +
            '<div class="row"><span class="k">Split</span><span class="v">' + (decSplit.split || 0) + '</span></div>' +
            '<div class="row"><span class="k">Majority</span><span class="v">' + (decSplit.majority || 0) + '</span></div></div>';
        }
        var lbm = d && d.lossesByMethod;
        if (lbm && losses) {
          fin += '<div class="cap-line" style="margin-top:12px">' + losses + ' losses by method</div><div class="kv">' +
            '<div class="row"><span class="k">Knocked out</span><span class="v">' + (lbm.ko || 0) + '</span></div>' +
            '<div class="row"><span class="k">Submitted</span><span class="v">' + (lbm.sub || 0) + '</span></div>' +
            '<div class="row"><span class="k">Outpointed</span><span class="v">' + (lbm.dec || 0) + '</span></div></div>';
        }
        sections += fcAcc('Finish profile', fin, false);
      }
      // Striking & grappling
      if (d && d.averages) {
        var a = d.averages, av = [];
        if (a.sigStrPerMin != null) av.push({ k: 'Sig. strikes landed', v: a.sigStrPerMin.toFixed(2) + ' <small>per min</small>' });
        if (a.sigStrAcc != null) av.push({ k: 'Sig. strike accuracy', v: Math.round(a.sigStrAcc * 100) + '%' });
        if (a.tdPer15 != null) av.push({ k: 'Takedowns', v: a.tdPer15.toFixed(2) + ' <small>per 15 min</small>' });
        if (a.tdAcc != null) av.push({ k: 'Takedown accuracy', v: Math.round(a.tdAcc * 100) + '%' });
        if (a.subAttPer15 != null) av.push({ k: 'Sub attempts', v: a.subAttPer15.toFixed(2) + ' <small>per 15 min</small>' });
        if (av.length) {
          sections += fcAcc('Striking &amp; grappling',
            '<div class="kv">' + av.map(function (r) { return '<div class="row"><span class="k">' + r.k + '</span><span class="v">' + r.v + '</span></div>'; }).join('') + '</div>' +
            (last ? '<p class="fc-note">Career averages on file, entering the last bout on ' + fmtMonDay(last.date) + '.</p>' : ''), false);
        }
      }
      // Fight history
      if (d && d.history && d.history.length) {
        var hist = d.history.slice(0, 6).map(function (h) {
          var when = fmtMonDay(h.date) + ' · ' + (h.finishDetails || (f && f.division) || '');
          var howParts = [];
          if (h.finish || h.method) howParts.push(methodShort(h.finish || h.method));
          if (h.round != null) howParts.push('R' + h.round);
          return '<div class="fh-row"><span class="fdot ' + (h.result === 'W' ? 'w' : 'l') + '" aria-hidden="true">' + (h.result === 'W' ? 'W' : 'L') + '</span>' +
            '<div class="fh-info"><div class="fh-opp">' + (h.result === 'W' ? 'beat' : 'lost to') + ' <strong>' + esc(h.opponent) + '</strong>' + (h.titleBout ? ' <span class="db-main-tag">Title</span>' : '') + '</div>' +
            '<div class="fh-how">' + esc(howParts.join(' · ') || 'Result on file') + '</div></div>' +
            '<span class="fh-when">' + esc(when) + '</span></div>';
        }).join('');
        sections += fcAcc('Fight history',
          '<div class="fh-list">' + hist + '</div>' +
          '<p class="fc-note">Last six of ' + (d.totalUfcFights || d.history.length) + ' UFC bouts on file, newest first.</p>', false);
      }
      // Rankings (frozen snapshots, labeled not-live)
      if (d && d.rankings) {
        var r = d.rankings, rk = [];
        if (r.division) rk.push({ k: 'Division rank', v: esc(r.division) });
        if (r.p4p) rk.push({ k: 'Pound-for-pound', v: '#' + String(r.p4p).replace(/^#/, '') });
        if (r.peakP4p) rk.push({ k: 'Peak P4P', v: '#' + String(r.peakP4p).replace(/^#/, '') });
        if (r.wasChampion) rk.push({ k: 'Former champion', v: 'Yes' });
        var note = 'Frozen snapshots recorded at fight time in the fight file' +
          (r.divisionDate ? ' — ' + esc(r.division) + ' on ' + fmtMonDay(r.divisionDate) : '') +
          (r.p4pDate ? ', pound-for-pound ' + (r.p4p ? '#' + String(r.p4p).replace(/^#/, '') : '') + ' on ' + fmtMonDay(r.p4pDate) : '') +
          '. Not a live rankings feed.';
        sections += fcAcc('Rankings',
          (rk.length ? '<div class="kv">' + rk.map(function (x) { return '<div class="row"><span class="k">' + x.k + '</span><span class="v">' + x.v + '</span></div>'; }).join('') + '</div>' : '<p class="rule-line">No rankings on file.</p>') +
          '<p class="fc-note">' + note + '</p>', false);
      }
      // Weigh-in record
      if (d && d.weighIns) {
        var w = d.weighIns;
        var wkv = [
          { k: 'UFC weigh-ins', v: w.count },
          { k: 'Misses', v: w.misses },
          { k: 'Lightest', v: w.lightest != null ? Number(w.lightest).toFixed(1) + ' lb' : '—' },
          { k: 'Heaviest', v: w.heaviest != null ? Number(w.heaviest).toFixed(1) + ' lb' : '—' }
        ];
        var wline = w.misses > 0
          ? '<p class="fc-note" style="color:#ff9d9d">' + w.misses + ' missed weigh-in' + (w.misses > 1 ? 's' : '') + ' on file.</p>'
          : '<p class="fc-note" style="color:#8ee6a0">No misses on file — every recorded weigh-in on weight.</p>';
        sections += fcAcc('Weigh-in record',
          wline + '<div class="kv">' + wkv.map(function (x) { return '<div class="row"><span class="k">' + x.k + '</span><span class="v">' + x.v + '</span></div>'; }).join('') + '</div>', false);
      }
      var divBadge = f && f.division ? '<span class="div-badge">' + esc(f.division) + '</span>' : '';
      var recLine = f ? esc(recordText(f)) + ' <small>UFC record</small>' + streakHTML(f) : '';
      body.innerHTML =
        '<div class="fc-head"><div class="fc-facecol">' + faceBlock(name, 'fc') + '</div>' +
        '<div class="fc-id"><span class="fc-tag">Fighter card</span>' +
        '<div class="fc-name">' + esc(name) + '</div>' +
        '<div class="fc-meta">' + divBadge + '<span class="fc-rec">' + recLine + '</span></div>' +
        '<div class="fc-last">' + lastLine + '</div></div>' +
        '<button class="fc-x" type="button" data-close-fighter aria-label="Close fighter card">✕</button></div>' +
        sections;
    }
    $('fcOverlay').hidden = false;
    overlayOpen = true;
    var card = $('fcCard');
    card.scrollTop = 0;
    var x = card.querySelector('.fc-x');
    if (x) x.focus();
  }
  function closeFighterCard() {
    $('fcOverlay').hidden = true;
    overlayOpen = false;
  }

  // ---------- wiring ----------
  function bind() {
    // Tabs (event tabs + fighter-file tabs), scoped per tablist.
    document.querySelectorAll('.tabs').forEach(function (list) {
      list.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-panel]');
        if (!btn) return;
        list.querySelectorAll('[role="tab"]').forEach(function (t) { t.setAttribute('aria-selected', t === btn ? 'true' : 'false'); });
        // Hide only the panels owned by this tablist; leave other lists alone.
        document.querySelectorAll('[role="tabpanel"]').forEach(function (p) {
          var owner = document.getElementById(p.getAttribute('aria-labelledby') || '');
          if (owner && list.contains(owner)) p.hidden = (p.id !== btn.getAttribute('data-panel'));
        });
      });
    });
    // Accordions: tap the whole header, no arrows.
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.acc-btn');
      if (btn) {
        var panel = btn.parentElement.querySelector('.acc-panel');
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        if (panel) panel.hidden = open;
        return;
      }
      var showAll = e.target.closest('.showall-btn');
      if (showAll) {
        var acc = showAll.closest('.acc');
        var more = acc.querySelector('.type-more');
        var note = acc.querySelector('.type-note');
        var expanded = showAll.getAttribute('aria-expanded') === 'true';
        showAll.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        if (more) more.hidden = expanded;
        if (note) note.textContent = expanded ? note.getAttribute('data-short') : note.getAttribute('data-full');
        showAll.textContent = expanded ? showAll.getAttribute('data-show') : 'Show less';
        return;
      }
      var opener = e.target.closest('[data-open-fighter]');
      if (opener) { openFighterCard(opener.getAttribute('data-open-fighter')); return; }
      var closer = e.target.closest('[data-close-fighter]');
      if (closer) { closeFighterCard(); return; }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlayOpen) closeFighterCard();
    });
    $('fcOverlay').addEventListener('click', function (e) {
      if (e.target === $('fcOverlay')) closeFighterCard();
    });
    // Bottom nav scrolls to sections.
    document.querySelectorAll('[data-goto]').forEach(function (b) {
      b.addEventListener('click', function () {
        var target = $(b.getAttribute('data-goto').replace(/^#/, ''));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // ---------- init ----------
  var booted = false;
  function init() {
    // DOMContentLoaded can fire twice in some harnesses; boot once.
    if (booted) return;
    booted = true;
    // Octagon backdrop: encoded asset (push path is text-only). The inline
    // scripts in ufc.html wire it during parse; this is the fallback for
    // any path where they did not run (e.g. a test harness).
    if (window.UFC_OCTAGON_URI) {
      document.documentElement.style.setProperty('--ufc-octagon', 'url("' + window.UFC_OCTAGON_URI + '")');
      var heroImg = $('heroOctagon');
      if (heroImg && !heroImg.getAttribute('src')) heroImg.src = window.UFC_OCTAGON_URI;
    }
    var loading = $('loadingBar');
    if (loading) loading.style.display = 'block';
    var files = {};
    var chain = Promise.resolve();
    FILES.forEach(function (path) {
      chain = chain.then(function () {
        // dataFetch resolves to a Response, like fetch (see data-cdn.js).
        return dataFetch(path).then(function (r) { return r.json(); }).then(function (j) { files[path] = j; });
      });
    });
    chain.then(function () {
      D.schedule = files['data/ufc-schedule.json'];
      D.fighters = files['data/ufc-fighters.json'];
      D.results = files['data/ufc-results.json'];
      D.faces = files['data/ufc-faces.json'];
      D.types = files['data/ufc-types.json'];
      D.leaders = files['data/ufc-leaders.json'];
      D.detail = files['data/ufc-fighter-detail.json'];
      D.fighters.fighters.forEach(function (f) { fightersByNorm[normName(f.name)] = f; });
      Object.keys(D.faces).forEach(function (n) { facesByNorm[normName(n)] = D.faces[n]; });
      var detailObj = (D.detail && D.detail.fighters) || D.detail;
      Object.keys(detailObj).forEach(function (n) { detailByNorm[normName(n)] = detailObj[n]; });
      D.schedule.events.forEach(function (ev) {
        ev.bouts.forEach(function (b) {
          [b.red, b.blue].forEach(function (p) { if (p.fighterId) scheduleFaceByNorm[normName(p.name)] = p.fighterId; });
        });
      });
      renderHero();
      renderEvents();
      renderDetail();
      renderTypes();
      renderLeaders();
      renderResults();
      bind();
      var snap = $('dataSnapshot');
      if (snap) snap.textContent = 'Data snapshot: ' + D.fighters.activeCount + ' active fighters, ' +
        D.schedule.events.reduce(function (n, e) { return n + e.bouts.length; }, 0) + ' bouts booked, ' +
        D.results.events.reduce(function (n, e) { return n + e.bouts.length; }, 0) + ' results on file. Faces via ESPN; records and types from the UFC fight file, 2010–2026. Model prices stay parked — this page is data only.';
      if (loading) loading.style.display = 'none';
    }).catch(function (err) {
      if (loading) loading.style.display = 'none';
      var banner = $('errorBanner');
      if (banner) {
        banner.hidden = false;
        banner.textContent = 'UFC data did not load — check your connection and refresh. (' + (err && err.message ? err.message : 'fetch failed') + ')';
      }
    });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
