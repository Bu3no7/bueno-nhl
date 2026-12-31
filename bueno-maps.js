/* Bueno Maps 1:1 — approved mock maps-frost-satellite-merged-v4.html.
   Every live map is rebuilt into the mock component: white frosted card,
   header row, tilted white-framed map, floating Heat/Shots + zoom pills,
   pin + zone label, bottom-right callout, legend, sheet rows.
   Pin/callout/sheet are computed from the map's own plotted data. */
(function () {
  'use strict';
  if (window.__buenoMaps) return; window.__buenoMaps = true;
  var SEL = [
    ['.rink-svg', 'nhl'], ['.grink-bubble', 'nhl'], ['svg.eg-rink', 'nhl'],
    ['.l10-block > svg', 'nhl'], ['.gf-court', 'nba'], ['.zn-court', 'nba'],
    ['.shotmap', 'soccer'], ['.field', 'nfl'], ['.min-map', 'minutes'],
    ['.mn-map', 'minutes']
  ];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function svgOf(el) { return el.tagName === 'svg' ? el : el.querySelector('svg'); }
  function dotsOf(svg) {
    if (!svg || !svg.viewBox || !svg.viewBox.baseVal) return null;
    var vb = svg.viewBox.baseVal, maxR = Math.max(vb.width, vb.height) * 0.035, pts = [];
    svg.querySelectorAll('circle').forEach(function (c) {
      var r = parseFloat(c.getAttribute('r') || '0'), cx = parseFloat(c.getAttribute('cx')), cy = parseFloat(c.getAttribute('cy'));
      if (!isFinite(cx) || !isFinite(cy) || r <= 0 || r > maxR) return;
      var fill = (c.getAttribute('fill') || '').toLowerCase();
      if (fill === 'none' && !c.getAttribute('stroke')) return;
      pts.push({ x: cx, y: cy, el: c });
    });
    // drop rink faceoff dots: tiny red dots in symmetric pairs are markings,
    // but only when real attempt dots also exist
    if (pts.length > 4) {
      var big = pts.filter(function (p) { return parseFloat(p.el.getAttribute('r')) > maxR * 0.45; });
      if (big.length >= 3) pts = big;
    }
    return { vb: vb, pts: pts };
  }
  function zoneLabel(kind, fx, fy, vertical) {
    if (kind === 'nba') {
      if (fy > 0.72) return fx < 0.3 || fx > 0.7 ? 'Corner 3' : 'Rim';
      if (fy > 0.45) return fx < 0.3 ? 'Left wing' : fx > 0.7 ? 'Right wing' : 'Paint';
      return 'Top of the arc';
    }
    if (kind === 'soccer') {
      if (fy < 0.3) return fx > 0.35 && fx < 0.65 ? 'Box centre' : 'Inside the box';
      if (fy < 0.6) return 'Edge of the box';
      return 'Outside the box';
    }
    if (vertical) { // NHL attacking up
      if (fy < 0.28) return fx > 0.35 && fx < 0.65 ? 'Low slot' : 'Net front';
      if (fy < 0.55) return fx > 0.32 && fx < 0.68 ? 'Slot' : (fx < 0.5 ? 'Left side' : 'Right side');
      return 'Point';
    }
    if (fx > 0.68) return fy > 0.35 && fy < 0.65 ? 'Slot' : 'Net front';
    if (fx > 0.4) return 'Slot';
    return 'Outside';
  }
  function analyse(el, kind) {
    var svg = svgOf(el);
    if (kind === 'minutes') {
      var chips = [].slice.call(el.querySelectorAll('.min-chip'));
      var best = null;
      chips.forEach(function (ch) {
        var m = /^(P[123]|OT)\s+(\d+):(\d+)/.exec(ch.textContent.trim());
        if (m) { var s = (+m[2]) * 60 + (+m[3]); if (!best || s > best.s) best = { label: m[1], s: s }; }
      });
      var title = (el.querySelector('.min-map-t,.mn-map-t') || {}).textContent || 'Minutes';
      return { kicker: 'MINUTES MAP', title: title.trim(), big: best ? Math.floor(best.s / 60) + ':' + ('0' + (best.s % 60)).slice(-2) : '',
        zone: best ? best.label : '—', share: null, read: best ? 'Most ice in ' + best.label : 'Shift map',
        legend: 'Ice time', fx: best ? ({ P1: .17, P2: .5, P3: .83, OT: .95 })[best.label] : .5, fy: .4,
        modes: ['Shifts', 'Periods'] };
    }
    if (kind === 'nfl') {
      var med = (el.querySelector('#pMedText') || {}).textContent || '';
      var note = (el.querySelector('#pDistNote') || {}).textContent || '';
      var title2 = (el.querySelector('#pDistTitle') || {}).textContent || 'Distribution';
      var line = el.querySelector('#pMedLine'), fx2 = .5;
      if (line && svg && svg.viewBox.baseVal.width) fx2 = parseFloat(line.getAttribute('x1')) / svg.viewBox.baseVal.width;
      return { kicker: 'NFL · FIELD VIEW', title: title2.trim(), big: med.replace(/MEDIAN\s*/i, '').trim(),
        zone: 'Median', share: null, read: note.trim(), legend: 'Distribution',
        fx: isFinite(fx2) ? fx2 : .5, fy: .35, modes: ['Curve', 'Median'] };
    }
    var d = dotsOf(svg);
    if (!d || !d.pts.length) {
      // momentum bars / empty maps: hottest bar if present
      var bars = svg ? [].slice.call(svg.querySelectorAll('rect[fill]')).filter(function (r) {
        return parseFloat(r.getAttribute('height')) > 0 && parseFloat(r.getAttribute('width')) < (d ? d.vb.width : 340) * 0.2;
      }) : [];
      if (bars.length > 3 && d) {
        var bb = bars.reduce(function (a, b) { return parseFloat(b.getAttribute('height')) > parseFloat(a.getAttribute('height')) ? b : a; });
        var fx3 = (parseFloat(bb.getAttribute('x')) + parseFloat(bb.getAttribute('width')) / 2) / d.vb.width;
        return { kicker: 'MOMENTUM', title: 'Pressure map', big: Math.round(fx3 * 90) + "'",
          zone: 'Peak pressure', share: null, read: 'Strongest spell around minute ' + Math.round(fx3 * 90),
          legend: 'Pressure', fx: fx3, fy: .3, modes: ['Heat', 'Bars'], bars: true };
      }
      return null;
    }
    var vb = d.vb, cells = {};
    d.pts.forEach(function (p) {
      var cx = Math.min(2, Math.max(0, Math.floor(((p.x - vb.x) / vb.width) * 3)));
      var cy = Math.min(2, Math.max(0, Math.floor(((p.y - vb.y) / vb.height) * 3)));
      var k = cx + ',' + cy; (cells[k] = cells[k] || []).push(p);
    });
    var hot = Object.keys(cells).reduce(function (a, b) { return cells[b].length > cells[a].length ? b : a; });
    var hp = cells[hot];
    var mx = hp.reduce(function (a, p) { return a + p.x; }, 0) / hp.length;
    var my = hp.reduce(function (a, p) { return a + p.y; }, 0) / hp.length;
    var fx = (mx - vb.x) / vb.width, fy = (my - vb.y) / vb.height;
    var share = Math.round((hp.length / d.pts.length) * 100);
    var zone = zoneLabel(kind, fx, fy, vb.height > vb.width);
    var names = { nhl: 'NHL · SHOT MAP', nba: 'NBA · SHOT CHART', soccer: 'SOCCER · SHOT MAP' };
    var titles = { nhl: 'Shot map', nba: 'Shot chart', soccer: 'Shot map' };
    var aria = svg.getAttribute('aria-label');
    return { kicker: names[kind] || 'MAP', title: aria || titles[kind] || 'Map', big: share + '%',
      zone: zone, share: share, read: hp.length + ' of ' + d.pts.length + ' plotted here',
      legend: kind === 'nba' ? 'Shot value' : kind === 'soccer' ? 'Shot quality' : 'Shot danger',
      fx: fx, fy: fy, modes: ['Heat', 'Shots'], pts: d.pts, vb: vb };
  }
  function wrap(el, kind) {
    if (el.closest('.bmap-card') || el.dataset.bmap) return;
    var info = analyse(el, kind);
    if (!info) return;
    el.dataset.bmap = '1';
    var card = document.createElement('div'); card.className = 'bmap-card';
    el.parentNode.insertBefore(card, el);
    var head = document.createElement('div'); head.className = 'bmap-head';
    head.innerHTML = '<div><div class="bmap-kicker">' + esc(info.kicker) + '</div>' +
      '<div class="bmap-title">' + esc(info.title) + '</div></div>' +
      '<div class="bmap-big">' + esc(info.big) + '</div>';
    var map = document.createElement('div'); map.className = 'bmap-map';
    card.appendChild(head); card.appendChild(map); map.appendChild(el);
    var heat = document.createElement('div'); heat.className = 'bmap-heat';
    heat.style.left = (info.fx * 100) + '%'; heat.style.top = (info.fy * 100) + '%';
    map.appendChild(heat);
    var controls = document.createElement('div'); controls.className = 'bmap-controls';
    controls.innerHTML = '<div class="bmap-seg" role="tablist">' +
      info.modes.map(function (m, i) { return '<button type="button" data-bmap-mode="' + i + '" class="' + (i === 0 ? 'on' : '') + '">' + esc(m) + '</button>'; }).join('') +
      '</div><div class="bmap-zoom"><button type="button" data-bmap-zoom="1" aria-label="Zoom in">+</button>' +
      '<button type="button" data-bmap-zoom="-1" aria-label="Zoom out">−</button></div>';
    map.appendChild(controls);
    var pin = document.createElement('div'); pin.className = 'bmap-pin';
    pin.style.left = (info.fx * 100) + '%'; pin.style.top = Math.max(14, Math.min(92, info.fy * 100)) + '%';
    pin.innerHTML = '<span>' + esc(info.zone) + '</span><i></i>';
    map.appendChild(pin);
    var callout = document.createElement('div'); callout.className = 'bmap-callout';
    callout.textContent = info.zone + ' · hottest';
    map.appendChild(callout);
    var legend = document.createElement('div'); legend.className = 'bmap-legend';
    legend.innerHTML = '<span>Less</span><span>' + esc(info.legend) + '</span><span>More</span>';
    card.appendChild(legend);
    var sheet = document.createElement('div'); sheet.className = 'bmap-sheet';
    sheet.innerHTML =
      '<div class="bmap-row"><span>Hottest zone</span><b>' + esc(info.zone) + '</b></div>' +
      (info.share != null ? '<div class="bmap-row"><span>Share there</span><b>' + info.share + '%</b></div>' : '') +
      '<div class="bmap-row"><span>Read</span><b>' + esc(info.read) + '</b></div>';
    card.appendChild(sheet);
    // controls actually work
    var zoom = 1;
    controls.addEventListener('click', function (ev) {
      var mb = ev.target.closest('[data-bmap-mode]'), zb = ev.target.closest('[data-bmap-zoom]');
      if (mb) {
        controls.querySelectorAll('[data-bmap-mode]').forEach(function (b) { b.classList.toggle('on', b === mb); });
        var second = mb.dataset.bmapMode === '1';
        map.classList.toggle('bmap-shots', second);
        heat.style.display = second ? 'none' : '';
        if (kind === 'minutes') {
          el.querySelectorAll('.min-chips,.min-legend').forEach(function (n) { n.style.display = second ? '' : 'none'; });
          el.querySelectorAll('.min-plabels').forEach(function (n) { n.style.opacity = second ? '1' : '.45'; });
        }
        if (kind === 'nfl') {
          var curve = el.querySelector('#pCurve,#pCurveLine'), med = el.querySelector('#pMedLine,#pMedText');
          el.querySelectorAll('#pCurve,#pCurveLine').forEach(function (n) { n.style.opacity = second ? '.25' : '1'; });
          el.querySelectorAll('#pMedLine,#pMedText').forEach(function (n) { n.style.opacity = second ? '1' : '.55'; });
        }
      }
      if (zb) {
        zoom = Math.min(1.6, Math.max(1, zoom + 0.2 * (+zb.dataset.bmapZoom)));
        el.style.transform = 'scale(' + zoom.toFixed(2) + ')';
        el.style.transformOrigin = (info.fx * 100) + '% ' + (info.fy * 100) + '%';
      }
      ev.stopPropagation();
    });
  }
  function scan(root) {
    SEL.forEach(function (pair) {
      (root || document).querySelectorAll(pair[0]).forEach(function (el) {
        if (el.closest('.l10-card')) return; // mini button cards: panel only, tap opens card
        try { wrap(el, pair[1]); } catch (e) { /* never break the page for a map */ }
      });
    });
  }
  var queued = false;
  function queue() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; scan(document); }); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', queue); else queue();
  new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
})();
