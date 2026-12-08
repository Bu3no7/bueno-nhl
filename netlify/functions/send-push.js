/* Bueno Sports — push send function.
 *
 * POST /.netlify/functions/send-push
 *   Header: x-push-secret must equal the PUSH_SECRET env var.
 *   Body: { event: { sport, type, title, body, url, tag,
 *                     teamAbbrs, isCardGoal } }
 *
 * Loads every stored subscription, filters by each subscriber's prefs
 * (sport mode, favorite team, card-only, quiet hours), and sends via
 * Web Push (VAPID from env). Dead endpoints (410/404) are pruned.
 *
 * Event types:
 *   nhl goal         type 'goal',        sport 'nhl'
 *   nfl touchdown    type 'td',          sport 'nfl'
 *   nba first basket type 'first_basket',sport 'nba'
 *   nba final        type 'final',       sport 'nba'
 *   soccer goal      type 'soccer_goal', sport 'soccer'
 *   morning board    type 'board',       sport 'all'
 *   nightly recap    type 'recap',       sport 'all'
 */

const blobs = require('@netlify/blobs');
const webpush = require('web-push');

const STORE_NAME = 'push-subs';
const VAPID_SUBJECT = 'mailto:bueno.ventures.sports@gmail.com';

/* Netlify Functions run in Lambda compatibility mode, where the Blobs
   context is NOT auto-injected: connectLambda(event) reads it from the
   invocation event (event.blobs + x-nf-* headers). Without this call
   every store operation throws MissingBlobsEnvironmentError. Guarded so
   a local test harness (no blobs field, stubbed store) still works. */
function connectStore(event) {
  try {
    if (
      event &&
      event.blobs &&
      typeof blobs.connectLambda === 'function'
    ) {
      blobs.connectLambda(event);
    }
  } catch (e) {
    // fall through: store calls will surface a clear error if the real
    // context is also missing
  }
}

/* Current minutes since midnight in America/Phoenix (the app's timezone:
   board/recap times and quiet hours are all Phoenix time). */
function phoenixMinutes(now) {
  var parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Phoenix',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(now || new Date());
  var h = 0;
  var m = 0;
  parts.forEach(function (p) {
    if (p.type === 'hour') h = parseInt(p.value, 10) % 24;
    if (p.type === 'minute') m = parseInt(p.value, 10);
  });
  return h * 60 + m;
}

function toMinutes(hhmm) {
  var parts = String(hhmm || '').split(':');
  var h = parseInt(parts[0], 10);
  var m = parseInt(parts[1] || '0', 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

/* True when `now` falls inside the quiet window. Windows may cross
   midnight (23:00–07:00). */
function inQuietHours(prefs, now) {
  if (!prefs || !prefs.quietHours) return false;
  var start = toMinutes(prefs.quietStart || '23:00');
  var end = toMinutes(prefs.quietEnd || '07:00');
  if (start === null || end === null || start === end) return false;
  var nowMin = phoenixMinutes(now);
  if (start < end) return nowMin >= start && nowMin < end;
  return nowMin >= start || nowMin < end;
}

function teamMatches(prefsTeam, teamAbbrs) {
  if (!prefsTeam || !prefsTeam.key || !Array.isArray(teamAbbrs)) return false;
  var key = String(prefsTeam.key).toLowerCase();
  return teamAbbrs.some(function (t) {
    return String(t).toLowerCase() === key;
  });
}

/* Pure decision: should this subscriber get this event? */
function shouldSend(prefs, event, now) {
  if (!prefs || prefs.enabled === false) return false;
  if (!event || !event.type) return false;
  var sportEvent =
    event.type === 'goal' ||
    event.type === 'td' ||
    event.type === 'first_basket' ||
    event.type === 'final' ||
    event.type === 'soccer_goal';
  if (sportEvent && inQuietHours(prefs, now)) return false;

  switch (event.type) {
    case 'goal': {
      if (prefs.nhl === 'all') return true;
      if (prefs.nhl === 'card') return !!event.isCardGoal;
      if (prefs.nhl === 'team') return teamMatches(prefs.nhlTeam, event.teamAbbrs);
      return false;
    }
    case 'td': {
      if (prefs.nfl === 'all') return true;
      if (prefs.nfl === 'card') return !!event.isCardGoal;
      if (prefs.nfl === 'team') return teamMatches(prefs.nflTeam, event.teamAbbrs);
      return false;
    }
    case 'first_basket':
      return !!prefs.nbaFirstBasket;
    case 'final':
      return !!prefs.nbaFinals;
    case 'soccer_goal':
      return (
        !!prefs.soccerTeamGoals &&
        teamMatches(prefs.soccerTeam, event.teamAbbrs)
      );
    case 'board':
      return !!prefs.boardReady;
    case 'recap':
      return !!prefs.recapReady;
    default:
      return false;
  }
}

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'method not allowed' });
  }
  var secret = (event.headers && (event.headers['x-push-secret'] || event.headers['X-Push-Secret'])) || '';
  if (!process.env.PUSH_SECRET || secret !== process.env.PUSH_SECRET) {
    return json(401, { ok: false, error: 'unauthorized' });
  }
  var pub = process.env.VAPID_PUBLIC_KEY;
  var priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    return json(500, { ok: false, error: 'push not configured' });
  }
  var payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (e) {
    return json(400, { ok: false, error: 'bad json' });
  }
  var ev = payload.event;
  if (!ev || !ev.type || !ev.title) {
    return json(400, { ok: false, error: 'event required' });
  }

  webpush.setVapidDetails(VAPID_SUBJECT, pub, priv);

  connectStore(event);
  var store = blobs.getStore(STORE_NAME);
  var list;
  try {
    list = await store.list();
  } catch (err) {
    return json(500, { ok: false, error: 'store unavailable' });
  }

  var now = new Date();
  var sent = 0;
  var skipped = 0;
  var pruned = 0;
  var failed = 0;
  var pushBody = JSON.stringify({
    title: ev.title,
    body: ev.body || '',
    url: ev.url || '/',
    tag: ev.tag || undefined,
  });

  for (var i = 0; i < (list.blobs || []).length; i++) {
    var key = list.blobs[i].key;
    var record;
    try {
      record = await store.get(key, { type: 'json' });
    } catch (e) {
      continue;
    }
    if (!record || !record.subscription || !record.subscription.endpoint) {
      continue;
    }
    if (!shouldSend(record.prefs || {}, ev, now)) {
      skipped++;
      continue;
    }
    try {
      await webpush.sendNotification(record.subscription, pushBody, {
        TTL: 3600,
        urgency: 'high',
        topic: ev.tag || undefined,
      });
      sent++;
    } catch (err) {
      var status = err && err.statusCode;
      if (status === 410 || status === 404) {
        try {
          await store.delete(key);
          pruned++;
        } catch (e) {
          failed++;
        }
      } else {
        failed++;
      }
    }
  }

  return json(200, { ok: true, sent: sent, skipped: skipped, pruned: pruned, failed: failed });
};

// Test hooks (harmless in production).
exports._internals = {
  shouldSend: shouldSend,
  inQuietHours: inQuietHours,
  phoenixMinutes: phoenixMinutes,
  STORE_NAME: STORE_NAME,
};
