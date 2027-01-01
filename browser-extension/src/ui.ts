import { categories, categoryLabels, type Category, type Preferences, type Totals } from './activity.js';

type View = { connected: boolean; pairing: boolean; tracking: boolean; prefs: Preferences;
  category?: Category; today: Totals; buffered: number };
type Reply = { ok: boolean; message?: string; notice?: string; state?: View };
let view: View | undefined;
let busy = false;
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const button = (id: string) => byId<HTMLButtonElement>(id);
const input = <T extends HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement = HTMLInputElement>(id: string) => byId<T>(id);
const text = (id: string, value: string) => { const element = byId(id); if (element) element.textContent = value; };
const format = (ms: number) => ms < 60_000 ? Math.floor(ms / 1000) + ' sec' : Math.floor(ms / 60_000) + ' min';

function send(type: string, props: object = {}): Promise<Reply> {
  return new Promise((resolve, reject) => chrome.runtime.sendMessage({ type, ...props }, (raw) => {
    const reply = raw as Reply | undefined;
    if (chrome.runtime.lastError || !reply?.ok) reject(new Error(reply?.message ?? 'MindfulStep is unavailable. Reload the extension.'));
    else resolve(reply);
  }));
}

async function refresh(reset = false) {
  const { state } = await send('state');
  if (!state) return;
  view = state;
  const connection = document.querySelector('[data-connection]');
  if (connection) connection.textContent = state.connected ? 'Account connected' : 'Account disconnected';
  for (const key of ['tracked', 'productive', 'recreational'] as const) text(key, format(state.today[key]));
  text('current-category', state.tracking && state.category ? 'Current category · ' + categoryLabels[state.category]
    : state.tracking ? 'No eligible website is active.' : state.prefs.consent ? 'Tracking is paused.' : 'Monitoring is off.');
  text('pending', state.buffered + ' activity intervals buffered on this device.');
  const pause = button('pause');
  if (pause) {
    pause.disabled = !state.connected || !state.prefs.consent;
    pause.textContent = state.tracking ? 'Pause tracking' : 'Resume tracking';
  }
  const consent = button('consent');
  if (consent) {
    consent.disabled = !state.connected;
    consent.textContent = state.prefs.consent ? 'Turn off monitoring and clear activity' : 'Enable monitoring';
  }
  const reminders = button('reminders');
  if (reminders) {
    const enabled = state.prefs.reminders === true && await chrome.permissions.contains({ permissions: ['notifications'] });
    reminders.disabled = !state.connected || !state.prefs.consent;
    reminders.textContent = enabled ? 'Turn off detox reminders' : 'Enable detox reminders';
  }
  const disconnect = button('disconnect');
  if (disconnect) disconnect.hidden = !state.connected;
  const start = button('start-link');
  if (start) {
    start.hidden = state.connected;
    start.textContent = state.pairing ? 'Get a new pairing code' : 'Connect account';
  }
  const finish = byId('finish-link');
  if (finish) finish.hidden = !state.pairing || state.connected;
  const exclusions = input<HTMLTextAreaElement>('exclusions');
  if (reset && exclusions) exclusions.value = state.prefs.exclusions.join('\n');
  const list = byId('category-list');
  if (list) {
    list.replaceChildren(...Object.entries(state.prefs.overrides).map(([domain, category]) => {
      const item = document.createElement('li');
      item.textContent = domain + ' · ' + categoryLabels[category];
      return item;
    }));
  }
}

async function perform(action: () => Promise<Reply | void>, done = '') {
  if (busy) return;
  busy = true;
  text('notice', '');
  try {
    const result = await action();
    await refresh(true);
    text('notice', result?.notice ?? done);
  } catch (error) {
    text('notice', error instanceof Error ? error.message : 'MindfulStep could not complete the action.');
  } finally {
    busy = false;
  }
}

button('privacy')?.addEventListener('click', () => { void chrome.runtime.openOptionsPage(); });
button('dashboard')?.addEventListener('click', () => { void perform(() => send('dashboard')); });
button('start-link')?.addEventListener('click', () => {
  void perform(() => send('start-link'), 'Approve this connection in MindfulStep, then paste the pairing code here.');
});
byId('finish-link')?.addEventListener('submit', (event) => {
  event.preventDefault();
  void perform(async () => {
    const code = input('pair-code');
    if (!code) return;
    const reply = await send('finish-link', { value: code.value });
    code.value = '';
    return reply;
  }, 'Account connected. Enable monitoring when you are ready.');
});
button('disconnect')?.addEventListener('click', () => {
  void perform(async () => {
    const result = await send('disconnect');
    await chrome.permissions.remove({ permissions: ['tabs'] });
    return result;
  }, 'Disconnected and cleared local activity.');
});
button('pause')?.addEventListener('click', () => { void perform(() => send('pause', { value: view?.tracking })); });
button('consent')?.addEventListener('click', () => {
  if (view?.prefs.consent) {
    void perform(async () => {
      const result = await send('consent', { value: false });
      await chrome.permissions.remove({ permissions: ['tabs'] });
      return result;
    }, 'Monitoring is off and local activity is cleared.');
  } else {
    void perform(async () => {
      const granted = await chrome.permissions.request({ permissions: ['tabs'] });
      if (!granted) throw new Error('Monitoring is off. Tab permission is required to identify the active domain.');
      return send('consent', { value: true });
    }, 'Monitoring is enabled on this browser.');
  }
});
button('clear')?.addEventListener('click', () => {
  if (window.confirm('Clear buffered activity and today’s totals?')) void perform(() => send('clear'), 'Local activity cleared.');
});
button('reminders')?.addEventListener('click', () => {
  const access = { permissions: ['notifications'] };
  if (button('reminders')?.textContent === 'Turn off detox reminders') {
    void perform(async () => {
      const result = await send('reminders', { value: false });
      await chrome.permissions.remove(access);
      return result;
    }, 'Detox reminders are off.');
  } else {
    void perform(async () => {
      if (!(await chrome.permissions.request(access))) throw new Error('Allow Chrome notifications to use detox reminders.');
      return send('reminders', { value: true });
    }, 'Detox reminders enabled for this browser.');
  }
});
byId('exclusions-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const value = (input<HTMLTextAreaElement>('exclusions')?.value ?? '').split(/[\n,]+/).map((item) => item.trim()).filter(Boolean);
  void perform(() => send('exclusions', { value }), 'Exclusions saved. Matching buffered activity was removed.');
});
const select = input<HTMLSelectElement>('category');
if (select) for (const category of categories) {
  const option = document.createElement('option');
  option.value = category;
  option.textContent = categoryLabels[category];
  select.append(option);
}
byId('category-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  void perform(() => send('category', { domain: input('domain')?.value, value: select?.value }), 'Category preference saved.');
});
void refresh(true).catch((error: Error) => text('notice', error.message));
window.setInterval(() => { if (!busy) void refresh().catch(() => undefined); }, 3000);
