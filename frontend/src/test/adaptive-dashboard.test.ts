import { describe, expect, it } from 'vitest';
import { buildRoadmap, makeReply } from '@/features/adaptive/conversation';
import { emptyPlan } from '@/features/workspace/timetable';
import { focusScore, learningByDay, usageDaySchema, weekEnding } from '@/features/adaptive/metrics';

describe('adaptive dashboard data', () => {
  it('greets by name and guides each cohort into a concept roadmap', () => {
    expect(makeReply('Hii', 'Avery', 'genX').text).toBe(
      'Hii Avery! 👋 So good to see you! How was your day today?',
    );
    expect(makeReply('Build a roadmap', 'Avery', 'genZ').text).toContain('study goal');
    expect(makeReply('Build a roadmap', 'Avery', 'genX').text).toContain('leadership');
    expect(makeReply('I am not sure', 'Avery', 'freely').action).toBe('interests');
    expect(makeReply('Photography', 'Avery', 'freely', 'interests')).toMatchObject({
      action: 'roadmap',
      subject: 'Photography',
    });
    expect(buildRoadmap('Data analytics').topics).toContain('Write a SQL query');
    expect(makeReply('Make a timetable', 'Avery', 'millennial')).toMatchObject({
      action: 'schedule',
      text: expect.stringContaining('work'),
    });
  });

  it('uses actual dated learning records, including completed blocks that end after midnight', () => {
    expect(
      learningByDay({
        ...emptyPlan,
        activityLog: {
          '2026-12-01|23:40|00:10|learning': 'completed',
          '2026-12-01|12:00|12:30|learning': 'skipped',
          '2026-12-02|12:00|12:20|learning': 'completed',
          '2026-12-02|12:20|12:50|commitment': 'completed',
        },
      }),
    ).toEqual({ '2026-12-01': 30, '2026-12-02': 20 });
    expect(weekEnding(new Date(2026, 11, 6)).map(({ key }) => key)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(focusScore(0, 0, 25, 20)).toBeUndefined();
    expect(focusScore(20, 100, 40, 20)).toBe(70);
    expect(usageDaySchema.safeParse({ phone: 45, social: 46, learning: 30 }).success).toBe(false);
  });
});
