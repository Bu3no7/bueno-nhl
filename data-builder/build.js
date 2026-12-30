#!/usr/bin/env node
'use strict';
/* ============================================================================
NHL DATA BUILDER — precomputes the site's entire slate bundle, 3x daily.
----------------------------------------------------------------------------
Concept: instead of every visitor's browser making ~300 NHL API requests on
load (schedule, per-game pbps, rosters, 7 schedule scans, zone pbps, ~220
player landings, standings), this script fetches everything ONCE on a schedule
and writes ONE slim file data/<date>.json. The site loads that single file
(~1 request) and falls back to the live /nhl-api/* proxy only if the bundle
is missing or stale.

The bundle keeps the EXACT field names the site's renderers read — it is
slimmed (unused fields dropped), not reshaped — so the downstream code paths
(rosterSpots, plays, homeTeam/awayTeam, clock, etc.) work unchanged.

What gets fetched per date D:
  1. schedule/D                                              (1 call)
  2. gamecenter/{gid}/play-by-play  (per game on the slate)
  3. roster/{team}/{season}         (only teams whose pbp has no roster)
  4. schedule/D-1 .. D-7            (7 calls, recent finals per team)
  5. gamecenter/{recentId}/play-by-play (<=1 per team, zone + goalie data)
  6. player/{pid}/landing           (every dressed/projected skater + goalies)
  7. standings/D                    (1 call)

Slim pbp keeps, per game:
  - rosterSpots: playerId, firstName/lastName.default, positionCode, teamId, headshot
  - goal plays: full details (scorer, assists, goalieInNetId, coords, time,
    sortOrder, situationCode, shotType, scores, penaltyShot)
  - shot attempts: typeDescKey + shootingPlayerId/coords/team only
  - homeTeam/awayTeam: id, abbrev, score, sog
  - clock.timeRemaining, periodDescriptor.number, gameState,
    homeTeamDefendingSide
  - _starters: precomputed {away:{id,name}, home:{id,name}} via the same
    first-goalieInNetId logic the site uses (builder sees the full pbp)

Players are stored in the site's own slimLanding() shape
{sub:{...}, totals:[...], last5:[...]} so the browser can feed them straight
through unslimLanding() -> skaterSeason() with zero changes.

Usage:
  node data-builder/build.js [--date=YYYY-MM-DD]
  (GitHub Actions runs this 3x daily and commits data/ itself via git.)
============================================================================ */

const fs = require('fs');
const path = require('path');
const E = require('../engine.js');

const API = 'https://api-web.nhle.com/v1';
const SITE_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(SITE_DIR, 'data');

const argv = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    return m ? [m[1], m[2] === undefined ? true : m[2]] : ['_', a];
  })
);
const phoenixToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Phoenix', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dateStr = argv.date || phoenixToday();
const [ry, rm] = dateStr.split('-').map(Number);
const seasonId = `${rm >= 7 ? ry : ry - 1}${(rm >= 7 ? ry : ry - 1) + 1}`;

const SHOT_KEYS = new Set(['shot-on-goal', 'missed-shot', 'blocked-shot']);

function slimTeam(t) {
  if (!t) return { id: null, abbrev: '', score: 0, sog: null };
  return {
    id: t.id != null ? t.id : null,
    abbrev: t.abbrev || '',
    score: typeof t.score === 'number' ? t.score : 0,
    sog: typeof t.sog === 'number' ? t.sog : null,
  };
}

// Same logic as the site's goalieStarter(): first goalieInNetId seen
// defending for the team, in chronological play order.
/* ---------------- Daily Faceoff line combinations ----------------
   The NHL API has no line combos; DFO publishes real ones (from morning
   skates / beat writers) as a Next.js page with the data in __NEXT_DATA__.
   Best effort: any failure returns null and the site falls back to its
   TOI estimates. Players are keyed by normalized name (DFO ids differ
   from NHL ids); the site matches its skaters the same way. */
const DFO_SLUGS = {
  ANA: 'anaheim-ducks', BOS: 'boston-bruins', BUF: 'buffalo-sabres',
  CGY: 'calgary-flames', CAR: 'carolina-hurricanes', CHI: 'chicago-blackhawks',
  COL: 'colorado-avalanche', CBJ: 'columbus-blue-jackets', DAL: 'dallas-stars',
  DET: 'detroit-red-wings', EDM: 'edmonton-oilers', FLA: 'florida-panthers',
  LAK: 'los-angeles-kings', MIN: 'minnesota-wild', MTL: 'montreal-canadiens',
  NSH: 'nashville-predators', NJD: 'new-jersey-devils', NYI: 'new-york-islanders',
  NYR: 'new-york-rangers', OTT: 'ottawa-senators', PHI: 'philadelphia-flyers',
  PIT: 'pittsburgh-penguins', SJS: 'san-jose-sharks', SEA: 'seattle-kraken',
  STL: 'st-louis-blues', TBL: 'tampa-bay-lightning', TOR: 'toronto-maple-leafs',
  UTA: 'utah-mammoth', VAN: 'vancouver-canucks', VGK: 'vegas-golden-knights',
  WSH: 'washington-capitals', WPG: 'winnipeg-jets',
};
const normName = (n) => (n || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function fetchDfoLines(abbr) {
  const slug = DFO_SLUGS[abbr];
  if (!slug) return null;
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(`https://www.dailyfaceoff.com/teams/${slug}/line-combinations/`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'text/html',
      },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (!m) return null;
    const combos = (JSON.parse(m[1]) || {}).props?.pageProps?.combinations;
    if (!combos || !Array.isArray(combos.players)) return null;
    const players = {};
    for (const p of combos.players) {
      const key = normName(p.name);
      if (!key) continue;
      const cur = players[key] || (players[key] = { line: null, pos: null, pp: null });
      const g = p.groupIdentifier || '';
      const fm = g.match(/^f([1-4])$/), dm = g.match(/^d([1-3])$/), pm = g.match(/^pp([12])$/);
      if (fm) { cur.line = 'L' + fm[1]; cur.pos = (p.positionIdentifier || '').toUpperCase() || null; }
      else if (dm) { cur.line = 'D' + dm[1]; cur.pos = (p.positionIdentifier || '').toUpperCase() || null; }
      else if (pm) { cur.pp = 'PP' + pm[1]; }
    }
    for (const k of Object.keys(players)) {
      if (!players[k].line && !players[k].pp) delete players[k];
    }
    if (!Object.keys(players).length) return null;
    return { updatedAt: combos.updatedAt || null, players };
  } catch (e) { return null; }
  finally { clearTimeout(to); }
}

function starterFor(pbp, teamAbbrev) {
  if (!pbp) return { id: null, name: '' };
  const home = pbp.homeTeam || {}, away = pbp.awayTeam || {};
  if (teamAbbrev !== home.abbrev && teamAbbrev !== away.abbrev) return { id: null, name: '' };
  const info = {};
  for (const r of (pbp.rosterSpots || [])) {
    if (r.positionCode !== 'G') continue;
    info[r.playerId] = {
      name: `${(r.firstName || {}).default || ''} ${(r.lastName || {}).default || ''}`.trim(),
      teamId: r.teamId,
    };
  }
  const idToAbbrev = {};
  if (home.id != null) idToAbbrev[home.id] = home.abbrev;
  if (away.id != null) idToAbbrev[away.id] = away.abbrev;
  for (const p of (pbp.plays || [])) {
    const gid = (p.details || {}).goalieInNetId;
    const gi = gid && info[gid];
    if (!gi) continue;
    if (idToAbbrev[gi.teamId] === teamAbbrev) return { id: gid, name: gi.name };
  }
  return { id: null, name: '' };
}

function slimPbp(pbp) {
  if (!pbp) return null;
  const rosterSpots = (pbp.rosterSpots || []).map((r) => ({
    playerId: r.playerId,
    firstName: { default: (r.firstName || {}).default || '' },
    lastName: { default: (r.lastName || {}).default || '' },
    positionCode: r.positionCode || '',
    teamId: r.teamId != null ? r.teamId : null,
    headshot: r.headshot || '',
  }));
  const plays = [];
  for (const p of (pbp.plays || [])) {
    const k = p.typeDescKey;
    const det = p.details || {};
    const pd = p.periodDescriptor || {};
    if (k === 'goal') {
      plays.push({
        typeDescKey: 'goal',
        details: {
          scoringPlayerId: det.scoringPlayerId != null ? det.scoringPlayerId : null,
          assist1PlayerId: det.assist1PlayerId != null ? det.assist1PlayerId : null,
          assist2PlayerId: det.assist2PlayerId != null ? det.assist2PlayerId : null,
          goalieInNetId: det.goalieInNetId != null ? det.goalieInNetId : null,
          shootingPlayerId: det.shootingPlayerId != null ? det.shootingPlayerId : null,
          xCoord: det.xCoord != null ? det.xCoord : null,
          yCoord: det.yCoord != null ? det.yCoord : null,
          eventOwnerTeamId: det.eventOwnerTeamId != null ? det.eventOwnerTeamId : null,
          shotType: det.shotType || '',
          awayScore: det.awayScore != null ? det.awayScore : null,
          homeScore: det.homeScore != null ? det.homeScore : null,
          penaltyShot: !!det.penaltyShot,
        },
        periodDescriptor: { number: pd.number != null ? pd.number : 0, periodType: pd.periodType || '' },
        timeInPeriod: p.timeInPeriod || '',
        sortOrder: p.sortOrder || 0,
        situationCode: p.situationCode || '',
      });
    } else if (SHOT_KEYS.has(k)) {
      if (det.xCoord == null || det.yCoord == null) continue;
      plays.push({
        typeDescKey: k,
        details: {
          shootingPlayerId: det.shootingPlayerId != null ? det.shootingPlayerId : null,
          // shot-on-goal keeps the goalie: the site's goalie weak-zone grid
          // and shots-against lookups match on goalieInNetId
          ...(k === 'shot-on-goal' ? { goalieInNetId: det.goalieInNetId != null ? det.goalieInNetId : null } : {}),
          xCoord: det.xCoord,
          yCoord: det.yCoord,
          eventOwnerTeamId: det.eventOwnerTeamId != null ? det.eventOwnerTeamId : null,
        },
        periodDescriptor: { number: pd.number != null ? pd.number : 0, periodType: pd.periodType || '' },
      });
    }
    // every other play type is dropped — the site never reads them
  }
  const home = slimTeam(pbp.homeTeam), away = slimTeam(pbp.awayTeam);
  return {
    gameState: pbp.gameState || '',
    homeTeam: home,
    awayTeam: away,
    clock: pbp.clock && pbp.clock.timeRemaining ? { timeRemaining: pbp.clock.timeRemaining } : null,
    periodDescriptor: pbp.periodDescriptor && pbp.periodDescriptor.number != null
      ? { number: pbp.periodDescriptor.number } : null,
    homeTeamDefendingSide: pbp.homeTeamDefendingSide || null,
    rosterSpots,
    plays,
    _starters: {
      away: starterFor(pbp, away.abbrev),
      home: starterFor(pbp, home.abbrev),
    },
  };
}

function slimRosterSpot(r) {
  return {
    id: r.id,
    firstName: { default: (r.firstName || {}).default || '' },
    lastName: { default: (r.lastName || {}).default || '' },
    positionCode: r.positionCode || '',
    headshot: r.headshot || '',
  };
}

// The site's slimLanding() shape, verbatim — the browser feeds these straight
// through unslimLanding() -> skaterSeason().
function slimPlayer(d) {
  const sub = (d.featuredStats && d.featuredStats.regularSeason && d.featuredStats.regularSeason.subSeason) || {};
  return {
    sub: {
      gamesPlayed: sub.gamesPlayed || 0,
      goals: sub.goals || 0,
      shots: sub.shots || 0,
      assists: sub.assists || 0,
      points: sub.points || 0,
      powerPlayGoals: sub.powerPlayGoals || 0,
      powerPlayPoints: sub.powerPlayPoints || 0,
      savePctg: sub.savePctg || 0,
    },
    totals: (d.seasonTotals || [])
      .filter((t) => t.gameTypeId === 2 && t.avgToi)
      .map((t) => ({ season: t.season, avgToi: t.avgToi })),
    last5: d.last5Games || [],
  };
}

function slimStandings(d) {
  const map = {};
  for (const s of (d.standings || [])) {
    const ab = s.teamAbbrev && s.teamAbbrev.default;
    if (!ab) continue;
    map[ab] = {
      wins: s.wins || 0, losses: s.losses || 0, otLosses: s.otLosses || 0,
      gamesPlayed: s.gamesPlayed || 0,
      goalFor: s.goalFor || 0, goalAgainst: s.goalAgainst || 0,
      pointPctg: s.pointPctg || 0,
      l10Wins: s.l10Wins || 0, l10Losses: s.l10Losses || 0,
      l10OtLosses: s.l10OtLosses || 0, l10GamesPlayed: s.l10GamesPlayed || 0,
      streakCode: s.streakCode || '', streakCount: s.streakCount || 0,
    };
  }
  return map;
}

/* ---------------- shared retry + failure accounting ----------------
   Every section fetch goes through fetchRetry (same 1s/2s/4s backoff the
   player landings already had). Final failures are counted per section and
   logged at the end; the health gate below decides whether the bundle is
   fit to publish at all. */
const failCounts = { schedule: 0, pbp: 0, roster: 0, zonePbp: 0, landing: 0, clubSchedule: 0, seasonFinal: 0, standings: 0, minPbp: 0, shifts: 0, chemPbp: 0, goalieWork: 0, clubStats: 0 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchRetry(url, section, retries = 3) {
  let lastErr = null;
  for (let n = 0; n <= retries; n++) {
    try { return await E.fetchJSON(url); }
    catch (e) {
      lastErr = e;
      if (n < retries) await sleep(1000 * Math.pow(2, n));
    }
  }
  if (section && failCounts[section] != null) failCounts[section]++;
  throw lastErr;
}

/* ---------------- zone-finals cache ----------------
   Season-final play-by-plays are immutable once final, so the slimmed
   per-game zone-shot result is cached on disk (data-builder/cache/
   zone-finals.json, committed by the Actions workflow alongside data/)
   and only finals not already cached are fetched. Cache shape:
   { "<gameId>": { "<pid>": [[x, y, goal01], ...] } } (unfiltered — the
   per-slate pid filter is applied when merging into a bundle). */
const CACHE_DIR = path.join(__dirname, 'cache');
const ZONE_CACHE_FILE = path.join(CACHE_DIR, 'zone-finals.json');
function loadZoneCache() {
  try { return JSON.parse(fs.readFileSync(ZONE_CACHE_FILE, 'utf8')) || {}; }
  catch (e) { return {}; }
}
function saveZoneCache(cache) {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(ZONE_CACHE_FILE, JSON.stringify(cache));
}

const playerCache = new Map();
async function getPlayer(pid, retries = 5) {
  if (playerCache.has(pid)) return playerCache.get(pid);
  const attempt = async (n) => {
    try {
      const d = await E.fetchJSON(`${API}/player/${pid}/landing`);
      playerCache.set(pid, d);
      return d;
    } catch (e) {
      if (n < retries) {
        // 1s, 2s, 4s, 8s, 16s backoff with jitter — the landing endpoint
        // rate-limits in bursts; a plain 1/2/4 ladder was not enough on
        // big slates (44/512 failures on 2026-11-05 from two networks).
        await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, n) * (0.7 + Math.random() * 0.6)));
        return attempt(n + 1);
      }
      playerCache.set(pid, null);
      return null;
    }
  };
  const p = attempt(0);
  playerCache.set(pid, p);
  return p;
}

async function main() {
  console.log(`[data-builder] date=${dateStr}`);
  let nFetch = 0;
  const counted = (p) => { nFetch++; return p; };

  // 1. schedule
  const sched = await counted(fetchRetry(`${API}/schedule/${dateStr}`, 'schedule'));
  const day = (sched.gameWeek || []).find((w) => w.date === dateStr);
  const games = day ? day.games : [];
  console.log(`[data-builder] ${games.length} games on slate`);

  const out = {
    date: dateStr,
    builtAt: new Date().toISOString(),
    games: games.map((g) => ({
      id: g.id,
      away: g.awayTeam.abbrev, home: g.homeTeam.abbrev,
      state: g.gameState, startUTC: g.startTimeUTC,
    })),
    pbps: {}, rosters: {}, recentIds: {}, zonePbps: {}, zoneShots: {},
    players: {}, goalieSv: {}, goalies: {}, standings: {}, lines: {},
  };
  if (!games.length) {
    write(out);
    console.log('[data-builder] no games — wrote empty bundle');
    return;
  }

  // 2. per-game pbps (keep full copies for the goalieForGame replication below)
  const fullPbpCache = {};
  const pbps = await E.limitedMap(games, 3, async (g) => {
    try {
      const full = await counted(fetchRetry(`${API}/gamecenter/${g.id}/play-by-play`, 'pbp'));
      fullPbpCache[String(g.id)] = full;
      return slimPbp(full);
    }
    catch (e) { return null; }
  });
  games.forEach((g, i) => { out.pbps[String(g.id)] = pbps[i]; });

  // 3. rosters for teams whose pbp has no roster (pre-game)
  const needRoster = games.filter((g, i) => !pbps[i] || !(pbps[i].rosterSpots || []).length);
  const rosterTeams = [...new Set(
    games.filter((g, i) => !pbps[i] || !(pbps[i].rosterSpots || []).length)
      .flatMap((g) => [g.awayTeam.abbrev, g.homeTeam.abbrev])
  )];
  await E.limitedMap(rosterTeams, 3, async (t) => {
    try {
      const r = await counted(fetchRetry(`${API}/roster/${t}/${seasonId}`, 'roster'));
      out.rosters[t] = {
        forwards: (r.forwards || []).map(slimRosterSpot),
        defensemen: (r.defensemen || []).map(slimRosterSpot),
      };
    } catch (e) { out.rosters[t] = { forwards: [], defensemen: [] }; }
  });
  console.log(`[data-builder] rosters for ${rosterTeams.length} teams`);

  // 4+5. recent finals per team + their pbps (zone + goalie data)
  const recentByTeam = await E.recentFinalsByTeam(API, dateStr, 1);
  nFetch += 7; // recentFinalsByTeam does 7 schedule fetches
  const teams = [...new Set(games.flatMap((g) => [g.awayTeam.abbrev, g.homeTeam.abbrev]))];
  for (const t of teams) out.recentIds[t] = recentByTeam[t] || [];
  const zoneIds = [...new Set(Object.values(out.recentIds).flat())];
  await E.limitedMap(zoneIds, 3, async (id) => {
    try { out.zonePbps[String(id)] = slimPbp(await counted(fetchRetry(`${API}/gamecenter/${id}/play-by-play`, 'zonePbp'))); }
    catch (e) { /* skip */ }
  });
  console.log(`[data-builder] ${zoneIds.length} zone pbps`);

  // 6. every skater + goalie landing, slimmed to the site's slimLanding shape
  const pidSet = new Set();
  const goalieIds = new Set();
  games.forEach((g, i) => {
    const pbp = pbps[i];
    if (pbp && (pbp.rosterSpots || []).length) {
      for (const r of pbp.rosterSpots) {
        if (r.positionCode === 'G') { goalieIds.add(r.playerId); continue; }
        pidSet.add(r.playerId);
      }
    } else {
      for (const t of [g.awayTeam.abbrev, g.homeTeam.abbrev]) {
        for (const r of [...((out.rosters[t] || {}).forwards || []), ...((out.rosters[t] || {}).defensemen || [])]) {
          pidSet.add(r.id);
        }
      }
    }
    // goalies also appear via _starters
    const st = (pbp && pbp._starters) || {};
    for (const s of [st.away, st.home]) if (s && s.id) goalieIds.add(s.id);
  });
  // recent-final starters (projected goalie fallback)
  for (const zid of Object.keys(out.zonePbps)) {
    const st = out.zonePbps[zid]._starters || {};
    for (const s of [st.away, st.home]) if (s && s.id) goalieIds.add(s.id);
  }
  const allPids = [...pidSet, ...goalieIds];
  console.log(`[data-builder] ${pidSet.size} skaters + ${goalieIds.size} goalies = ${allPids.length} landings`);
  let failedPids = [];
  await E.limitedMap(allPids, 2, async (pid) => {
    const d = await getPlayer(pid).catch(() => null);
    nFetch++;
    if (d) out.players[String(pid)] = slimPlayer(d);
    else { failCounts.landing++; failedPids.push(pid); }
  });
  // Repair passes: landing failures cluster in rate-limit bursts, so slower
  // sweeps after a breather rescue most of them before the gate judges.
  // Two sweeps (added 2026-11-05 after a hardened build still failed once
  // in Actions while an earlier run the same day passed clean).
  for (let sweep = 1; sweep <= 2 && failedPids.length; sweep++) {
    console.log(`[data-builder] landing repair sweep ${sweep}: ${failedPids.length} pids`);
    await sleep(sweep === 1 ? 10000 : 20000);
    await E.limitedMap(failedPids, 2, async (pid) => {
      playerCache.delete(pid);
      const d = await getPlayer(pid, 5).catch(() => null);
      if (d) { out.players[String(pid)] = slimPlayer(d); failCounts.landing--; }
    });
    failedPids = failedPids.filter((pid) => !out.players[String(pid)]);
    console.log(`[data-builder] landing repair sweep ${sweep} done: ${Object.keys(out.players).length}/${allPids.length} players`);
  }

  // 6b. season-to-date zone shots per skater (heat maps): regular-season
  // finals for slate teams before dateStr, normalized to attacking coords.
  // Compact: pid -> [[x, y, goal(1/0)], ...]. Tonight's games are excluded
  // (gameDate < dateStr), so the site merges live pbp shots at card-open
  // with zero overlap. Only slate skaters are kept, to bound bundle size.
  let seasonFinalCount = 0;
  let seasonStart = null; // earliest regular-season gameDate across slate teams
  const seasonFinalsByTeam = {}; // team -> [gameId,...] most recent first (minutes sidecar)
  {
    const seenGameIds = new Set();
    const seasonGames = [];
    await E.limitedMap(teams, 3, async (t) => {
      let sched = null;
      try { sched = await counted(fetchRetry(`${API}/club-schedule-season/${t}/${seasonId}`, 'clubSchedule')); } catch (e) { /* skip team */ }
      if (!sched) return;
      const mine = [];
      for (const g of (sched.games || [])) {
        if (g.gameType !== 2) continue;
        if (g.gameDate && (!seasonStart || g.gameDate < seasonStart)) seasonStart = g.gameDate;
        if (g.gameState !== 'OFF' && g.gameState !== 'FINAL') continue;
        if (!(g.gameDate < dateStr)) continue;
        mine.push(g);
        if (seenGameIds.has(g.id)) continue;
        seenGameIds.add(g.id);
        seasonGames.push(g.id);
      }
      seasonFinalsByTeam[t] = mine
        .sort((a, b) => (b.gameDate || '').localeCompare(a.gameDate || ''))
        .map((g) => g.id);
    });
    seasonFinalCount = seasonGames.length;
    console.log(`[data-builder] ${seasonGames.length} season finals for zone shots`);
    // Finals are immutable: reuse the cached slimmed zone shots and only
    // fetch finals the cache has never seen.
    const zoneCache = loadZoneCache();
    let cacheHits = 0, cacheDirty = false;
    await E.limitedMap(seasonGames, 3, async (id) => {
      const key = String(id);
      if (zoneCache[key]) { cacheHits++; return; }
      let full = null;
      try { full = await counted(fetchRetry(`${API}/gamecenter/${id}/play-by-play`, 'seasonFinal')); } catch (e) { return; }
      if (!full) return;
      const slim = slimPbp(full);
      if (!slim) return;
      // displayShotsByPid: goals via scoringPlayerId, per-period rotation
      const byPid = E.displayShotsByPid(slim);
      const entry = {};
      for (const [sid, shots] of Object.entries(byPid)) {
        entry[sid] = shots.map((s) => [Math.round(s.x * 10) / 10, Math.round(s.y * 10) / 10, s.goal ? 1 : 0]);
      }
      zoneCache[key] = entry;
      cacheDirty = true;
    });
    if (cacheDirty) saveZoneCache(zoneCache);
    console.log(`[data-builder] zone cache: ${cacheHits} hits, ${seasonGames.length - cacheHits} fetched`);
    for (const id of seasonGames) {
      const entry = zoneCache[String(id)];
      if (!entry) continue;
      for (const [sid, shots] of Object.entries(entry)) {
        if (!pidSet.has(Number(sid))) continue;
        (out.zoneShots[sid] = out.zoneShots[sid] || []).push(...shots);
      }
    }
  }

  // goalie save pct per game, PER TEAM: goalieSv[gid] = {away, home} =
  // the save pct of that team's goalie; app.js prices each skater against
  // the OPPOSING team's value (plain numbers from older bundles still work).
  // Starter source, in order: (1) tonight's pbp once plays exist (the slim
  // pbp's _starters, i.e. first goalieInNetId per team); (2) pregame, the
  // projected starter — the goalie who started the team's most recent
  // final (zonePbps _starters). Previously the pregame path found no
  // goalieInNetId in an empty pbp and defaulted EVERY game to flat 0.900.
  const svOf = (goalieId) => {
    const slim = goalieId ? out.players[String(goalieId)] : null;
    return (slim && slim.sub.savePctg) || null;
  };
  const projectedStarter = (team) => {
    const zid = (out.recentIds[team] || [])[0];
    const zp = zid ? out.zonePbps[String(zid)] : null;
    if (!zp) return null;
    const st = zp._starters || {};
    if (zp.homeTeam && zp.homeTeam.abbrev === team) return st.home || null;
    if (zp.awayTeam && zp.awayTeam.abbrev === team) return st.away || null;
    return null;
  };
  games.forEach((g, i) => {
    const gid = String(g.id);
    const st = (pbps[i] && pbps[i]._starters) || {};
    const awaySt = (st.away && st.away.id) ? st.away : projectedStarter(g.awayTeam.abbrev);
    const homeSt = (st.home && st.home.id) ? st.home : projectedStarter(g.homeTeam.abbrev);
    const awayId = awaySt && awaySt.id, homeId = homeSt && homeSt.id;
    const awaySv = svOf(awayId), homeSv = svOf(homeId);
    out.goalieSv[gid] = {
      away: awaySv != null ? awaySv : (homeSv != null ? homeSv : 0.900),
      home: homeSv != null ? homeSv : (awaySv != null ? awaySv : 0.900),
    };
    // goalie identity/status for the Tonight's goalies strip + matchup
    // panels (panelGoalie reads bundle.goalies). Pregame entries are the
    // projected starter, tag Projected; a confirmed-goalie update pushed
    // later MUST edit this alongside goalieSv (name/id/sv/tag Confirmed)
    // or the strip keeps showing the projection.
    const entry = (s, sv, started) => (s && s.id)
      ? { id: s.id, name: s.name || '', sv: sv != null ? sv : 0.900, tag: started ? 'Confirmed' : 'Projected' }
      : null;
    out.goalies[gid] = {
      away: entry(awaySt, out.goalieSv[gid].away, !!(st.away && st.away.id)),
      home: entry(homeSt, out.goalieSv[gid].home, !!(st.home && st.home.id)),
    };
  });

  // 7. standings — dedicated hardened fetch (2026-12-29 failure: the
  // health gate killed three Actions attempts on "standings empty" while
  // every other section loaded; the old code swallowed the error, so the
  // log never said whether the API errored or returned an empty array).
  // Browser-style headers (the NHL API intermittently 403s bare
  // datacenter requests), a timeout, longer backoff, an explicit
  // non-empty check (a 200 with standings:[] is a failure, not data),
  // and a same-day fallback to /standings/now. Errors are logged.
  // The health gate still fails the build if standings end up empty —
  // no stale or fabricated standings are ever substituted.
  out.standings = {};
  {
    const fetchStandingsOnce = async (url) => {
      const r = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw new Error(`NHL API ${r.status} for ${url}`);
      const d = await r.json();
      const slim = slimStandings(d);
      if (!Object.keys(slim).length) throw new Error(`empty standings array from ${url}`);
      return slim;
    };
    const urls = [`${API}/standings/${dateStr}`, `${API}/standings/now`];
    for (const url of urls) {
      for (let n = 0; n < 5 && !Object.keys(out.standings).length; n++) {
        try {
          out.standings = await counted(fetchStandingsOnce(url));
          console.log(`[data-builder] standings: ${Object.keys(out.standings).length} teams from ${url}`);
        } catch (e) {
          console.error(`[data-builder] standings attempt ${n + 1}/5 failed (${url}): ${e && e.message}`);
          if (n < 4) await sleep(Math.min(30000, 2000 * Math.pow(2, n)));
        }
      }
      if (Object.keys(out.standings).length) break;
    }
    if (!Object.keys(out.standings).length) failCounts.standings++;
  }

  // 7b. first-month blend inputs (best effort, never gated): season start,
  // league lambda from standings, and per-team season-to-date GP/GF/SOG
  // entering today. SOG comes from club-stats skater sums (the standings
  // feed carries no team shots). The site only consumes these inside the
  // season's first 30 days (engine.seasonWindowFirstMonth); a missing
  // team simply skips the blend for its skaters.
  out.seasonStart = seasonStart;
  {
    let sumGF = 0, sumGP = 0;
    for (const t of Object.values(out.standings)) {
      if (t.gamesPlayed > 0) { sumGF += t.goalFor || 0; sumGP += t.gamesPlayed; }
    }
    out.leagueLam = sumGP > 0 ? sumGF / sumGP : 3.0;
    out.teamForm = {};
    await E.limitedMap(teams, 3, async (t) => {
      const st = out.standings[t];
      if (!st) return;
      try {
        const cs = await counted(fetchRetry(`${API}/club-stats/${t}/${seasonId}/2`, 'clubStats'));
        const sog = (cs.skaters || []).reduce((sum, x) => sum + (x.shots || 0), 0);
        out.teamForm[t] = { gp: st.gamesPlayed || 0, gf: st.goalFor || 0, sog };
      } catch (e) { /* team omitted -> no blend for its skaters */ }
    });
    console.log(`[data-builder] teamForm for ${Object.keys(out.teamForm).length}/${teams.length} teams, leagueLam ${out.leagueLam.toFixed(3)}, seasonStart ${seasonStart}`);
  }

  // 8. Daily Faceoff line combinations for slate teams (best effort)
  await E.limitedMap(teams, 3, async (t) => {
    const L = await fetchDfoLines(t);
    if (L) out.lines[t] = L;
  });
  console.log(`[data-builder] DFO lines for ${Object.keys(out.lines).length}/${teams.length} teams`);

  console.log(`[data-builder] fetch failures by section: ${JSON.stringify(failCounts)}`);

  /* ---------------- HEALTH GATE ----------------
     A degraded bundle must never reach the site: on failure we exit
     non-zero WITHOUT overwriting data/<date>.json, so the Actions job
     fails and its commit step never runs (the last good bundle stays
     live and the browser's live fallback covers the gap). */
  const gateFailures = [];
  const playerCoverage = allPids.length ? Object.keys(out.players).length / allPids.length : 0;
  if (playerCoverage < 0.95) {
    gateFailures.push(`player coverage ${(playerCoverage * 100).toFixed(1)}% (${Object.keys(out.players).length}/${allPids.length} landings) < 95%`);
  }
  if (seasonFinalCount > 0 && !Object.keys(out.zoneShots).length) {
    gateFailures.push(`zoneShots empty despite ${seasonFinalCount} prior finals`);
  }
  if (!Object.keys(out.standings).length) {
    gateFailures.push('standings empty');
  }
  const svValues = Object.values(out.goalieSv).flatMap((v) =>
    (typeof v === 'number' ? [v] : Object.values(v || {})));
  if (svValues.length && svValues.every((v) => v === 0.900)) {
    gateFailures.push('goalieSv is flat 0.900 for every team');
  } else if (svValues.length > 2 && svValues.every((v) => v === svValues[0])) {
    gateFailures.push('goalieSv identical across all games');
  }
  const coveredTeams = new Set(Object.keys(out.rosters).filter((t) => {
    const r = out.rosters[t] || {};
    return ((r.forwards || []).length + (r.defensemen || []).length) > 0;
  }));
  games.forEach((g, i) => {
    const pbp = pbps[i];
    if (pbp && (pbp.rosterSpots || []).length) {
      coveredTeams.add(g.awayTeam.abbrev);
      coveredTeams.add(g.homeTeam.abbrev);
    }
  });
  const missingTeams = teams.filter((t) => !coveredTeams.has(t));
  if (missingTeams.length) {
    gateFailures.push(`no roster for slate teams: ${missingTeams.join(', ')}`);
  }
  if (gateFailures.length) {
    console.error(`[data-builder] HEALTH GATE FAILED for ${dateStr} — bundle NOT written, existing file kept:`);
    for (const f of gateFailures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`[data-builder] health gate passed: players ${Object.keys(out.players).length}/${allPids.length}, zoneShots ${Object.keys(out.zoneShots).length} skaters, standings ${Object.keys(out.standings).length} teams`);

  write(out);
  const bytes = fs.statSync(path.join(DATA_DIR, `${dateStr}.json`)).size;
  console.log(`[data-builder] done: ${nFetch} API calls -> data/${dateStr}.json (${(bytes / 1024).toFixed(0)} KB)`);

  // 9. minutes sidecar (last-6 TOI + PP/PK shift maps) — best effort,
  // never fails the build; a missing sidecar just hides the card section.
  try {
    const M = require('./minutes.js');
    const res = await M.buildMinutes({ dateStr, finalsByTeam: seasonFinalsByTeam, pidSet, fetchRetry, counted });
    console.log(`[data-builder] minutes sidecar: ${res.players} players, ${res.gamesFetched} new games cached (${res.gamesWanted} in last-6 windows)`);
  } catch (e) {
    console.error('[data-builder] minutes sidecar failed (bundle unaffected):', e && e.message);
  }

  // 10. chemistry sidecar (goal involvement + shared TOI) — best effort.
  try {
    const C = require('./chem.js');
    const res = await C.buildChem({ dateStr, finalsByTeam: seasonFinalsByTeam, pidSet, goalieSet: goalieIds, fetchRetry, counted });
    console.log(`[data-builder] chemistry sidecar: ${res.players} players, ${res.gamesFetched} new finals cached (${res.gamesWanted} season finals)`);
  } catch (e) {
    console.error('[data-builder] chemistry sidecar failed (bundle unaffected):', e && e.message);
  }

  // 11. goalie workload sidecar (last-5 starts per goalie) — best effort.
  try {
    const GW = require('./goalies-work.js');
    const res = await GW.buildGoalieWork({ dateStr, goalieIds, fetchRetry, counted });
    console.log(`[data-builder] goalie workload sidecar: ${res.goalies}/${res.wanted} goalies with starts`);
  } catch (e) {
    console.error('[data-builder] goalie workload sidecar failed (bundle unaffected):', e && e.message);
  }

  // 12. last-10 shots sidecar (SOG + attempt locations vs projection) — best effort.
  try {
    const L10 = require('./last10.js');
    const pidTeam = {};
    for (const [t, r] of Object.entries(out.rosters || {})) {
      for (const e of [...(r.forwards || []), ...(r.defensemen || [])]) {
        const id = e && typeof e === 'object' ? e.id : e;
        if (id != null) pidTeam[String(id)] = t;
      }
    }
    const res = await L10.buildLast10({ dateStr, pidSet, pidTeam, finalsByTeam: seasonFinalsByTeam, fetchRetry, counted });
    console.log(`[data-builder] last-10 sidecar: ${res.players} players, ${res.fetched} new finals cached (${res.wanted} wanted)`);
  } catch (e) {
    console.error('[data-builder] last-10 sidecar failed (bundle unaffected):', e && e.message);
  }
}

function write(out) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, `${out.date}.json`), JSON.stringify(out));
}

if (require.main === module) {
  main().catch((e) => { console.error('[data-builder] fatal:', e); process.exit(1); });
}
module.exports = { slimPbp, slimPlayer, slimStandings, starterFor };
