import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyState } from '../dist/activity.js';

const on = () => {
  const listeners = [];
  return { addListener: (listener) => listeners.push(listener), emit: (...args) => listeners.map((fn) => fn(...args)) };
};
const storage = (data) => ({
  get: async (key) => ({ [key]: structuredClone(data[key]) }),
  set: async (values) => { Object.assign(data, structuredClone(values)); },
  setAccessLevel: async () => {},
});

test('worker tracks only eligible foreground activity and delivers reminders with separate opt-in', async () => {
  const realNow = Date.now;
  const realFetch = globalThis.fetch;
  let now = realNow();
  Date.now = () => now;
  let focused = true;
  let idle = 'active';
  let queries = 0;
  let url = 'https://github.com/account/private?q=marker';
  let reminderPermission = false;
  let releaseReminder;
  let serverPreferences = { consentGranted: false, trackingPaused: true, excludedDomains: [], revision: 0, allowedSince: null };
  let offline = false;
  let conflict = false;
  let consentBarrier;
  let syncs = 0;
  const reminderChecks = [];
  const notifications = new Map();
  const openedTabs = [];
  const key = 'mindfulstep-extension';
  const local = { [key]: { ...emptyState(now), connection: {
    token: 'fixture-only', scope: 'activity:sync', expiresAt: new Date(now + 60_000_000).toISOString(),
  } } };
  const alarms = new Map();
  const base = 'chrome-extension://fixture/';
  globalThis.chrome = {
    runtime: { id: 'fixture', getURL: (path) => base + path, onInstalled: on(), onStartup: on(), onMessage: on() },
    storage: { local: storage(local), session: storage({}) },
    tabs: {
      onActivated: on(), onRemoved: on(), onUpdated: on(),
      create: async ({ url }) => openedTabs.push(url),
      query: async (options) => {
        assert.deepEqual(options, { active: true, windowId: 5 });
        queries += 1;
        return [{ url }];
      },
    },
    windows: { WINDOW_ID_NONE: -1, onFocusChanged: on(),
      getLastFocused: async () => ({ id: 5, focused, type: 'normal' }) },
    idle: { setDetectionInterval() {}, onStateChanged: on(), queryState: async () => idle },
    alarms: { onAlarm: on(), get: async (key) => alarms.get(key),
      create: async (key) => alarms.set(key, { name: key }), clear: async (key) => alarms.delete(key) },
    permissions: { contains: async ({ permissions }) => permissions.includes('notifications') ? reminderPermission : true, onRemoved: on() },
    notifications: {
      getPermissionLevel: async () => reminderPermission ? 'granted' : 'denied',
      create: async (id, value) => notifications.set(id, value), clear: async (id) => notifications.delete(id), onClicked: on(),
    },
  };
  const response = (data) => new Response(JSON.stringify({ success: true, data }));
  globalThis.fetch = async (endpoint, options) => {
    if (offline) throw new Error('Simulated network outage');
    if (endpoint.endsWith('/activity/consent')) {
      if (options.method === 'GET' && consentBarrier) await consentBarrier();
      if (options.method === 'PATCH') {
        if (conflict) {
          conflict = false;
          serverPreferences = { ...serverPreferences, consentGranted: false, trackingPaused: true, allowedSince: null,
            revision: serverPreferences.revision + 1 };
        }
        const input = JSON.parse(options.body);
        if (input.revision !== serverPreferences.revision) return new Response(null, { status: 409 });
        const starting = input.consentGranted && !input.trackingPaused
          && (!serverPreferences.consentGranted || serverPreferences.trackingPaused);
        serverPreferences = { ...input, revision: input.revision + 1,
          allowedSince: !input.consentGranted ? null : starting ? new Date(now).toISOString() : serverPreferences.allowedSince };
      }
      return response(serverPreferences);
    }
    if (endpoint.endsWith('/activity/sync')) {
      syncs++;
      return response({ acceptedEventIds: [], duplicateEventIds: [], discardedEventIds: [] });
    }
    if (endpoint.endsWith('/detox/extension/check')) {
      reminderChecks.push(JSON.parse(options.body));
      return new Promise((resolve) => { releaseReminder = () => resolve(response({ reason: 'study' })); });
    }
    return response(null);
  };
  const message = (type, value, extras = {}) => new Promise((resolve) => {
    chrome.runtime.onMessage.emit({ type, value, ...extras }, { id: 'fixture', url: base + 'settings.html' }, resolve);
  });
  const settle = () => new Promise(setImmediate);
  try {
    await import('../dist/background.js');
    chrome.tabs.onActivated.emit();
    assert.equal((await message('state')).state.tracking, false);
    assert.equal(queries, 0);
    await message('consent', true);
    assert.equal(queries, 1);
    now += 5000;
    idle = 'idle';
    chrome.idle.onStateChanged.emit('idle');
    await message('state');
    assert.equal(local[key].pending[0].activeMilliseconds, 5000);

    now += 10_000;
    chrome.alarms.onAlarm.emit({ name: 'mindfulstep-activity' });
    await message('state');
    assert.equal(queries, 1);
    focused = false;
    idle = 'active';
    chrome.windows.onFocusChanged.emit(-1);
    await message('state');
    assert.equal(local[key].cursor, undefined);
    assert.equal(local[key].pending.length, 1);

    focused = true;
    chrome.windows.onFocusChanged.emit(5);
    await message('state');
    now += 5000;
    chrome.tabs.onActivated.emit();
    await message('state');
    await message('pause', true);
    assert.equal(local[key].pending.length, 2);
    now += 20_000;
    const beforePause = queries;
    chrome.tabs.onUpdated.emit(7, { url: 'https://inactive.example/sensitive?unused=true' });
    await message('state');
    assert.equal(queries, beforePause);

    await message('category', 'educational', { domain: 'github.com' });
    await message('pause', false);
    assert.equal((await message('state')).state.category, 'educational');
    await message('exclusions', ['github.com']);
    assert.equal(local[key].pending.length, 0);
    assert.equal(local[key].cursor, undefined);
    url = 'https://khanacademy.org/watched?q=another-secret';
    chrome.tabs.onActivated.emit();
    await message('state');
    now += 1000;
    chrome.tabs.onActivated.emit();
    await message('state');
    await message('pause', true);
    assert.equal(local[key].pending[0].domain, 'khanacademy.org');
    assert.doesNotMatch(JSON.stringify(local[key].pending), /another-secret|watched|https/);
    await message('consent', false);
    assert.equal(local[key].pending.length, 0);
    assert.equal(local[key].today.tracked, 0);

    assert.equal((await message('reminders', true)).ok, false);
    url = 'https://youtube.com/watch?v=sensitive';
    await message('consent', true);
    await settle();
    assert.equal(reminderChecks.length, 0);
    assert.equal((await message('reminders', true)).ok, false);

    reminderPermission = true;
    await message('reminders', true);
    await settle();
    assert.deepEqual(reminderChecks, [{ domain: 'youtube.com', category: 'entertainment' }]);
    await message('pause', true);
    releaseReminder();
    await settle();
    assert.equal(notifications.size, 0);

    now += 30_000;
    await message('pause', false);
    await settle();
    assert.equal(reminderChecks.length, 2);
    releaseReminder();
    await settle();
    const notificationId = 'mindfulstep-detox-study';
    assert.ok(notifications.get(notificationId));
    assert.doesNotMatch(notifications.get(notificationId).message, /youtube|sensitive/);
    chrome.notifications.onClicked.emit(notificationId);
    await settle();
    assert.deepEqual(openedTabs, [base + 'reminder.html?reason=study']);
    chrome.tabs.onActivated.emit();
    await settle();
    assert.equal(reminderChecks.length, 2);

    now += 30_000;
    await message('exclusions', ['youtube.com']);
    await settle();
    assert.equal(reminderChecks.length, 2);

    offline = true;
    await message('exclusions', ['youtube.com', 'private.example']);
    assert.deepEqual(local[key].prefs.exclusions, ['youtube.com', 'private.example']);
    offline = false;
    serverPreferences.excludedDomains.push('dashboard.example');
    serverPreferences.revision++;
    chrome.alarms.onAlarm.emit({ name: 'mindfulstep-connection' });
    await settle();
    assert.deepEqual(serverPreferences.excludedDomains.sort(), ['dashboard.example', 'private.example', 'youtube.com']);
    assert.deepEqual(local[key].prefs.exclusions.toSorted(), ['dashboard.example', 'private.example', 'youtube.com']);

    url = 'https://github.com/private';
    chrome.tabs.onActivated.emit();
    await message('state');
    assert.equal(local[key].cursor.domain, 'github.com');
    now += 5000;
    const beforeOutage = queries;
    offline = true;
    chrome.alarms.onAlarm.emit({ name: 'mindfulstep-activity' });
    assert.equal((await message('state')).state.tracking, false);
    assert.equal(queries, beforeOutage);
    assert.equal(local[key].cursor, undefined);

    offline = false;
    now += 5000;
    chrome.tabs.onActivated.emit();
    await message('state');
    now += 5000;
    chrome.tabs.onActivated.emit();
    await message('state');
    assert.equal(local[key].pending.at(-1).activeMilliseconds, 5000);

    // A newer focus event can arrive while the first boundary is checking consent.
    let releaseConsent;
    let reachedConsent;
    const waitingForConsent = new Promise((resolve) => { reachedConsent = resolve; });
    const blockedConsent = new Promise((resolve) => { releaseConsent = resolve; });
    consentBarrier = () => {
      reachedConsent();
      return blockedConsent;
    };
    const beforeBurst = local[key].pending.length;
    now += 4000;
    chrome.tabs.onActivated.emit();
    await waitingForConsent;
    now += 300;
    focused = false;
    chrome.windows.onFocusChanged.emit(-1);
    consentBarrier = undefined;
    releaseConsent();
    await settle();
    assert.equal(local[key].pending.length, beforeBurst + 1);
    assert.equal(local[key].pending.at(-1).activeMilliseconds, 4000);
    assert.equal(local[key].cursor, undefined);
    focused = true;

    // A revision conflict from dashboard withdrawal cannot be replayed as a grant.
    await message('pause', true);
    conflict = true;
    assert.equal((await message('pause', false)).ok, false);
    const revokedAt = queries;
    const syncedBefore = syncs;
    chrome.alarms.onAlarm.emit({ name: 'mindfulstep-connection' });
    await settle();
    assert.equal((await message('state')).state.prefs.consent, false);
    assert.equal(local[key].pending.length, 0);
    assert.equal(queries, revokedAt);
    assert.equal(syncs, syncedBefore);
    assert.equal(serverPreferences.consentGranted, false);

    // An offline revocation halts observation and retries as a revocation when online.
    await message('consent', true);
    offline = true;
    assert.equal((await message('consent', false)).ok, true);
    assert.equal(local[key].pendingOptOut, 'disable');
    assert.equal(serverPreferences.consentGranted, true);
    offline = false;
    chrome.alarms.onAlarm.emit({ name: 'mindfulstep-connection' });
    await settle();
    assert.equal(serverPreferences.consentGranted, false);
    assert.equal(local[key].pendingOptOut, undefined);
  } finally {
    Date.now = realNow;
    globalThis.fetch = realFetch;
    delete globalThis.chrome;
  }
}
);
