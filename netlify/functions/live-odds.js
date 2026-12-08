/* Bueno Sports — live odds store.
 *
 * GET  /.netlify/functions/live-odds
 *   Returns the latest anytime-goal scorer board (BestBook feed, all books)
 *   as stored by the live WebSocket client running on Muse's VM.
 *   404 when nothing has been posted yet — callers fall back to the
 *   snapshot embedded in live-odds.html.
 *
 * POST /.netlify/functions/live-odds
 *   Header: x-push-secret must equal the PUSH_SECRET env var.
 *   Body: the scorer board JSON ({ date, games: [...] }) plus updated_at.
 *   Stores it in the 'live-odds' Blobs store under key 'scorers'.
 *
 * Same store pattern as the push functions (subscribe/send-push): Netlify
 * Functions run in Lambda compatibility mode, so connectLambda(event) is
 * required before any store call.
 */

const blobs = require('@netlify/blobs');

const STORE_NAME = 'live-odds';
const KEY = 'scorers';
const MAX_BODY_BYTES = 2 * 1024 * 1024;

function connectStore(event) {
  try {
    if (event && event.blobs && typeof blobs.connectLambda === 'function') {
      blobs.connectLambda(event);
    }
  } catch (e) {
    // fall through: store calls will surface a clear error
  }
}

function json(status, body) {
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

exports.handler = async function (event) {
  connectStore(event);
  var store = blobs.getStore(STORE_NAME);

  if (event.httpMethod === 'GET') {
    var stored;
    try {
      stored = await store.get(KEY, { type: 'json' });
    } catch (err) {
      return json(500, { ok: false, error: 'store unavailable' });
    }
    if (!stored) {
      return json(404, { ok: false, error: 'no live board yet' });
    }
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
      body: JSON.stringify(stored),
    };
  }

  if (event.httpMethod !== 'POST') {
    return json(405, { ok: false, error: 'method not allowed' });
  }

  var secret =
    (event.headers &&
      (event.headers['x-push-secret'] || event.headers['X-Push-Secret'])) ||
    '';
  if (!process.env.PUSH_SECRET || secret !== process.env.PUSH_SECRET) {
    return json(401, { ok: false, error: 'unauthorized' });
  }

  var raw = event.body || '';
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: 'payload too large' });
  }
  var payload;
  try {
    payload = JSON.parse(raw);
  } catch (e) {
    return json(400, { ok: false, error: 'bad json' });
  }
  if (!payload || !Array.isArray(payload.games)) {
    return json(400, { ok: false, error: 'games array required' });
  }

  try {
    await store.setJSON(KEY, payload);
  } catch (err) {
    return json(500, { ok: false, error: 'store unavailable' });
  }
  return json(200, { ok: true, games: payload.games.length });
};
