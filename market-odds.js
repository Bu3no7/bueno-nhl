/* Market Odds board — loads data/market-odds.json (built daily by
   ~/workspace/market-odds-build-prod.py) and renders the per-book grid.
   Adapted from the approved mock's script; the only differences are the
   data source (sidecar file, not embedded) and the ?sport= preselect
   the sport menus link to. Highlight rule: a book's odds light up gold
   when they beat the model fair price (book implies a lower probability
   than the model). Markets with no model price render blank Model/Fair
   cells and no highlights — never a computed price. */
(function () {
  var DATA = null;
  var BOOKS = [];
  var BOOK_BY_NAME = {};
  var SPORT_LABELS = { nhl: 'NHL', nba: 'NBA', nfl: 'NFL' };
  var state = { sport: 'nhl', market: null, game: 'all' };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function implied(am) {
    var a = parseInt(am, 10);
    return a > 0 ? 100 / (a + 100) : (-a) / ((-a) + 100);
  }
  function beatsFair(odds, p) {
    return p !== null && p !== undefined && implied(odds) < p;
  }
  function pct(p) {
    return p === null || p === undefined ? '' : (p * 100).toFixed(1) + '%';
  }
  function fairFromP(p) {
    if (p === null || p === undefined) return '';
    if (!(p > 0.0005) || !(p < 0.9995)) return '';
    if (p < 0.5) return '+' + Math.round(100 * (1 - p) / p);
    return '-' + Math.round(100 * p / (1 - p));
  }

  function marketList(sport) {
    var m = DATA.sports[sport].markets;
    // hidden markets (e.g. NHL 2+ goals) feed the player-card
    // Milestones fold only — never a board tab.
    var list = Object.keys(m).filter(function (k) { return !m[k].hidden; })
      .map(function (k) { return { key: k, label: m[k].label }; });
    list.push({ key: '__moneyline__', label: DATA.sports[sport].moneyline.label });
    return list;
  }

  function renderMarkets() {
    var row = $('mktRow');
    row.innerHTML = '';
    marketList(state.sport).forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mo-mkt-btn' + (m.key === state.market ? ' on' : '');
      b.textContent = m.label;
      b.setAttribute('data-market', m.key);
      b.addEventListener('click', function () { state.market = m.key; renderAll(); });
      row.appendChild(b);
    });
  }

  function renderGames() {
    var sel = $('gameFilter');
    sel.innerHTML = '';
    var all = document.createElement('option');
    all.value = 'all'; all.textContent = 'All games';
    sel.appendChild(all);
    DATA.sports[state.sport].games.forEach(function (g) {
      var o = document.createElement('option');
      o.value = String(g.gameId);
      o.textContent = g.label + ' \u00b7 ' + g.time;
      sel.appendChild(o);
    });
    sel.value = state.game;
  }

  function currentRows() {
    var sp = DATA.sports[state.sport];
    var rows, isML = false, modelKey = 'modelP';
    if (state.market === '__moneyline__') {
      rows = sp.moneyline.rows; isML = true; modelKey = 'modelWinPct';
    } else {
      // alt-line rows feed Milestones only; board shows main lines.
      rows = sp.markets[state.market].rows.filter(function (r) { return !r.alt; });
    }
    if (state.game !== 'all') rows = rows.filter(function (r) { return String(r.gameId) === state.game; });
    return { rows: rows, isML: isML, modelKey: modelKey };
  }

  function renderTable() {
    var cur = currentRows();
    var rows = cur.rows, isML = cur.isML, modelKey = cur.modelKey;
    var thead = $('thead');
    var tbody = $('tbody');
    var firstCol = isML ? 'Team' : 'Player';
    var h = '<tr><th class="sticky">' + firstCol + '</th><th class="num">Model %</th><th class="num">Fair</th><th>Best Book</th>';
    BOOKS.forEach(function (b) {
      h += '<th class="book num" title="' + esc(b.name) + '">' + esc(b.name) + '</th>';
    });
    h += '</tr>';
    thead.innerHTML = h;

    var gameLabel = {};
    DATA.sports[state.sport].games.forEach(function (g) {
      gameLabel[String(g.gameId)] = g.label + ' \u00b7 ' + g.time;
    });

    var body = '';
    rows.forEach(function (r) {
      var p = r[modelKey];
      var fair = isML ? fairFromP(p) : r.fair;
      body += '<tr>';
      if (isML) {
        body += '<td class="sticky"><span class="mo-pname">' + esc(r.team) + '</span><br><span class="mo-glabel">' +
          esc(gameLabel[String(r.gameId)] || '') + '</span></td>';
      } else {
        var cell = '<span class="mo-pname">' + esc(r.name) + '</span><span class="mo-pteam">' + esc(r.team) + '</span>';
        if (r.line !== undefined && r.line !== null) cell += '<span class="mo-pline">O' + esc(r.line) + '</span>';
        cell += '<br><span class="mo-glabel">' + esc(gameLabel[String(r.gameId)] || '') + '</span>';
        body += '<td class="sticky">' + cell + '</td>';
      }
      body += '<td class="num">' + pct(p) + '</td>';
      body += '<td class="num">' + (fair ? esc(fair) : '') + '</td>';
      if (r.bestBook && r.bestOdds) {
        var bb = BOOK_BY_NAME[r.bestBook];
        var cls = 'best' + (beatsFair(r.bestOdds, p) ? ' value' : '');
        body += '<td class="' + cls + '"><a class="odds" href="' + esc(bb.url) + '" target="_blank" rel="noopener">' +
          esc(r.bestOdds) + '</a><small>' + esc(r.bestBook) + '</small></td>';
      } else {
        body += '<td class="best"></td>';
      }
      BOOKS.forEach(function (b) {
        var odds = r.prices ? r.prices[b.code] : undefined;
        if (odds === undefined || odds === null) { body += '<td class="num"></td>'; return; }
        var c = 'num' + (beatsFair(odds, p) ? ' value' : '');
        body += '<td class="' + c + '"><a class="odds" href="' + esc(b.url) + '" target="_blank" rel="noopener">' +
          esc(odds) + '</a></td>';
      });
      body += '</tr>';
    });
    tbody.innerHTML = body;

    var total = (state.market === '__moneyline__')
      ? DATA.sports[state.sport].moneyline.rows.length
      : DATA.sports[state.sport].markets[state.market].rows
          .filter(function (r) { return !r.alt; }).length;
    var mLabel = state.market === '__moneyline__'
      ? DATA.sports[state.sport].moneyline.label
      : DATA.sports[state.sport].markets[state.market].label;
    $('metaLine').innerHTML =
      '<b>' + esc(SPORT_LABELS[state.sport]) + ' \u00b7 ' + esc(mLabel) + '</b> \u2014 showing <b>' + rows.length +
      '</b> of ' + total + ' rows' +
      (state.game !== 'all' ? ' \u00b7 game: <b>' + esc(gameLabel[state.game] || state.game) + '</b>' : ' \u00b7 all games') +
      ' \u00b7 ' + BOOKS.length + ' books';
    $('emptyMsg').hidden = rows.length !== 0;
  }

  function renderAll() {
    document.querySelectorAll('.mo-sport-tab').forEach(function (t) {
      t.classList.toggle('on', t.getAttribute('data-sport') === state.sport);
    });
    renderMarkets();
    renderGames();
    renderTable();
  }

  function renderNotes() {
    var ul = $('moNotes');
    ul.innerHTML = '';
    (DATA.notes || []).forEach(function (n) {
      var li = document.createElement('li');
      li.textContent = n;
      ul.appendChild(li);
    });
  }

  function pickSport() {
    var q = new URLSearchParams(location.search).get('sport');
    if (q && DATA.sports[q]) return q;
    return 'nhl';
  }

  function boot(data) {
    DATA = data;
    BOOKS = DATA.books;
    BOOKS.forEach(function (b) { BOOK_BY_NAME[b.name] = b; });
    state.sport = pickSport();
    state.market = Object.keys(DATA.sports[state.sport].markets)[0];
    state.game = 'all';
    var d = new Date((DATA.date || '') + 'T12:00:00');
    var dateStr = isNaN(d) ? DATA.date : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    $('moSub').innerHTML = 'Every book&rsquo;s price, next to the model &mdash; ' + esc(dateStr || '') + ' slate &middot; All odds American &middot; ' +
      'Every price links out to that book&rsquo;s official site.';
    renderNotes();
    document.querySelectorAll('.mo-sport-tab').forEach(function (t) {
      t.addEventListener('click', function () {
        state.sport = t.getAttribute('data-sport');
        state.market = Object.keys(DATA.sports[state.sport].markets)[0];
        state.game = 'all';
        renderAll();
      });
    });
    $('gameFilter').addEventListener('change', function (e) {
      state.game = e.target.value;
      renderTable();
    });
    renderAll();
  }

  function fail() {
    $('moError').style.display = 'block';
  }

  var fetchFn = window.dataFetch || window.fetch;
  fetchFn('data/market-odds.json')
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(boot)
    .catch(function (e) { fail(); });
})();
