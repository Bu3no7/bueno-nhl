/* Bueno Sports — push subscribe function.
 *
 * POST   /.netlify/functions/subscribe  { subscription, prefs }
 *   → stores (or updates) the push subscription + alert prefs in the
 *     `push-subs` Netlify Blobs store, keyed by SHA-256 of the endpoint.
 * DELETE /.netlify/functions/subscribe  { endpoint }
 *   → removes that subscription.
 *
 * No auth: the subscription endpoint itself is an unguessable per-browser
 * secret, and prefs are per-subscription. Nothing here returns other
 * users' data — a caller only ever writes its own endpoint.
 */

const crypto = require('crypto');
const blobs = require('@netlify/blobs');

const STORE_NAME = 'push-subs';

function keyFor(endpoint) {
  return crypto.createHash('sha256').update(String(endpoint)).digest('hex');
}

function json(status, body) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

async function handlePost(body) {
  const sub = body && body.subscription;
  if (
    !sub ||
    typeof sub.endpoint !== 'string' ||
    !sub.endpoint.startsWith('https://') ||
    !sub.keys ||
    typeof sub.keys.p256dh !== 'string' ||
    typeof sub.keys.auth !== 'string'
  ) {
    return json(400, { ok: false, error: 'invalid subscription' });
  }
  const prefs = body.prefs && typeof body.prefs === 'object' ? body.prefs : {};
  const store = blobs.getStore(STORE_NAME);
  const now = new Date().toISOString();
  let existing = null;
  try {
    existing = await store.get(keyFor(sub.endpoint), { type: 'json' });
  } catch (e) {
    existing = null;
  }
  await store.setJSON(keyFor(sub.endpoint), {
    subscription: sub,
    prefs: prefs,
    createdAt: (existing && existing.createdAt) || now,
    updatedAt: now,
  });
  return json(200, { ok: true });
}

async function handleDelete(body) {
  const endpoint = body && body.endpoint;
  if (typeof endpoint !== 'string' || !endpoint) {
    return json(400, { ok: false, error: 'endpoint required' });
  }
  const store = blobs.getStore(STORE_NAME);
  await store.delete(keyFor(endpoint));
  return json(200, { ok: true });
}

exports.handler = async function (event) {
  try {
    if (event.httpMethod === 'POST') {
      return await handlePost(JSON.parse(event.body || '{}'));
    }
    if (event.httpMethod === 'DELETE') {
      return await handleDelete(JSON.parse(event.body || '{}'));
    }
    return json(405, { ok: false, error: 'method not allowed' });
  } catch (err) {
    return json(500, { ok: false, error: 'server error' });
  }
};

// Test hooks (harmless in production): let a local harness stub the store.
exports._internals = { keyFor: keyFor, STORE_NAME: STORE_NAME };
