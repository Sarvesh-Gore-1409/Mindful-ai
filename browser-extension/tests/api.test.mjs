import assert from 'node:assert/strict';
import test from 'node:test';
import { activityTransport, checkDetoxReminder, readActivityPreferences, updateActivityCategories, updateActivityPreferences } from '../dist/api.js';

test('sends scoped batches, consent and categories through the Step 11 activity APIs', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  const id = '287dad87-5133-48e6-86cf-2ca1e902d372';
  globalThis.fetch = async (url, options) => {
    calls.push({ url: new URL(url), options });
    const path = new URL(url).pathname;
    const data = path.endsWith('/sync')
      ? { acceptedEventIds: [id], duplicateEventIds: [], discardedEventIds: [] }
      : path.endsWith('/consent')
        ? { consentGranted: true, trackingPaused: false, excludedDomains: ['private.example.org'],
          revision: 3, allowedSince: '2026-12-08T12:00:00Z' }
        : null;
    return new Response(JSON.stringify({ success: true, data }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const token = 'A'.repeat(43);
    const receipt = await activityTransport(token)({ events: [{ eventId: id, domain: 'learn.example.org',
      category: 'educational', startedAt: '2026-12-08T12:00:00Z', endedAt: '2026-12-08T12:00:10Z',
      activeMilliseconds: 10_000 }] });
    assert.deepEqual(receipt.acceptedEventIds, [id]);
    const updated = await updateActivityPreferences(token, { consentGranted: true, trackingPaused: false,
      excludedDomains: [], revision: 2 });
    assert.equal(updated.revision, 3);
    assert.deepEqual((await readActivityPreferences(token)).excludedDomains, ['private.example.org']);
    await updateActivityCategories(token, { 'learn.example.org': 'educational' });
    assert.equal(calls[0].url.pathname, '/api/v1/activity/sync');
    assert.equal(calls[0].options.headers.get('Authorization'), 'Bearer ' + token);
    assert.equal(calls[1].url.pathname, '/api/v1/activity/consent');
    assert.equal(JSON.parse(calls[1].options.body).revision, 2);
    assert.equal(calls[2].options.method, 'GET');
    assert.equal(calls[3].url.pathname, '/api/v1/activity/extension-categories');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('sends only normalized domain and category for reminders and validates the reply', async () => {
  const realFetch = globalThis.fetch;
  const token = 'A'.repeat(43);
  let calls = 0;
  let data = { reason: 'study' };
  globalThis.fetch = async (url, options) => {
    calls += 1;
    assert.equal(new URL(url).pathname, '/api/v1/detox/extension/check');
    assert.equal(options.headers.get('Authorization'), 'Bearer ' + token);
    assert.equal(options.credentials, 'omit');
    assert.deepEqual(JSON.parse(options.body), { domain: 'youtube.com', category: 'entertainment' });
    return new Response(JSON.stringify({ success: true, data }));
  };
  try {
    assert.equal(await checkDetoxReminder(token, 'https://youtube.com/search?private=1', 'entertainment'), null);
    assert.equal(calls, 0);
    assert.equal(await checkDetoxReminder(token, 'youtube.com', 'entertainment'), 'study');
    data = {};
    assert.equal(await checkDetoxReminder(token, 'youtube.com', 'entertainment'), null);
    data = { reason: 'unexpected' };
    await assert.rejects(checkDetoxReminder(token, 'youtube.com', 'entertainment'), /invalid reminder/);
  } finally {
    globalThis.fetch = realFetch;
  }
});
