import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { apiClient } from '@/services/api/client';

const totals = z.object({
  activeMilliseconds: z.number(),
  productiveMilliseconds: z.number(),
  recreationalMilliseconds: z.number(),
  educationalMilliseconds: z.number(),
  categories: z.record(z.string(), z.number()),
});
const usage = z.object({
  timezone: z.string(), start: z.string(), endExclusive: z.string(), totals,
  buckets: z.array(z.object({ key: z.string(), totals })),
});
const websites = z.array(z.object({ domain: z.string(), category: z.string(), activeMilliseconds: z.number() }));
const envelope = <T extends z.ZodType>(data: T) => z.object({ success: z.literal(true), data });

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function useMeasuredActivity(period: 'daily' | 'weekly' | 'monthly') {
  const { signedIn } = useWorkspaceSync();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const today = localDate();
  const query = useQuery({
    queryKey: ['activity', period, timezone, today],
    enabled: signedIn,
    queryFn: async ({ signal }) => {
      const path = period === 'daily' ? '/activity/daily'
        : period === 'weekly' ? '/activity/weekly' : '/activity/monthly';
      const params = period === 'daily' ? { date: today, timezone }
        : period === 'weekly' ? { startDate: localDate(-6), timezone }
          : { month: today.slice(0, 7), timezone };
      const first = period === 'daily' ? today : period === 'weekly' ? localDate(-6) : today.slice(0, 7) + '-01';
      const [reportResponse, sitesResponse] = await Promise.all([
        apiClient.get<unknown>(path, { params, signal, withCredentials: true }),
        apiClient.get<unknown>('/activity/top-websites', {
          params: { startDate: first, endDate: today, timezone }, signal, withCredentials: true,
        }),
      ]);
      return {
        report: envelope(usage).parse(reportResponse.data).data,
        websites: envelope(websites).parse(sitesResponse.data).data,
      };
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
  return { ...query, signedIn };
}
