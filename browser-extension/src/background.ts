import { categories, checkpoint, emptyState, emptyTotals, excluded, normalizeDomain, retainedEvents, tracking, urlDomain,
  type Category, type State } from './activity.js';
import { activityTransport, approvalPage, checkDetoxReminder, dashboard, exchange, ExtensionApiError, newVerifier,
  readActivityPreferences, revoke, secretPattern, updateActivityCategories, updateActivityPreferences,
  type ServerConsent } from './api.js';
import { appliedReceipt, backedOff, batchFor } from './activity-sync.js';
import { prepareStorage, readState, writeState } from './storage.js';

const idleAfter = 60;
const heartbeat = 'mindfulstep-activity';
const maintenance = 'mindfulstep-connection';
const tabAccess = { permissions: ['tabs'] };
const notificationAccess = { permissions: ['notifications'] };
const notificationIds = { study: 'mindfulstep-detox-study', limit: 'mindfulstep-detox-limit' } as const;
const ready = prepareStorage();
let serial: Promise<unknown> = Promise.resolve();
let maintaining = false;
let checkingReminder = false;
let lastReminderCheck: { domain: string; at: number } | undefined;
let listeningForReminders = false;
let localOptOut = false;
let optOutRevision = 0;
let latestObservation: { at: number; stopped: boolean } | undefined;
let observationQueued = false;

function blockLocalActivity() {
  localOptOut = true;
  optOutRevision++;
}

function enqueue<T>(work: (run: string) => Promise<T>): Promise<T> {
  const operation = serial.then(async () => work(await ready));
  serial = operation.catch(() => undefined);
  return operation;
}

async function arrange(state: State) {
  if (state.connection && state.prefs.consent) {
    if (!(await chrome.alarms.get(heartbeat))) await chrome.alarms.create(heartbeat, { periodInMinutes: 0.5 });
  } else await chrome.alarms.clear(heartbeat);
  if (state.connection) {
    if (!(await chrome.alarms.get(maintenance))) await chrome.alarms.create(maintenance, { periodInMinutes: 2 });
  } else await chrome.alarms.clear(maintenance);
}

async function activeDomain() {
  if (!(await chrome.permissions.contains(tabAccess)) || await chrome.idle.queryState(idleAfter) !== 'active') return undefined;
  try {
    const window = await chrome.windows.getLastFocused();
    if (!window.focused || window.id === undefined || window.incognito || window.type !== 'normal') return undefined;
    const [tab] = await chrome.tabs.query({ active: true, windowId: window.id });
    return tab?.incognito ? undefined : urlDomain(tab?.url);
  } catch {
    return undefined;
  }
}

function listenForReminders() {
  const notifications = chrome.notifications;
  if (!notifications || listeningForReminders) return;
  listeningForReminders = true;
  notifications.onClicked.addListener((id) => {
    const reason = id === notificationIds.study ? 'study' : id === notificationIds.limit ? 'limit' : undefined;
    if (!reason) return;
    void enqueue(async () => {
      const { state } = await confirmConsent(await readState());
      await notifications.clear(id);
      if (!localOptOut && tracking(state, Date.now()) && state.prefs.reminders) {
        await chrome.tabs.create({ url: chrome.runtime.getURL('reminder.html') + '?reason=' + reason });
      }
    }).catch(() => undefined);
  });
}

async function clearReminders() {
  const notifications = chrome.notifications;
  if (notifications) await Promise.allSettled(Object.values(notificationIds).map((id) => notifications.clear(id)));
}

async function canCheckReminder(token: string, cursor: NonNullable<State['cursor']>) {
  const state = await readState();
  if (localOptOut || state.connection?.token !== token || !tracking(state, Date.now())) return false;
  const { state: current } = await confirmConsent(state);
  return !localOptOut && current.connection?.token === token && tracking(current, Date.now()) && current.prefs.reminders
    && current.cursor?.domain === cursor.domain && current.cursor.category === cursor.category
    && !excluded(cursor.domain, current.prefs.exclusions) && await activeDomain() === cursor.domain;
}

async function maybeCheckReminder(state: State, afterSync = false) {
  const notifications = chrome.notifications;
  const cursor = state.cursor;
  const token = state.connection?.token;
  const now = Date.now();
  if (localOptOut || !notifications || !state.prefs.reminders || !cursor || !token || !tracking(state, now)
      || excluded(cursor.domain, state.prefs.exclusions) || checkingReminder) return;
  const elapsed = lastReminderCheck ? now - lastReminderCheck.at : Number.POSITIVE_INFINITY;
  if (elapsed >= 0 && (elapsed < 5_000 || (!afterSync && lastReminderCheck?.domain === cursor.domain && elapsed < 30_000))) return;
  checkingReminder = true;
  try {
    if (!(await chrome.permissions.contains(notificationAccess)) || await notifications.getPermissionLevel() !== 'granted') return;
    if (!(await enqueue(() => canCheckReminder(token, cursor)))) return;
    lastReminderCheck = { domain: cursor.domain, at: now };
    const reason = await checkDetoxReminder(token, cursor.domain, cursor.category);
    if (!reason) return;
    await enqueue(async () => {
      if (!(await canCheckReminder(token, cursor))) return;
      await notifications.create(notificationIds[reason], {
        type: 'basic', iconUrl: chrome.runtime.getURL('mochi-notification.png'), title: 'A moment with Mochi',
        message: reason === 'study' ? 'A study session is scheduled now. Open Mochi for your options.'
          : 'You reached your recreational browsing target. Open Mochi for your options.',
      });
    });
  } catch {
    // Tracking and sync continue if the service or notifications are unavailable.
  } finally {
    checkingReminder = false;
  }
}

async function observe(run: string, now: number, stopped = false, superseded = () => false) {
  const state = await readState();
  if (state.connection && !(Date.parse(state.connection.expiresAt) > now)) {
    const cleared = disconnectLocal(state);
    await writeState(cleared);
    await arrange(cleared);
    await clearReminders();
    return;
  }
  if (localOptOut || !state.prefs.consent || state.prefs.paused) return;
  const { state: current } = await confirmConsent(state);
  if (localOptOut || !tracking(current, Date.now())) return;
  const domain = !stopped && !superseded() ? await activeDomain() : undefined;
  if (localOptOut) {
    await writeState({ ...current, cursor: undefined });
    return;
  }
  // Close the existing interval at the first boundary, even if a newer tab or focus event arrived.
  const next = checkpoint(current, now, superseded() ? undefined : domain, run);
  if (next.cursor) next.cursor.from = Math.max(now, Date.now());
  await writeState(next);
  void maybeCheckReminder(next);
}

function scheduleObservation(stopped = false) {
  latestObservation = { at: Date.now(), stopped };
  queueObservation();
}

function queueObservation() {
  if (observationQueued) return;
  observationQueued = true;
  void enqueue(async (run) => {
    const request = latestObservation;
    latestObservation = undefined;
    if (request) await observe(run, request.at, request.stopped, () => Boolean(latestObservation));
  }).catch(() => undefined).finally(() => {
    observationQueued = false;
    if (latestObservation) queueObservation();
  });
}

function disconnectLocal(state: State): State {
  return { ...emptyState(), prefs: { ...state.prefs, consent: false, paused: true, reminders: false } };
}

function disconnectConsent(state: State, now: number): State {
  return { ...state, prefs: { ...state.prefs, consent: false, paused: true, reminders: false }, cursor: undefined,
    pending: [], today: emptyTotals(now), retry: { attempts: 0, nextAt: 0 } };
}

function mergeExclusions(state: State, remote: ServerConsent) {
  const edit = state.pendingExclusions;
  if (!edit) return remote.excludedDomains;
  return [...new Set([
    ...remote.excludedDomains.filter((domain) => !edit.before.includes(domain) || edit.after.includes(domain)),
    ...edit.after.filter((domain) => !edit.before.includes(domain)),
  ])];
}

function reconcileConsent(state: State, remote: ServerConsent, explicit = false): State {
  const prior = state.serverConsent;
  const windowChanged = Boolean(prior && prior.allowedSince !== remote.allowedSince);
  const deletedThrough = remote.deletedThrough === null ? -Infinity : Date.parse(remote.deletedThrough);
  const historyDeleted = remote.deletedThrough !== null && prior?.deletedThrough !== remote.deletedThrough;
  // An unexplained new window might mean another client withdrew and re-enabled consent.
  const uncertainRestart = windowChanged && !remote.trackingPaused
    && (!prior?.paused || remote.revision !== prior.revision + 1);
  const next = !remote.consentGranted || (uncertainRestart && !explicit)
    ? disconnectConsent(state, Date.now()) : state;
  const exclusions = [...new Set([...remote.excludedDomains, ...(next.pendingExclusions?.after ?? [])])];
  const floor = remote.allowedSince === null ? -Infinity : Date.parse(remote.allowedSince);
  return {
    ...next,
    prefs: { ...next.prefs, exclusions },
    serverConsent: { revision: remote.revision, allowedSince: remote.allowedSince,
      deletedThrough: remote.deletedThrough, paused: remote.trackingPaused },
    pendingOptOut: !remote.consentGranted || (next.pendingOptOut === 'pause' && remote.trackingPaused)
      ? undefined : next.pendingOptOut,
    consentUnreachable: false,
    today: historyDeleted ? emptyTotals(Date.now()) : next.today,
    cursor: remote.trackingPaused || windowChanged || (next.cursor
        && (next.cursor.from <= deletedThrough || excluded(next.cursor.domain, exclusions)))
      ? undefined : next.cursor,
    pending: next.pending.filter((event) => {
      const start = Date.parse(event.startedAt);
      return start >= floor && start > deletedThrough && !excluded(event.domain, exclusions);
    }),
  };
}

async function saveConsent(state: State) {
  await writeState(state);
  await arrange(state);
  if (!tracking(state, Date.now())) await clearReminders();
}

async function confirmConsent(current: State) {
  const token = current.connection?.token;
  if (!token) return { state: current };
  let remote: ServerConsent;
  try {
    remote = await readActivityPreferences(token);
  } catch (error) {
    const state = error instanceof ExtensionApiError && error.status === 401
      ? disconnectLocal(current) : { ...current, cursor: undefined, consentUnreachable: true };
    await saveConsent(state);
    return { state };
  }
  const state = reconcileConsent(current, remote);
  await saveConsent(state);
  return { state, remote };
}

async function publishSaferPreferences(state: State, remote: ServerConsent) {
  const token = state.connection?.token;
  if (!token || (!state.pendingOptOut && !state.pendingExclusions)) return state;
  const consentGranted = remote.consentGranted && state.pendingOptOut !== 'disable';
  const trackingPaused = !consentGranted || remote.trackingPaused || state.pendingOptOut === 'pause';
  const excludedDomains = mergeExclusions(state, remote);
  if (excludedDomains.length > 50) return state;
  try {
    const applied = await updateActivityPreferences(token, { consentGranted, trackingPaused, excludedDomains,
      revision: remote.revision });
    const next = reconcileConsent({ ...state, pendingOptOut: undefined, pendingExclusions: undefined }, applied);
    await saveConsent(next);
    return next;
  } catch {
    // Keep local restrictions and retry against a fresh revision. Never retry an opt-in.
    return state;
  }
}

async function publishOptOut(state: State) {
  const confirmed = await confirmConsent(state);
  return confirmed.remote ? publishSaferPreferences(confirmed.state, confirmed.remote) : confirmed.state;
}

async function enableMonitoring(state: State, resume: boolean) {
  const token = state.connection?.token;
  if (!token || !publicState(state).connected || !(await chrome.permissions.contains(tabAccess))) {
    throw new Error('Connect your account and allow tab access first.');
  }
  const requestRevision = optOutRevision;
  const confirmed = await confirmConsent(state);
  if (!confirmed.remote || !confirmed.state.connection) {
    throw new Error('Monitoring could not be confirmed with MindfulStep. Check the connection and retry.');
  }
  if (resume && !confirmed.state.prefs.consent) throw new Error('Enable monitoring in Privacy settings first.');
  if (requestRevision !== optOutRevision) return;
  const applied = await updateActivityPreferences(token, { consentGranted: true, trackingPaused: false,
    excludedDomains: confirmed.remote.excludedDomains, revision: confirmed.remote.revision });
  if (requestRevision !== optOutRevision) return;
  if (!applied.consentGranted || applied.trackingPaused) throw new Error('Monitoring remains paused. Review your privacy settings.');
  const next = reconcileConsent({ ...confirmed.state, pendingOptOut: undefined,
    prefs: { ...confirmed.state.prefs, consent: true, paused: false } }, applied, true);
  await saveConsent(next);
  if (requestRevision === optOutRevision) localOptOut = false;
}

async function maintain() {
  if (maintaining) return;
  maintaining = true;
  try {
    const candidate = await enqueue(async () => {
      let state = await readState();
      const now = Date.now();
      if (state.connection && !(Date.parse(state.connection.expiresAt) > now)) {
        await saveConsent(disconnectLocal(state));
        return;
      }
      const pending = retainedEvents(state, now);
      state = { ...state, pending };
      const confirmed = await confirmConsent(state);
      if (!confirmed.remote) return;
      const current = await publishSaferPreferences(confirmed.state, confirmed.remote);
      const token = current.connection?.token;
      if (!token || localOptOut || !tracking(current, Date.now())) return;
      const batch = batchFor(current, Date.now());
      if (batch) return { token, batch };
    });
    if (!candidate || localOptOut) return;
    const { token, batch } = candidate;
    const receipt = await activityTransport(token)(batch).catch(() => undefined);
    const synced = await enqueue(async () => {
      const current = await readState();
      if (current.connection?.token !== token || !current.prefs.consent) return;
      const next = receipt ? appliedReceipt(current, batch, receipt, Date.now()) : backedOff(current, Date.now());
      await writeState(next);
      return receipt ? next : undefined;
    });
    if (synced) void maybeCheckReminder(synced, true);
  } finally {
    maintaining = false;
  }
}

async function initialize() {
  chrome.idle.setDetectionInterval(idleAfter);
  await enqueue(async (run) => {
    const state = await readState();
    await arrange(state);
    await observe(run, Date.now());
  });
}

listenForReminders();
chrome.runtime.onInstalled.addListener(() => { void initialize().catch(() => undefined); });
chrome.runtime.onStartup.addListener(() => { void initialize().then(maintain).catch(() => undefined); });
chrome.tabs.onActivated.addListener(() => scheduleObservation());
chrome.tabs.onRemoved.addListener(() => scheduleObservation());
chrome.tabs.onUpdated.addListener((_id, changes) => {
  if (Object.hasOwn(changes, 'url')) scheduleObservation();
});
chrome.windows.onFocusChanged.addListener((id) => scheduleObservation(id === chrome.windows.WINDOW_ID_NONE));
chrome.idle.onStateChanged.addListener((state) => scheduleObservation(state !== 'active'));
chrome.permissions.onRemoved.addListener((item) => {
  if (!item.permissions?.includes('tabs')) return;
  blockLocalActivity();
  void enqueue(async () => {
    const state = await readState();
    if (await chrome.permissions.contains(tabAccess)) return;
    const next = disconnectConsent(state, Date.now());
    await writeState(next);
    await arrange(next);
    await clearReminders();
  }).catch(() => undefined);
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === heartbeat) scheduleObservation();
  if (alarm.name === maintenance) void maintain().catch(() => undefined);
});

function publicState(state: State) {
  const now = Date.now();
  const today = emptyTotals(now);
  return {
    connected: Boolean(state.connection && Date.parse(state.connection.expiresAt) > now),
    pairing: Boolean(state.pairing && state.pairing.expires > now),
    tracking: !localOptOut && tracking(state, now), prefs: state.prefs,
    category: !localOptOut && tracking(state, now) ? state.cursor?.category : undefined,
    today: today.day === state.today.day ? state.today : today,
    buffered: state.pending.length,
  };
}

async function command(message: Record<string, unknown>) {
  if (message.type === 'finish-link') {
    const code = typeof message.value === 'string' ? message.value.trim() : '';
    if (!secretPattern.test(code)) throw new Error('Paste the full pairing code from MindfulStep.');
    const pairing = await enqueue(async () => (await readState()).pairing);
    if (!pairing || pairing.expires <= Date.now()) throw new Error('Start a new connection to get another code.');
    const connection = await exchange(code, pairing.verifier);
    const accepted = await enqueue(async () => {
      const current = await readState();
      if (current.pairing?.verifier !== pairing.verifier) return false;
      const next = { ...disconnectLocal(current), connection };
      await writeState(next);
      await arrange(next);
      return true;
    });
    if (!accepted) {
      await revoke(connection.token).catch(() => undefined);
      throw new Error('The connection changed. Start pairing again.');
    }
    return {};
  }
  if (message.type === 'disconnect') {
    const token = await enqueue(async () => {
      const current = await readState();
      const next = disconnectLocal(current);
      await writeState(next);
      await arrange(next);
      await clearReminders();
      return current.connection?.token;
    });
    if (token) {
      try {
        await revoke(token);
      } catch {
        return { notice: 'Disconnected locally. Revoke the server connection from the dashboard when online.' };
      }
    }
    return {};
  }
  return enqueue(async (run) => {
    const state = await readState();
    const now = Date.now();
    switch (message.type) {
      case 'state':
        return { state: publicState(state) };
      case 'start-link': {
        if (publicState(state).connected) throw new Error('Disconnect the current account before linking another.');
        const verifier = newVerifier();
        await writeState({ ...disconnectLocal(state), pairing: { verifier, expires: now + 5 * 60_000 } });
        await chrome.tabs.create({ url: await approvalPage(verifier) });
        return {};
      }
      case 'consent': {
        const enabled = message.value === true;
        if (enabled) {
          await enableMonitoring(state, false);
          await observe(run, Date.now());
          return {};
        }
        const next: State = { ...disconnectConsent(state, now), pendingOptOut: state.connection ? 'disable' : undefined };
        await saveConsent(next);
        const published = await publishOptOut(next);
        if (published.pendingOptOut) return { notice: 'Monitoring is off on this device. It will sync when connected.' };
        return {};
      }
      case 'pause': {
        const paused = message.value === true;
        if (!publicState(state).connected || !state.prefs.consent) throw new Error('Enable monitoring in Privacy settings first.');
        if (!paused) {
          await enableMonitoring(state, true);
          await observe(run, Date.now());
          return {};
        }
        const next: State = { ...state, cursor: undefined, prefs: { ...state.prefs, paused: true }, pendingOptOut: 'pause' };
        await saveConsent(next);
        const published = await publishOptOut(next);
        if (published.pendingOptOut) return { notice: 'Paused on this device. The server will receive the pause when online.' };
        return {};
      }
      case 'reminders': {
        const enabled = message.value === true;
        if (enabled && (!publicState(state).connected || !state.prefs.consent
            || !(await chrome.permissions.contains(notificationAccess)))) {
          throw new Error('Enable monitoring and allow Chrome notifications first.');
        }
        const next = { ...state, prefs: { ...state.prefs, reminders: enabled } };
        await writeState(next);
        if (enabled) {
          listenForReminders();
          await observe(run, now);
        } else await clearReminders();
        return {};
      }
      case 'exclusions': {
        if (!Array.isArray(message.value) || message.value.length > 50) throw new Error('Enter up to 50 domains.');
        const parsed = message.value.map((item) => typeof item === 'string' ? normalizeDomain(item) : undefined);
        if (parsed.some((item) => !item)) throw new Error('Enter domains like example.com, without a full URL.');
        const exclusions = [...new Set(parsed.filter((item): item is string => Boolean(item)))];
        const fields = { before: state.pendingExclusions?.before ?? state.prefs.exclusions, after: exclusions };
        const next = { ...state, cursor: undefined, prefs: { ...state.prefs, exclusions }, pendingExclusions: fields,
          pending: state.pending.filter((item) => !excluded(item.domain, exclusions)) };
        await writeState(next);
        if (state.cursor && excluded(state.cursor.domain, exclusions)) await clearReminders();
        const published = await publishOptOut(next);
        if (published.pendingExclusions) return { notice: 'Exclusions are active on this device. The server will receive them when online.' };
        await observe(run, now);
        return {};
      }
      case 'category': {
        const domain = typeof message.domain === 'string' ? normalizeDomain(message.domain) : undefined;
        const category = message.value as Category | '';
        if (!domain || (category !== '' && !categories.includes(category))) throw new Error('Choose a category and enter a website domain.');
        const overrides = { ...state.prefs.overrides };
        if (!category) delete overrides[domain];
        else {
          if (!Object.hasOwn(overrides, domain) && Object.keys(overrides).length >= 100) throw new Error('Remove an existing customization to add another.');
          overrides[domain] = category;
        }
        await writeState({ ...state, cursor: undefined, prefs: { ...state.prefs, overrides } });
        if (state.connection?.token) {
          try { await updateActivityCategories(state.connection.token, overrides); }
          catch { return { notice: 'Category saved on this device. The server will receive it when online.' }; }
        }
        await observe(run, now);
        return {};
      }
      case 'clear': {
        await writeState({ ...state, cursor: undefined, pending: [], today: emptyTotals(now), retry: { attempts: 0, nextAt: 0 } });
        return {};
      }
      case 'dashboard':
        await chrome.tabs.create({ url: dashboard });
        return {};
      default:
        throw new Error('Unknown action.');
    }
  });
}

const pages = new Set(['popup.html', 'settings.html'].map((name) => chrome.runtime.getURL(name)));
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !sender.url || !pages.has(sender.url) || !message || typeof message !== 'object') return;
  const input = message as Record<string, unknown>;
  if (input.type === 'disconnect' || (input.type === 'consent' && input.value !== true)
      || (input.type === 'pause' && input.value === true)) blockLocalActivity();
  void command(input)
    .then((data) => respond({ ...data, ok: true }), (error: unknown) =>
      respond({ ok: false, message: error instanceof Error ? error.message : 'MindfulStep could not complete the action.' }));
  return true;
});
