export const categories = ['educational', 'productive', 'social-media', 'entertainment', 'communication', 'other'] as const;
export type Category = (typeof categories)[number];
export const categoryLabels: Record<Category, string> = {
  educational: 'Educational', productive: 'Productive', 'social-media': 'Social Media',
  entertainment: 'Entertainment', communication: 'Communication', other: 'Other',
};

export type ActivityEvent = {
  eventId: string;
  domain: string;
  category: Category;
  startedAt: string;
  endedAt: string;
  activeMilliseconds: number;
};
export type Preferences = { consent: boolean; paused: boolean; exclusions: string[];
  overrides: Record<string, Category>; reminders?: boolean };
export type Cursor = { run: string; domain: string; category: Category; from: number };
export type Totals = { day: string; tracked: number; productive: number; recreational: number };
export type Connection = { token: string; scope: 'activity:sync'; expiresAt: string };
export type Pairing = { verifier: string; expires: number };
export type State = {
  prefs: Preferences;
  connection?: Connection;
  pairing?: Pairing;
  cursor?: Cursor;
  pending: ActivityEvent[];
  pendingExclusions?: { before: string[]; after: string[] };
  pendingOptOut?: 'disable' | 'pause';
  serverConsent?: { revision: number; allowedSince: string | null; deletedThrough?: string | null; paused: boolean };
  consentUnreachable?: boolean;
  today: Totals;
  retry: { attempts: number; nextAt: number };
};
export const maxGapMs = 45_000;
const maxPending = 12_000;
const eventLifetime = 7 * 24 * 60 * 60 * 1000;
const privateSuffixes = ['.local', '.localhost', '.internal', '.home.arpa'];
const classDefaults: Partial<Record<Category, string[]>> = {
  educational: ['coursera.org', 'khanacademy.org', 'freecodecamp.org', 'mit.edu', 'harvard.edu', 'nptel.ac.in', 'swayam.gov.in', 'edx.org'],
  productive: ['github.com', 'gitlab.com', 'notion.so', 'docs.google.com', 'developer.mozilla.org', 'stackoverflow.com'],
  'social-media': ['instagram.com', 'reddit.com', 'facebook.com', 'tiktok.com', 'x.com', 'linkedin.com'],
  entertainment: ['youtube.com', 'netflix.com', 'twitch.tv', 'spotify.com', 'disneyplus.com'],
  communication: ['mail.google.com', 'web.whatsapp.com', 'slack.com', 'discord.com', 'outlook.live.com', 'zoom.us'],
};

export function normalizeDomain(raw: string): string | undefined {
  const value = raw.trim().toLowerCase().replace(/\.$/, '');
  if (value.length > 120 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/.test(value)
      || privateSuffixes.some((suffix) => value.endsWith(suffix))) return undefined;
  return value;
}

export function urlDomain(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? normalizeDomain(parsed.hostname) : undefined;
  } catch {
    return undefined;
  }
}

const matches = (domain: string, rule: string) => domain === rule || domain.endsWith('.' + rule);

export function excluded(domain: string, rules: string[]) {
  return rules.some((rule) => matches(domain, rule));
}

export function categorize(domain: string, overrides: Record<string, Category>): Category {
  const custom = Object.keys(overrides).filter((rule) => matches(domain, rule)).sort((a, b) => b.length - a.length)[0];
  if (custom) return overrides[custom] ?? 'other';
  for (const category of categories) {
    if (classDefaults[category]?.some((rule) => matches(domain, rule))) return category;
  }
  return domain.endsWith('.edu') ? 'educational' : 'other';
}

function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

export function emptyTotals(now: number): Totals {
  return { day: dateKey(new Date(now)), tracked: 0, productive: 0, recreational: 0 };
}

export function emptyState(now = Date.now()): State {
  return { prefs: { consent: false, paused: true, exclusions: [], overrides: {} }, pending: [],
    today: emptyTotals(now), retry: { attempts: 0, nextAt: 0 } };
}

export function tracking(state: State, now: number) {
  return Boolean(state.connection && Date.parse(state.connection.expiresAt) > now && state.prefs.consent
    && !state.prefs.paused && !state.serverConsent?.paused && !state.consentUnreachable);
}

export function retainedEvents(state: State, now: number) {
  return state.pending.filter((event) => Date.parse(event.endedAt) > now - eventLifetime);
}

export function checkpoint(state: State, now: number, domain: string | undefined, run: string,
                           id: () => string = () => crypto.randomUUID()): State {
  const clock = emptyTotals(now);
  const today = state.today.day === clock.day ? { ...state.today } : clock;
  const pending = retainedEvents(state, now);
  const prior = state.cursor;
  if (tracking(state, now) && prior?.run === run && now > prior.from && now - prior.from <= maxGapMs
      && !excluded(prior.domain, state.prefs.exclusions)) {
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const elapsed = now - prior.from;
    const todayMilliseconds = now - Math.max(midnight.getTime(), prior.from);
    today.tracked += todayMilliseconds;
    if (['educational', 'productive'].includes(prior.category)) today.productive += todayMilliseconds;
    if (['entertainment', 'social-media'].includes(prior.category)) today.recreational += todayMilliseconds;
    pending.push({ eventId: id(), domain: prior.domain, category: prior.category, startedAt: new Date(prior.from).toISOString(),
      endedAt: new Date(now).toISOString(), activeMilliseconds: elapsed });
  }
  const cursor = tracking(state, now) && domain && !excluded(domain, state.prefs.exclusions)
    ? { run, domain, category: categorize(domain, state.prefs.overrides), from: now } : undefined;
  return { ...state, cursor, today, pending: pending.slice(-maxPending) };
}
