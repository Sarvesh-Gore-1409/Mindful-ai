import { activeQuestions, withRoutineDefaults, type Routine } from './goalRoutine';
import {
  emptyPlan,
  inAwakeDay,
  orderActivities,
  settingsSchema,
  timeOfDay,
  validateWeek,
  weekdays,
  type Activity,
  type Plan,
  type Settings,
} from './timetable';

type Category = NonNullable<Activity['category']>;
const names: Record<Category, string> = {
  academic: 'Fixed commitments',
  coaching: 'Coaching',
  travel: 'Travel',
  study: 'Academic study',
  golden: 'Golden Study Block',
  recreation: 'Recreational browsing',
  game: 'Knowledge games',
  personal: 'Personal activities',
  meal: 'Meals and preparation',
  rest: 'Rest',
};
const kinds: Record<Category, Activity['kind']> = {
  academic: 'commitment',
  coaching: 'commitment',
  travel: 'routine',
  study: 'learning',
  golden: 'learning',
  recreation: 'recreation',
  game: 'break',
  personal: 'break',
  meal: 'routine',
  rest: 'break',
};
export const categoryOf = (row: Activity): Category =>
  row.category ??
  (
    {
      commitment: 'academic',
      learning: 'golden',
      recreation: 'recreation',
      routine: 'meal',
      break: 'rest',
    } as const
  )[row.kind];
export const categoryName = (value: Category) => names[value];

type Slot = { start: number; end: number; category: Category; label: string };
export type ScheduleWarning = {
  day: number;
  category: Category;
  requested: number;
  scheduled: number;
};
export type GoalDraft = { plan: Plan; warnings: ScheduleWarning[] };
const periodHours = {
  'early morning': [5, 10],
  afternoon: [12, 17],
  evening: [17, 21],
  night: [20, 27],
  'find a time': [0, 0],
} as const;

export function generateGoalPlan(routine: Routine, existing: Plan = emptyPlan): GoalDraft {
  const config = withRoutineDefaults(routine.answers, existing.settings);
  const { wake, sleep } = config;
  if (wake === sleep) throw new Error('Choose different wake-up and sleep times.');
  if (activeQuestions(routine.answers).some((key) => !routine.done.includes(key)))
    throw new Error('Finish the remaining routine questions before making a timetable.');
  const point = (value: string) => inAwakeDay(value, wake, sleep);
  const awake = point(wake);
  const bedtime = point(sleep);
  const existingFixed = new Map<string, Settings['commitments'][number]>();
  const addExisting = (item: Settings['commitments'][number]) => {
    const key = [item.label, item.start, item.end].join('|');
    const older = existingFixed.get(key);
    if (older) older.days = [...new Set([...older.days, ...item.days])];
    else existingFixed.set(key, { ...item, days: [...item.days] });
  };
  const managed = existing.settings.commitments.filter((item) => item.managed);
  existing.settings.commitments.filter((item) => !item.managed).forEach(addExisting);
  existing.week.forEach((rows, day) =>
    rows.forEach((row) => {
      if (
        row.kind === 'commitment' &&
        !managed.some(
          (item) =>
            item.label === row.label &&
            item.start === row.start &&
            item.end === row.end &&
            item.days.includes(day),
        )
      )
        addExisting({ label: row.label, start: row.start, end: row.end, days: [day] });
    }),
  );
  const fixed = [
    ...Array.from(existingFixed.values(), (item) => ({
      ...item,
      category: 'academic' as const,
      travel: 0,
      main: false,
    })),
    ...config.commitments.map((item) => ({
      ...item,
      category: 'academic' as const,
      managed: true,
      travel: config.commute,
      main: true,
    })),
    ...(config.coaching === 'no'
      ? []
      : config.sessions.map((item) => ({
          ...item,
          category: 'coaching' as const,
          managed: true,
          main: false,
        }))),
  ];
  const consolidated = fixed.filter(
    (item, index) =>
      !fixed
        .slice(0, index)
        .some(
          (earlier) =>
            earlier.label === item.label &&
            earlier.start === item.start &&
            earlier.end === item.end &&
            item.days.every((day) => earlier.days.includes(day)),
        ),
  );
  const settings = settingsSchema.parse({
    ...existing.settings,
    wake,
    sleep,
    learning: config.career,
    recreation: config.browsing,
    commute: config.commute,
    preferred:
      config.period === 'early morning'
        ? 'morning'
        : config.period === 'afternoon'
          ? 'afternoon'
          : 'evening',
    learningLabel: config.goal
      ? ('Learn for ' + config.goal).slice(0, 90)
      : 'Career or skills practice',
    goal: config.goal || undefined,
    timeZone: routine.timeZone || undefined,
    commitments: consolidated.map(({ label, start, end, managed, days }) => ({
      label,
      start,
      end,
      managed,
      days,
    })),
  });
  const warnings: ScheduleWarning[] = [];
  const week = weekdays.map((weekday, day) => {
    const slots: Slot[] = [];
    const sameDay = fixed.filter((item) => item.days.includes(day));
    const primary = sameDay
      .filter((item) => item.main)
      .sort((a, b) => point(a.start) - point(b.start));
    const first = primary[0];
    const last = primary.at(-1);
    const overlaps = (start: number, end: number) =>
      slots.find((row) => start < row.end && end > row.start);
    const reserve = (category: Category, label: string, start: number, end: number) => {
      if (start === end) return;
      if (start < awake || end > bedtime || start > end)
        throw new Error(weekday + ': ' + label + ' falls outside your awake hours.');
      const hit = overlaps(start, end);
      if (hit)
        throw new Error(
          weekday +
            ': ' +
            label +
            ' overlaps ' +
            hit.label +
            '. Check your times or travel allowance.',
        );
      slots.push({ start, end, label, category });
      slots.sort((a, b) => a.start - b.start);
    };
    const gaps = (from: number, until: number) => {
      const limit = Math.min(until, bedtime);
      let pointer = Math.max(awake, from);
      const result: { start: number; size: number }[] = [];
      for (const row of slots) {
        const end = Math.min(limit, row.start);
        if (end > pointer) result.push({ start: pointer, size: end - pointer });
        pointer = Math.max(pointer, row.end);
      }
      if (limit > pointer) result.push({ start: pointer, size: limit - pointer });
      return result;
    };
    const place = (
      category: Category,
      label: string,
      length: number,
      from = awake,
      until = bedtime,
      fallback = true,
      protect = false,
    ) => {
      if (!length) return;
      const preferred = gaps(from, until);
      const all = fallback ? gaps(awake, bedtime) : [];
      const pick =
        preferred.find((gap) => gap.size >= length) ??
        all.find((gap) => gap.size >= length) ??
        [...preferred, ...all].sort((a, b) => b.size - a.size)[0];
      const scheduled = Math.min(length, pick?.size ?? 0);
      if (protect && scheduled < length)
        throw new Error(
          weekday +
            ': there is no uninterrupted ' +
            length +
            '-minute window for ' +
            label.toLowerCase() +
            '. Edit the surrounding commitments or duration.',
        );
      if (pick && scheduled) reserve(category, label, pick.start, pick.start + scheduled);
      if (scheduled < length) warnings.push({ day, category, requested: length, scheduled });
    };
    for (const item of sameDay) {
      const start = point(item.start),
        end = point(item.end);
      if (start >= end) throw new Error(weekday + ': ' + item.label + ' must end after it starts.');
      if (
        !slots.some((slot) => slot.start === start && slot.end === end && slot.label === item.label)
      )
        reserve(item.category, item.label, start, end);
    }
    if (first?.travel)
      reserve(
        'travel',
        'Travel to ' + first.label,
        point(first.start) - first.travel,
        point(first.start),
      );
    let arrival = last ? point(last.end) + (last.travel || 0) : awake;
    if (last && config.home) {
      const stated = point(config.home);
      if (stated < arrival)
        throw new Error(
          weekday + ': home arrival does not leave enough time after ' + last.label + '.',
        );
      arrival = stated;
    }
    if (last && arrival > point(last.end))
      reserve('travel', 'Travel home', point(last.end), arrival);
    for (const item of sameDay.filter(({ category }) => category === 'coaching')) {
      if (item.travel) {
        reserve(
          'travel',
          'Travel to ' + item.label,
          point(item.start) - item.travel,
          point(item.start),
        );
        reserve(
          'travel',
          'Travel after ' + item.label,
          point(item.end),
          point(item.end) + item.travel,
        );
      }
    }
    const morningEnd = first ? point(first.start) - first.travel : Math.min(bedtime, awake + 180);
    place('meal', 'Get ready and have breakfast', config.morning, awake, morningEnd, false, true);
    const lunchStart = last ? arrival : Math.min(Math.max(awake, 12 * 60), awake + 240);
    place('meal', 'Lunch and relaxation', config.lunch, lunchStart, bedtime, false, true);
    if (config.dinner) reserve('meal', 'Dinner', point(config.dinner), point(config.dinner) + 30);
    else
      place(
        'meal',
        'Dinner',
        30,
        Math.min(Math.max(awake, 18 * 60), awake + Math.floor((bedtime - awake) * 0.65)),
        bedtime,
        true,
        true,
      );

    const career =
      day < 5
        ? config.career
        : config.weekend === 'custom'
          ? day === 5
            ? config.weekendMinutes.saturday
            : config.weekendMinutes.sunday
          : config.weekend === 'more learning'
            ? Math.min(240, config.career + 30)
            : config.weekend === 'more rest'
              ? Math.floor(config.career / 2)
              : config.career;
    const studyMinutes = Math.min(240, config.study + (config.exam ? 20 : 0));
    place(
      'study',
      config.exam ? 'Academic study and exam revision' : 'Homework and academic self-study',
      studyMinutes,
      arrival,
    );
    const [startHour, endHour] = periodHours[config.period];
    const from = startHour ? point(timeOfDay(startHour * 60)) : awake;
    const until = endHour ? from + (endHour - startHour) * 60 : bedtime;
    place('golden', 'Golden Study Block', career, from, until);
    const learningEnd = slots.find((slot) => slot.category === 'golden')?.end ?? arrival;
    place('recreation', 'Intentional recreational browsing', config.browsing, learningEnd);
    place('game', 'Knowledge game', config.game, learningEnd);
    const [personalStart, personalEnd] = periodHours[config.personal.period];
    const personalFrom = personalStart ? point(timeOfDay(personalStart * 60)) : arrival;
    place(
      'personal',
      config.personal.labels.join(', ').slice(0, 90) || 'Personal time',
      config.personal.minutes,
      personalFrom,
      personalEnd ? personalFrom + (personalEnd - personalStart) * 60 : bedtime,
    );
    if (day >= 5 && config.weekend === 'more rest') place('rest', 'Weekend downtime', 30, arrival);
    return slots.map(({ start, end, category, label }): Activity => ({
      start: timeOfDay(start),
      end: timeOfDay(end),
      category,
      label,
      kind: kinds[category],
    }));
  });
  const invalid = validateWeek(week, wake, sleep);
  if (invalid) throw new Error(invalid);
  return { plan: { settings, week, activityLog: existing.activityLog }, warnings };
}

export function dayDistribution(plan: Plan, day: number) {
  const { wake, sleep } = plan.settings;
  const awake = inAwakeDay(sleep, wake, sleep) - inAwakeDay(wake, wake, sleep);
  const totals = new Map<Category | 'sleep' | 'free', number>();
  let scheduled = 0;
  for (const row of plan.week[day] ?? []) {
    const minutes = activityMinutes(plan, row);
    const category = categoryOf(row);
    totals.set(category, (totals.get(category) ?? 0) + minutes);
    scheduled += minutes;
  }
  totals.set('sleep', 1440 - awake);
  totals.set('free', Math.max(0, awake - scheduled));
  return { scheduled, free: Math.max(0, awake - scheduled), entries: [...totals] };
}

export function activityMinutes(plan: Plan, row: Activity) {
  const { wake, sleep } = plan.settings;
  return inAwakeDay(row.end, wake, sleep) - inAwakeDay(row.start, wake, sleep);
}

export function editScheduledActivity(
  plan: Plan,
  day: number,
  index: number,
  change: Partial<Activity>,
) {
  const rows = plan.week[day];
  const row = rows?.[index];
  if (
    !rows ||
    !row ||
    row.kind === 'commitment' ||
    row.category === 'travel' ||
    row.category === 'meal'
  )
    throw new Error('Edit the routine answers to move a commitment, meal or travel window.');
  const week = plan.week.map((items, offset) =>
    offset === day
      ? orderActivities(
          items.map((item, position) => (position === index ? { ...item, ...change } : item)),
          plan.settings.wake,
          plan.settings.sleep,
        )
      : items,
  );
  const problem = validateWeek(week, plan.settings.wake, plan.settings.sleep);
  if (problem) throw new Error(problem);
  return { ...plan, week };
}
