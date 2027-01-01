import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { writeWithSession } from '@/features/auth/account-api';
import { apiClient } from '@/services/api/client';
import { useRewards } from '@/store/gamification-preview.store';

const recorded = 'mindfulstep:recorded-activity';
const totals = z.object({
  points: z.number().int().nonnegative(),
  counts: z.record(z.string(), z.number().int().nonnegative()),
  achievements: z.array(z.string()),
  pet: z.object({ stage: z.number().int().min(0).max(5), actions: z.number().int().nonnegative() }),
});
const snapshotReply = z.object({ success: z.literal(true), data: totals });
const timerReply = z.object({
  success: z.literal(true),
  data: z.object({ completed: z.boolean(), remainingMs: z.number().int().nonnegative() }),
});
export type RewardSnapshot = z.infer<typeof totals>;

export function notifyRecordedActivity() {
  window.dispatchEvent(new Event(recorded));
}

export function useRewardSync(email: string, ready: boolean) {
  const query = useQueryClient();
  const snapshot = useQuery({
    queryKey: ['rewards', email],
    enabled: ready,
    queryFn: async ({ signal }) =>
      snapshotReply.parse((await apiClient.get('/auth/rewards', { signal, withCredentials: true })).data).data,
    retry: false,
    refetchInterval: 60_000,
    meta: { suppressErrorToast: true },
  });
  useEffect(() => {
    if (!ready || useRewards.getState().owner !== email) return;
    useRewards.setState({
      points: snapshot.data?.points ?? 0,
      snapshot: snapshot.data,
      rewardStatus: snapshot.isError ? 'error' : snapshot.data ? 'ready' : 'loading',
    });
  }, [email, ready, snapshot.data, snapshot.isError]);
  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      void query.invalidateQueries({ queryKey: ['rewards', email] });
      void query.invalidateQueries({ queryKey: ['analytics'] });
    };
    window.addEventListener(recorded, refresh);
    return () => window.removeEventListener(recorded, refresh);
  }, [email, query, ready]);
}

type Kind = 'focus' | 'offline';
type Action = 'start' | 'pause' | 'resume' | 'cancel' | 'finish';
export type RewardTimer = { id: string; owner: string; kind: Kind; valid: boolean };
let tail = Promise.resolve();

export function beginRewardTimer(kind: Kind, minutes: number): RewardTimer | undefined {
  const owner = useRewards.getState().owner;
  if (!owner) return undefined;
  useRewards.setState({ timerError: undefined });
  const timer: RewardTimer = { id: crypto.randomUUID(), owner, kind, valid: true };
  rewardTimerCommand(timer, 'start', minutes);
  return timer;
}

export function rewardTimerCommand(timer: RewardTimer | undefined, action: Action, minutes?: number) {
  if (!timer) return;
  const request = async () => {
    if (!timer.valid || useRewards.getState().owner !== timer.owner) return;
    const input = {
      id: timer.id,
      kind: timer.kind,
      action,
      minutes,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      accountEmail: timer.owner,
    };
    const result = timerReply.parse((await writeWithSession('/auth/rewards/timer', input)).data).data;
    if (action !== 'finish') return;
    if (!result.completed) {
      if (result.remainingMs <= 5_000) {
        window.setTimeout(() => rewardTimerCommand(timer, action), result.remainingMs + 100);
      } else {
        useRewards.setState({ timerError: 'This timer did not reach its required duration.' });
      }
      return;
    }
    timer.valid = false;
    if (timer.owner === useRewards.getState().owner) notifyRecordedActivity();
  };
  tail = tail.then(request).catch(() => {
    timer.valid = false;
    if (useRewards.getState().owner === timer.owner) {
      useRewards.setState({ timerError: 'The server could not confirm this timer. Start a new session to earn XP.' });
    }
  });
}
