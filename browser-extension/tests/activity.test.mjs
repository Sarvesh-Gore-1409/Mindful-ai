import assert from 'node:assert/strict';
import test from 'node:test';
import { categorize, checkpoint, emptyState, normalizeDomain, urlDomain } from '../dist/activity.js';
import { appliedReceipt, backedOff, batchFor } from '../dist/activity-sync.js';

const time = new Date(2026, 11, 8, 10).getTime();
const initial = () => ({ ...emptyState(time), connection: { token: 'test-only', scope: 'activity:sync',
  expiresAt: new Date(time + 86_400_000).toISOString() } });
const enabled = () => {
  const state = initial();
  return { ...state, prefs: { ...state.prefs, consent: true, paused: false } };
};
let id = 0;
const eventId = () => 'event-' + ++id;

test('keeps only a public-format hostname and never keeps URL paths or queries', () => {
  assert.equal(urlDomain('https://user:pass@learn.example.com:8443/private?q=secret#hidden'), 'learn.example.com');
  for (const value of ['chrome://settings/', 'file:///C:/test.htm', 'http://localhost', 'http://127.0.0.1', 'http://router.internal']) {
    assert.equal(urlDomain(value), undefined, value);
  }
  assert.equal(normalizeDomain('https://example.com'), undefined);
});

test('requires independent consent and records no data while paused', () => {
  let state = checkpoint(initial(), time, 'github.com', 'session', eventId);
  assert.equal(state.cursor, undefined);
  assert.equal(state.pending.length, 0);
  state = checkpoint(enabled(), time, 'github.com', 'session', eventId);
  state = { ...state, prefs: { ...state.prefs, paused: true } };
  state = checkpoint(state, time + 5000, 'github.com', 'session', eventId);
  assert.equal(state.cursor, undefined);
  assert.equal(state.pending.length, 0);
});

test('records nonoverlapping foreground intervals and closes on focus or idle loss', () => {
  const run = 'session';
  let state = checkpoint(enabled(), time, 'khanacademy.org', run, eventId);
  state = checkpoint(state, time + 4000, 'youtube.com', run, eventId);
  state = checkpoint(state, time + 10_000, undefined, run, eventId);
  state = checkpoint(state, time + 20_000, undefined, run, eventId);
  assert.deepEqual(state.pending.map((event) => [event.domain, event.activeMilliseconds]),
    [['khanacademy.org', 4000], ['youtube.com', 6000]]);
  assert.deepEqual([state.today.tracked, state.today.productive, state.today.recreational], [10000, 4000, 6000]);
  assert.equal(state.pending[1].startedAt, state.pending[0].endedAt);
  assert.notEqual(state.pending[0].eventId, state.pending[1].eventId);
  assert.deepEqual(Object.keys(state.pending[0]).sort(),
    ['activeMilliseconds', 'category', 'domain', 'endedAt', 'eventId', 'startedAt']);
});

test('preserves a short worker restart interval within the same browser session and drops shutdown gaps', () => {
  let state = checkpoint(enabled(), time, 'github.com', 'browser-first', eventId);
  state = checkpoint(JSON.parse(JSON.stringify(state)), time + 30_000, 'github.com', 'browser-first', eventId);
  state = checkpoint(state, time + 100_000, 'github.com', 'browser-first', eventId);
  state = checkpoint(state, time + 104_000, 'github.com', 'browser-restarted', eventId);
  state = checkpoint(state, time + 108_000, 'github.com', 'browser-restarted', eventId);
  assert.deepEqual(state.pending.map((event) => event.activeMilliseconds), [30_000, 4000]);
});

test('applies category overrides and exclusions to exact domains and subdomains', () => {
  assert.equal(categorize('studio.youtube.com', { 'youtube.com': 'educational', 'studio.youtube.com': 'productive' }), 'productive');
  assert.equal(categorize('notyoutube.com', { 'youtube.com': 'educational' }), 'other');
  let state = enabled();
  state.prefs.exclusions = ['example.com'];
  state = checkpoint(state, time, 'private.example.com', 'run', eventId);
  assert.equal(state.cursor, undefined);
  state = checkpoint(state, time + 1000, 'notexample.com', 'run', eventId);
  state = checkpoint(state, time + 3000, undefined, 'run', eventId);
  assert.equal(state.pending[0].domain, 'notexample.com');
});

test('counts only the current local day portion of an interval across midnight', () => {
  const midnight = new Date(2026, 11, 9).getTime();
  let state = checkpoint(enabled(), midnight - 4000, 'github.com', 'run', eventId);
  state = checkpoint(state, midnight + 6000, 'github.com', 'run', eventId);
  assert.equal(state.today.tracked, 6000);
  assert.equal(state.pending[0].activeMilliseconds, 10000);
});

test('preserves stable buffered IDs offline and removes only acknowledged or duplicate IDs', () => {
  let state = checkpoint(enabled(), time, 'github.com', 'run', eventId);
  state = checkpoint(state, time + 4000, 'github.com', 'run', eventId);
  state = checkpoint(state, time + 8000, undefined, 'run', eventId);
  const batch = batchFor(state, time + 8000);
  assert.equal(batch.events.length, 2);
  state = backedOff(state, time + 8000);
  assert.equal(batchFor(state, time + 9000), undefined);
  const after = batchFor(state, state.retry.nextAt);
  assert.deepEqual(after, batch);
  state = appliedReceipt(state, batch, { acceptedEventIds: [batch.events[0].eventId], duplicateEventIds: [batch.events[1].eventId] }, time + 80_000);
  assert.deepEqual(state.pending, []);
});

test('keeps buffered activity local while monitoring is paused', () => {
  let state = checkpoint(enabled(), time, 'github.com', 'run', eventId);
  state = checkpoint(state, time + 4000, undefined, 'run', eventId);
  state = { ...state, prefs: { ...state.prefs, paused: true } };
  assert.equal(batchFor(state, time + 5000), undefined);
  assert.equal(state.pending.length, 1);
});

test('ignores unsubmitted receipt IDs and retains unacknowledged events', () => {
  let state = checkpoint(enabled(), time, 'github.com', 'run', eventId);
  state = checkpoint(state, time + 4000, 'github.com', 'run', eventId);
  const batch = batchFor(state, time + 4000);
  state = checkpoint(state, time + 8000, undefined, 'run', eventId);
  const next = appliedReceipt(state, batch, { acceptedEventIds: [state.pending[1].eventId], duplicateEventIds: [] }, time + 8000);
  assert.equal(next.pending.length, 2);
  assert.ok(next.retry.nextAt > time + 8000);
});
