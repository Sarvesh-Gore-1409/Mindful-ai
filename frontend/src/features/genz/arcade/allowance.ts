import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useAccountAccess, writeAccount } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { useWorkspace } from '@/features/auth/workspace';
import { apiClient } from '@/services/api/client';
import { emptyPlan, localDayKey, planSchema, type Plan } from '@/features/workspace/timetable';

export const capMs = 900_000;
const leaseMs = 9_000;
type Action = 'STATUS' | 'START' | 'PULSE' | 'STOP';
const viewSchema = z.object({
  day: z.iso.date(),
  zone: z.string(),
  unlocked: z.boolean(),
  usedMs: z.number().int().min(0).max(capMs),
  remainingMs: z.number().int().min(0).max(capMs),
  active: z.boolean(),
  occupied: z.boolean(),
  leaseMs: z.number().min(0).max(leaseMs),
  resetMs: z.number().nonnegative(),
});
const responseSchema = z.object({ success: z.literal(true), data: viewSchema });
export type Allowance = z.infer<typeof viewSchema>;
const ledgerSchema = z.object({
  day: z.iso.date(),
  used: z.number().int().min(0).max(capMs),
  owner: z.string().nullable(),
  charged: z.number(),
  expires: z.number(),
});
type Ledger = z.infer<typeof ledgerSchema>;
const key = 'mindfulstep.arcade-demo-allowance';
let memory: Ledger | undefined;

export function completedGolden(plan: Plan, now: Date) {
  const day = localDayKey(now);
  return (plan.week[(now.getDay() + 6) % 7] ?? []).some(
    (row) =>
      row.kind === 'learning' &&
      (row.category === 'golden' || row.label === 'Golden Study Block') &&
      plan.activityLog?.[[day, row.start, row.end, 'learning'].join('|')] === 'completed',
  );
}

export function advanceDemo(
  prior: Ledger | undefined,
  now: Date,
  unlocked: boolean,
  action: Action,
  session?: string,
) {
  const time = now.getTime();
  const day = localDayKey(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const last: Ledger =
    prior?.day === day ? prior : { day, used: 0, owner: null, charged: 0, expires: 0 };
  const used = Math.min(
    capMs,
    last.used + (last.owner ? Math.max(0, Math.min(time, last.expires) - last.charged) : 0),
  );
  let owner = unlocked && used < capMs && time < last.expires ? last.owner : null;
  const own = !!session && session === owner;
  if (own && action === 'STOP') owner = null;
  let expires = owner ? last.expires : 0;
  if (
    session &&
    unlocked &&
    used < capMs &&
    ((action === 'START' && (!owner || own)) || (action === 'PULSE' && own))
  ) {
    owner = session;
    expires = Math.min(time + leaseMs, time + capMs - used, tomorrow);
  }
  return { day, used, owner, charged: owner ? Math.max(time, last.charged) : 0, expires };
}

function demoView(plan: Plan, action: Action, session?: string): Allowance {
  const now = new Date();
  const unlocked = completedGolden(plan, now);
  try {
    const stored = localStorage.getItem(key);
    memory = stored ? ledgerSchema.safeParse(JSON.parse(stored)).data : undefined;
  } catch {
    /* Use the current tab when storage is unavailable. */
  }
  const ledger = advanceDemo(memory, now, unlocked, action, session);
  memory = ledger;
  try {
    localStorage.setItem(key, JSON.stringify(ledger));
  } catch {
    /* The tab still tracks its allowance. */
  }
  const active = Boolean(session && session === ledger.owner);
  return {
    day: ledger.day,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    unlocked,
    usedMs: ledger.used,
    remainingMs: capMs - ledger.used,
    active,
    occupied: Boolean(ledger.owner && !active),
    leaseMs: active ? ledger.expires - now.getTime() : 0,
    resetMs:
      new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime(),
  };
}

function updateDemo(plan: Plan, action: Action, session?: string) {
  return (
    navigator.locks?.request(key, () => demoView(plan, action, session)) ??
    demoView(plan, action, session)
  );
}

export const formatAllowance = (ms: number) => {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};

export function useArcadeAccess() {
  const { account } = useAccountAccess();
  const sync = useWorkspaceSync();
  const plan = useWorkspace('timetable', planSchema, emptyPlan);
  const cache = useQueryClient();
  const owner = sync.account?.email ?? account.data?.email;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const queryKey = ['arcade', owner ?? 'demo', plan.value.activityLog ?? {}];
  const query = useQuery({
    queryKey,
    staleTime: 0,
    refetchInterval: 10_000,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!owner) return updateDemo(plan.value, 'STATUS');
      const response = await apiClient.get<unknown>('/auth/arcade', {
        withCredentials: true,
        params: { zone },
        signal,
      });
      return responseSchema.parse(response.data).data;
    },
  });
  async function control(action: Exclude<Action, 'STATUS'>, session: string) {
    const result = !owner
      ? await updateDemo(plan.value, action, session)
      : responseSchema.parse(
          (await writeAccount('arcade', { zone, session, action, accountEmail: owner })).data,
        ).data;
    cache.setQueryData(queryKey, result);
    return result;
  }
  return { ...query, control, demo: !owner, owner };
}
