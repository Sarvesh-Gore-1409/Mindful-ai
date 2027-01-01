import { describe, expect, it } from 'vitest';
import { advanceDemo, capMs, completedGolden } from '@/features/genz/arcade/allowance';
import { isQuiet } from '@/features/genz/audio';
import { courses, focusScore, pathways } from '@/features/genz/discoveryData';
import { emptyPlan, type Plan } from '@/features/workspace/timetable';

describe('daily arcade allowance', () => {
  const time = (seconds: number) => new Date(2026, 11, 7, 12, 0, seconds);
  it('rejects locked play, counts one session at a time, and pauses without losing a round', () => {
    const locked = advanceDemo(undefined, time(0), false, 'START', 'first');
    expect(locked.owner).toBeNull();
    const opened = advanceDemo(locked, time(1), true, 'START', 'first');
    const occupied = advanceDemo(opened, time(3), true, 'START', 'second');
    expect(occupied.owner).toBe('first');
    const paused = advanceDemo(occupied, time(5), true, 'STOP', 'first');
    const resumed = advanceDemo(paused, time(22), true, 'START', 'second');
    expect(resumed).toMatchObject({ owner: 'second', used: 4000 });
  });
  it('cannot exceed fifteen minutes and resets at local midnight', () => {
    const opened = advanceDemo(undefined, time(0), true, 'START', 'first');
    const final = advanceDemo({ ...opened, used: capMs - 1000 }, time(2), true, 'PULSE', 'first');
    expect(final).toMatchObject({ owner: null, used: capMs });
    expect(advanceDemo(final, new Date(2026, 11, 8), false, 'STATUS')).toMatchObject({
      owner: null,
      used: 0,
    });
  });
  it('requires a completed Golden Study Block today', () => {
    const golden = {
      category: 'golden',
      kind: 'learning',
      label: 'Golden Study Block',
      start: '15:00',
      end: '15:30',
    } as const;
    const plan: Plan = { ...emptyPlan, week: [[golden], [], [], [], [], [], []] };
    expect(completedGolden(plan, time(0))).toBe(false);
    expect(
      completedGolden(
        { ...plan, activityLog: { '2026-12-07|15:00|15:30|learning': 'completed' } },
        time(0),
      ),
    ).toBe(true);
  });
});

describe('personalized dashboard', () => {
  it('ranks career ideas from interests and points every course to a provider', () => {
    const result = pathways({
      subjects: ['Mathematics & logic'],
      hobbies: ['Solving puzzles'],
      priorities: ['Research'],
    });
    expect(result[0]?.id).toBe('data');
    expect(
      result.every((path) =>
        path.courseIds.every((id) => new URL(courses[id].url).protocol === 'https:'),
      ),
    ).toBe(true);
  });
  it('scores recorded evidence only and follows the quiet override', () => {
    expect(focusScore({})).toBeUndefined();
    expect(focusScore({ learning: 0.5, focus: 1, routine: 0.5, browsing: 1 })).toBe(70);
    expect(focusScore({ learning: 0 })).toBe(0);
    expect(isQuiet('auto', true)).toBe(true);
    expect(isQuiet('auto', false)).toBe(false);
    expect(isQuiet('quiet', false)).toBe(true);
    expect(isQuiet('standard', true)).toBe(false);
  });
});
