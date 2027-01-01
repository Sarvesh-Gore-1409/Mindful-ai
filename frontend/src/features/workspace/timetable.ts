import { z } from 'zod';

export const weekdays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;
export const timeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const label = z.string().trim().min(1).max(90);
export const settingsSchema = z.object({
  wake: timeSchema,
  sleep: timeSchema,
  learning: z.number().int().min(0).max(240),
  recreation: z.number().int().min(0).max(240),
  commute: z.number().int().min(0).max(180),
  preferred: z.enum(['morning', 'afternoon', 'evening']),
  learningLabel: label.optional(),
  goal: z.string().trim().min(1).max(80).optional(),
  timeZone: z.string().max(80).optional(),
  learningCourse: z
    .string()
    .regex(/^[a-z0-9-]{1,20}$/)
    .optional(),
  learningVideo: z
    .string()
    .regex(/^[\w-]{11}$/)
    .optional(),
  commitments: z
    .array(
      z.object({
        label,
        managed: z.boolean().optional(),
        start: timeSchema,
        end: timeSchema,
        days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
      }),
    )
    .max(14),
});
export const activityCategories = [
  'academic',
  'coaching',
  'travel',
  'study',
  'golden',
  'recreation',
  'game',
  'personal',
  'meal',
  'rest',
] as const;
export const studyResourceSchema = z.object({
  provider: z.string(),
  title: z.string(),
  url: z.url({ protocol: /^https$/ }),
  method: z.string().nullish(),
});
const activity = z.object({
  label,
  start: timeSchema,
  end: timeSchema,
  category: z.enum(activityCategories).optional(),
  kind: z.enum(['commitment', 'routine', 'learning', 'recreation', 'break']),
  learningConcept: z.object({ id: z.string().regex(/^[a-z0-9-]{1,64}$/), title: label }).optional(),
  resource: studyResourceSchema.optional(),
});
export const planSchema = z.object({
  settings: settingsSchema,
  week: z.array(z.array(activity).max(55)).length(7),
  activityLog: z.record(z.string(), z.enum(['completed', 'skipped'])).optional(),
  reschedules: z.record(z.iso.date(), z.number().int().min(1).max(10_000)).optional(),
});
export type Settings = z.infer<typeof settingsSchema>;
export type Activity = z.infer<typeof activity>;
export type Plan = z.infer<typeof planSchema>;
export const initialSettings: Settings = {
  wake: '07:00',
  sleep: '22:30',
  learning: 20,
  recreation: 30,
  commute: 0,
  preferred: 'afternoon',
  commitments: [],
};
export const emptyPlan: Plan = {
  settings: initialSettings,
  week: Array.from({ length: 7 }, () => []),
};

const minute = (time: string) => {
  const [hour, min] = time.split(':').map(Number);
  return (hour ?? 0) * 60 + (min ?? 0);
};
const dayLength = 24 * 60;
export const timeOfDay = (value: number) =>
  [Math.floor((value % dayLength) / 60), value % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
export const inAwakeDay = (value: string, wake: string, sleep: string) =>
  minute(value) + (wake > sleep && value < wake ? dayLength : 0);
export const orderActivities = (rows: Activity[], wake: string, sleep: string) =>
  [...rows].sort((a, b) => inAwakeDay(a.start, wake, sleep) - inAwakeDay(b.start, wake, sleep));
export function localDayKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value) => String(value).padStart(2, '0'))
    .join('-');
}
export function rescheduleLog(previous: Plan, next: Plan, date = new Date()) {
  const changed = next.week.reduce(
    (sum, rows, day) =>
      sum +
      rows.filter((row) => {
        const prior =
          previous.week[day]?.filter(
            (other) => other.label === row.label && other.kind === row.kind,
          ) ?? [];
        return (
          prior.length > 0 &&
          !prior.some((other) => other.start === row.start && other.end === row.end)
        );
      }).length,
    0,
  );
  if (!changed) return previous.reschedules;
  const key = localDayKey(date);
  return Object.fromEntries(
    Object.entries({
      ...previous.reschedules,
      [key]: Math.min(10_000, (previous.reschedules?.[key] ?? 0) + changed),
    })
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 90),
  );
}

export function scheduleClock(settings: Settings, date = new Date()) {
  const clock = timeOfDay(date.getHours() * 60 + date.getMinutes());
  const startedYesterday = settings.wake > settings.sleep && clock < settings.sleep;
  const day = (date.getDay() + 6 - (startedYesterday ? 1 : 0) + 7) % 7;
  return { day, minute: startedYesterday ? minute(clock) + dayLength : minute(clock) };
}
export function getScheduleStatus(plan: Plan, date = new Date()) {
  const { day, minute: now } = scheduleClock(plan.settings, date);
  const rows = plan.week[day] ?? [];
  const point = (clock: string) => inAwakeDay(clock, plan.settings.wake, plan.settings.sleep);
  return {
    day,
    rows,
    current: rows.find((row) => point(row.start) <= now && point(row.end) > now),
    next: rows.find((row) => point(row.start) > now),
    browsing: rows.find((row) => row.kind === 'recreation' && point(row.end) > now),
  };
}

export function validateWeek(week: Activity[][], wake: string, sleep: string) {
  if (!timeSchema.safeParse(wake).success || !timeSchema.safeParse(sleep).success || wake === sleep)
    return 'Choose different wake-up and sleep times.';
  const point = (value: string) => inAwakeDay(value, wake, sleep);
  const awakeStart = point(wake),
    awakeEnd = point(sleep);
  for (const [day, rows] of week.entries()) {
    const sorted = orderActivities(rows, wake, sleep);
    for (const [index, row] of sorted.entries()) {
      if (
        !activity.safeParse(row).success ||
        point(row.start) >= point(row.end) ||
        point(row.start) < awakeStart ||
        point(row.end) > awakeEnd
      ) {
        return (
          'Check the activity and its times on ' +
          weekdays[day] +
          '. Use a start and end within your awake hours.'
        );
      }
      const previous = sorted[index - 1];
      if (previous && point(previous.end) > point(row.start))
        return 'Two activities overlap on ' + weekdays[day] + '.';
    }
  }
  return '';
}

export function generatePlan(settings: Settings): { plan: Plan; omitted: string[] } {
  const week: Activity[][] = weekdays.map((_, day) =>
    settings.commitments
      .filter((item) => item.days.includes(day))
      .map(({ label, start, end }) => ({ label, start, end, kind: 'commitment' as const })),
  );
  const error = validateWeek(week, settings.wake, settings.sleep);
  if (error) throw new Error(error);

  const omitted = new Set<string>();
  const preferred = {
    morning: [8 * 60, 12 * 60],
    afternoon: [12 * 60, 18 * 60],
    evening: [17 * 60, 22 * 60],
  }[settings.preferred];
  const awakeStart = minute(settings.wake);
  const point = (value: string) => inAwakeDay(value, settings.wake, settings.sleep);
  const awakeEnd = point(settings.sleep);

  for (const [day, initialRows] of week.entries()) {
    let rows = orderActivities(initialRows, settings.wake, settings.sleep);
    const place = (
      label: string,
      kind: Activity['kind'],
      length: number,
      from: number,
      until: number,
      fallback = false,
    ) => {
      if (!length) return;
      const seek = (start: number, end: number) => {
        let cursor = Math.max(start, awakeStart);
        const limit = Math.min(end, awakeEnd);
        for (const row of rows) {
          if (point(row.end) <= cursor) continue;
          if (cursor + length <= Math.min(point(row.start), limit)) return cursor;
          cursor = Math.max(cursor, point(row.end));
        }
        return cursor + length <= limit ? cursor : undefined;
      };
      const start = seek(from, until) ?? (fallback ? seek(awakeStart, awakeEnd) : undefined);
      if (start === undefined) {
        omitted.add(weekdays[day] + ': ' + label);
        return;
      }
      rows.push({ label, kind, start: timeOfDay(start), end: timeOfDay(start + length) });
      rows = orderActivities(rows, settings.wake, settings.sleep);
    };

    for (const task of [...rows]) {
      place(
        'Commute before ' + task.label.slice(0, 70),
        'routine',
        settings.commute,
        point(task.start) - settings.commute,
        point(task.start),
      );
      place(
        'Commute after ' + task.label.slice(0, 70),
        'routine',
        settings.commute,
        point(task.end),
        point(task.end) + settings.commute,
      );
    }
    const overnight = settings.wake > settings.sleep;
    place(
      overnight ? 'Meal and getting ready' : 'Morning routine and breakfast',
      'routine',
      30,
      awakeStart,
      overnight ? awakeStart + 120 : 11 * 60,
      true,
    );
    place(
      'Meal break',
      'break',
      25,
      overnight ? awakeStart + 180 : 11 * 60 + 30,
      overnight ? awakeEnd : 15 * 60,
      true,
    );
    place(
      'Dinner and personal time',
      'break',
      35,
      overnight ? awakeStart + 240 : 17 * 60,
      overnight ? awakeEnd : 21 * 60 + 30,
      true,
    );
    place(
      settings.learningLabel ?? 'Career or skills practice',
      'learning',
      settings.learning,
      preferred[0] ?? awakeStart,
      preferred[1] ?? awakeEnd,
      true,
    );
    place(
      'Intentional recreational browsing',
      'recreation',
      settings.recreation,
      15 * 60,
      awakeEnd,
      true,
    );
    place('Movement or offline break', 'break', 20, 14 * 60, awakeEnd);
    place('Mind game or reading', 'learning', 10, 17 * 60, awakeEnd);
    place('Wind down and rest', 'break', 25, Math.max(awakeStart, awakeEnd - 60), awakeEnd);
    week[day] = rows;
  }
  return { plan: { settings, week }, omitted: [...omitted] };
}
