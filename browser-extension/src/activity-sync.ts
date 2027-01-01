import type { ActivityEvent, State } from './activity.js';

export const batchSize = 100;
export type SyncBatch = { events: ActivityEvent[] };
export type SyncReceipt = { acceptedEventIds: string[]; duplicateEventIds: string[]; discardedEventIds?: string[] };
export type ActivityTransport = (batch: SyncBatch) => Promise<SyncReceipt>;

export function batchFor(state: State, now: number): SyncBatch | undefined {
  if (!state.connection || !state.prefs.consent || state.prefs.paused || now < state.retry.nextAt
      || state.pending.length === 0) return undefined;
  return { events: state.pending.slice(0, batchSize) };
}

export function appliedReceipt(state: State, batch: SyncBatch, receipt: SyncReceipt, now: number): State {
  const submitted = new Set(batch.events.map(({ eventId }) => eventId));
  const handled = new Set([...receipt.acceptedEventIds, ...receipt.duplicateEventIds,
    ...(receipt.discardedEventIds ?? [])].filter((id) => submitted.has(id)));
  const next = { ...state, pending: state.pending.filter(({ eventId }) => !handled.has(eventId)) };
  return handled.size === submitted.size ? { ...next, retry: { attempts: 0, nextAt: 0 } } : backedOff(next, now);
}

export function backedOff(state: State, now: number): State {
  const attempts = Math.min(8, state.retry.attempts + 1);
  return { ...state, retry: { attempts, nextAt: now + Math.min(30 * 60_000, 30_000 * 2 ** attempts) } };
}
