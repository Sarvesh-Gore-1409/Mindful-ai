import { z } from 'zod';
import { inAwakeDay, localDayKey, type Plan } from '@/features/workspace/timetable';

const minutes = z.number().int().min(0).max(1440);
export const usageDaySchema = z
  .object({ phone: minutes, social: minutes, learning: minutes })
  .refine(
    ({ phone, social }) => social <= phone,
    'Social media time cannot exceed total phone usage.',
  );
export const usageSchema = z.object({ days: z.record(z.iso.date(), usageDaySchema) });
export type Usage = z.infer<typeof usageSchema>;

const activityKey =
  /^(\d{4}-\d{2}-\d{2})\|((?:[01]\d|2[0-3]):[0-5]\d)\|((?:[01]\d|2[0-3]):[0-5]\d)\|learning$/;

export function learningByDay(plan: Plan) {
  const totals: Record<string, number> = {};
  for (const [key, status] of Object.entries(plan.activityLog ?? {})) {
    if (status !== 'completed') continue;
    const entry = activityKey.exec(key);
    if (!entry?.[1] || !entry[2] || !entry[3]) continue;
    const [, day, start, end] = entry;
    const duration =
      (inAwakeDay(end, '00:00', '23:59') - inAwakeDay(start, '00:00', '23:59') + 1440) % 1440;
    totals[day] = (totals[day] ?? 0) + duration;
  }
  return totals;
}

export function weekEnding(now: Date) {
  return Array.from({ length: 7 }, (_, offset) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + offset);
    return { day, key: localDayKey(day) };
  });
}

export function focusScore(
  focused: number,
  learning: number,
  focusTarget: number,
  learningTarget: number,
) {
  if ((!focused && !learning) || focusTarget <= 0 || learningTarget <= 0) return undefined;
  return Math.round(
    60 * Math.min(1, focused / focusTarget) + 40 * Math.min(1, learning / learningTarget),
  );
}
