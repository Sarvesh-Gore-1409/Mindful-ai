import { normalizeDomain, type Category, type Connection } from './activity.js';
import type { ActivityTransport, SyncReceipt } from './activity-sync.js';
import { apiBase, webOrigin } from './deployment.js';

export const secretPattern = /^[A-Za-z0-9_-]{43}$/;
export const dashboard = webOrigin + '/dashboard';
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function newVerifier() {
  return base64(crypto.getRandomValues(new Uint8Array(32)));
}

export async function approvalPage(verifier: string) {
  const challenge = base64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  return webOrigin + '/extension/link#' + challenge;
}

export class ExtensionApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function request(path: string, method: string, token?: string, body?: object, timeout = 7000): Promise<unknown> {
  const headers = new Headers({ Accept: 'application/json' });
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (body) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(apiBase + path, {
      method, headers, credentials: 'omit', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(timeout), body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ExtensionApiError(0, 'MindfulStep is unreachable. Check the connection and try again.');
  }
  if (!response.ok) {
    throw new ExtensionApiError(response.status, response.status === 401
      ? 'The connection or pairing code is invalid or expired.'
      : 'MindfulStep could not complete the request. Try again.');
  }
  const value: unknown = await response.json();
  if (!value || typeof value !== 'object' || !('success' in value) || value.success !== true || !('data' in value)) {
    throw new ExtensionApiError(502, 'MindfulStep returned an invalid response.');
  }
  return value.data;
}

export async function exchange(code: string, verifier: string): Promise<Connection> {
  const raw = await request('/extension/exchange', 'POST', undefined, { code, verifier });
  if (!raw || typeof raw !== 'object' || !('token' in raw) || typeof raw.token !== 'string' || !secretPattern.test(raw.token)
      || !('scope' in raw) || raw.scope !== 'activity:sync' || !('expiresAt' in raw)
      || typeof raw.expiresAt !== 'string' || !(Date.parse(raw.expiresAt) > Date.now())) {
    throw new ExtensionApiError(502, 'MindfulStep returned an invalid connection.');
  }
  return { token: raw.token, scope: raw.scope, expiresAt: raw.expiresAt };
}

export async function validateConnection(token: string) {
  await request('/extension/session', 'GET', token);
}

export async function revoke(token: string) {
  await request('/extension/session', 'DELETE', token);
}

export function activityTransport(token: string): ActivityTransport {
  return async (batch) => {
    const raw = await request('/activity/sync', 'POST', token, batch);
    const discardedEventIds = raw && typeof raw === 'object' && 'discardedEventIds' in raw
      ? raw.discardedEventIds : [];
    if (!raw || typeof raw !== 'object' || !('acceptedEventIds' in raw) || !('duplicateEventIds' in raw)
      || !isIds(raw.acceptedEventIds) || !isIds(raw.duplicateEventIds)
      || !isIds(discardedEventIds)) {
      throw new ExtensionApiError(502, 'MindfulStep returned an invalid activity receipt.');
    }
    return { acceptedEventIds: raw.acceptedEventIds, duplicateEventIds: raw.duplicateEventIds,
      discardedEventIds } satisfies SyncReceipt;
  };
}

export type ConsentSettings = {
  consentGranted: boolean; trackingPaused: boolean; excludedDomains: string[]; revision: number;
};
export type ServerConsent = ConsentSettings & { allowedSince: string | null; deletedThrough: string | null };

export async function updateActivityPreferences(token: string, value: ConsentSettings) {
  return consentResponse(await request('/activity/consent', 'PATCH', token, value));
}

export async function readActivityPreferences(token: string) {
  return consentResponse(await request('/activity/consent', 'GET', token, undefined, 2500));
}

function consentResponse(raw: unknown): ServerConsent {
  if (!raw || typeof raw !== 'object' || !('consentGranted' in raw) || typeof raw.consentGranted !== 'boolean'
      || !('trackingPaused' in raw) || typeof raw.trackingPaused !== 'boolean'
      || !('excludedDomains' in raw) || !Array.isArray(raw.excludedDomains)
      || raw.excludedDomains.length > 50 || !raw.excludedDomains.every((domain) => typeof domain === 'string' && normalizeDomain(domain) === domain)
      || !('revision' in raw) || typeof raw.revision !== 'number' || !Number.isSafeInteger(raw.revision) || raw.revision < 0
      || !('allowedSince' in raw) || !utcTimestamp(raw.allowedSince)
      || ('deletedThrough' in raw && !utcTimestamp(raw.deletedThrough))
      || (raw.consentGranted && !raw.trackingPaused && raw.allowedSince === null)) {
    throw new ExtensionApiError(502, 'MindfulStep returned invalid monitoring preferences.');
  }
  return { consentGranted: raw.consentGranted, trackingPaused: raw.trackingPaused,
    excludedDomains: raw.excludedDomains, revision: raw.revision, allowedSince: raw.allowedSince,
    deletedThrough: 'deletedThrough' in raw && utcTimestamp(raw.deletedThrough) ? raw.deletedThrough : null };
}

function utcTimestamp(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value)
    && Number.isFinite(Date.parse(value)));
}

export async function updateActivityCategories(token: string, categories: Record<string, string>) {
  await request('/activity/extension-categories', 'PATCH', token, {
    categories: Object.entries(categories).map(([domain, category]) => ({ domain, category })),
  });
}

function isIds(raw: unknown): raw is string[] {
  return Array.isArray(raw) && raw.every((item) => typeof item === 'string');
}

export type ReminderReason = 'study' | 'limit';

export async function checkDetoxReminder(token: string, domain: string, category: Category): Promise<ReminderReason | null> {
  if (normalizeDomain(domain) !== domain) return null;
  const raw = await request('/detox/extension/check', 'POST', token, { domain, category });
  if (raw && typeof raw === 'object') {
    if (!('reason' in raw) || raw.reason === null) return null;
    if (raw.reason === 'study' || raw.reason === 'limit') return raw.reason;
  }
  throw new ExtensionApiError(502, 'MindfulStep returned an invalid reminder.');
}
