/* Bueno Sports — $100 ATD giveaway entries (Sun 2027-01-03).
 *
 * POST /.netlify/functions/giveaway-entry
 *   { discord, nickname, picks: ["Player (TEAM)", ...] }
 *   Stores in Netlify Blobs 'giveaway-atd', keyed by SHA-256 of the
 *   lowercased Discord name — resubmitting overwrites, so the latest
 *   entry before the lock wins. Every submission also appends an
 *   immutable log record (log/<ts>-<hash>) as timestamped proof.
 *   Rejected at/after the lock: Sun 2027-01-03 10:30 AM MST.
 *
 * GET /.netlify/functions/giveaway-entry?list=1  (header x-read-key)
 *   Returns all current entries. Read key is held locally by Muse;
 *   only its SHA-256 lives here.
 */

const crypto = require('crypto');
const blobs = require('@netlify/blobs');

const STORE_NAME = 'giveaway-atd';
const LOCK_MS = Date.parse('2027-01-03T10:30:00-07:00');
const READ_KEY_SHA256 =
  'a6cd3d51989e8b444a629f8f5ea4f3b1d0e29d956d3e698c5c1a7aa1b9d26eeb';
const MAX_BODY = 32 * 1024;

function connectStore(event) {
  try {
    if (event && event.blobs && typeof blobs.connectLambda === 'function') {
      blobs.connectLambda(event);
    }
  } catch (e) {}
}

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body),
  };
}

function sha(s) {
  return crypto.createHash('sha256').update(String(s)).digest('hex');
}

exports.handler = async function (event) {
  connectStore(event);
  const store = blobs.getStore(STORE_NAME);

  if (event.httpMethod === 'GET') {
    const key =
      (event.headers &&
        (event.headers['x-read-key'] || event.headers['X-Read-Key'])) ||
      '';
    if (sha(key) !== READ_KEY_SHA256) return json(401, { ok: false });
    const { blobs: list } = await store.list({ prefix: 'entry/' });
    const entries = [];
    for (const b of list) {
      const e = await store.get(b.key, { type: 'json' });
      if (e) entries.push(e);
    }
    entries.sort((a, b) => a.submitted_at.localeCompare(b.submitted_at));
    return json(200, { ok: true, count: entries.length, entries });
  }

  if (event.httpMethod !== 'POST') return json(405, { ok: false });

  if (Date.now() >= LOCK_MS) {
    return json(403, {
      ok: false,
      error: 'Entries locked Sunday 10:30 AM MST. No late entries.',
    });
  }
  if ((event.body || '').length > MAX_BODY) return json(413, { ok: false });

  let data;
  try {
    data = JSON.parse(event.body || '{}');
  } catch (e) {
    return json(400, { ok: false, error: 'bad request' });
  }

  const discord = String(data.discord || '')
    .trim()
    .replace(/^@+/, '')
    .slice(0, 64);
  const nickname = String(data.nickname || '').trim().slice(0, 24);
  const picks = Array.isArray(data.picks)
    ? [...new Set(data.picks.map((p) => String(p).trim().slice(0, 80)))]
        .filter(Boolean)
        .slice(0, 24)
    : [];

  if (!discord) return json(400, { ok: false, error: 'Discord name required' });
  if (!picks.length) return json(400, { ok: false, error: 'Pick at least one player' });

  const entry = {
    discord,
    nickname: nickname || null,
    picks,
    submitted_at: new Date().toISOString(),
  };
  const h = sha(discord.toLowerCase());
  try {
    await store.setJSON('entry/' + h, entry);
    await store.setJSON(
      'log/' + entry.submitted_at.replace(/[:.]/g, '-') + '-' + h.slice(0, 12),
      entry
    );
  } catch (err) {
    return json(500, { ok: false, error: 'Could not save entry — try again' });
  }
  return json(200, { ok: true, entry });
};
