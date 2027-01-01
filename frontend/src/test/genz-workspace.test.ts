import { describe, expect, it } from 'vitest';
import {
  acceptJourneyAnswer,
  initialJourney,
  interestCategories,
  journeyCareers,
} from '@/features/genz/journey';
import {
  generatePlan,
  getScheduleStatus,
  initialSettings,
  validateWeek,
} from '@/features/workspace/timetable';

describe('Gen Z journey', () => {
  it('keeps only structured answers and makes recommendations from actual interests', () => {
    const prompt = acceptJourneyAnswer(initialJourney, 'Personal check-in', initialSettings);
    const interests = acceptJourneyAnswer(
      prompt,
      'I like coding and making games',
      initialSettings,
    );
    expect(prompt.step).toBe(1);
    expect(prompt.answers).toEqual({});
    expect(interests.step).toBe(2);
    expect(interestCategories(interests.answers)).toEqual([
      'Gaming and problem-solving',
      'Technology and programming',
    ]);
    expect(journeyCareers(interests.answers).map(({ id }) => id)).toContain('games');
  });

  it('keeps fixed overnight activities in the previous waking day and preserves the approved shape', () => {
    const generated = generatePlan({
      ...initialSettings,
      wake: '18:00',
      sleep: '06:00',
      commitments: [{ label: 'Work', start: '22:00', end: '02:00', days: [0] }],
    });
    const { plan } = generated;
    expect(plan.week[0]).toContainEqual({
      label: 'Work',
      start: '22:00',
      end: '02:00',
      kind: 'commitment',
    });
    expect(plan.week[1]?.some((row) => row.label === 'Work')).toBe(false);
    expect(validateWeek(plan.week, '18:00', '06:00')).toBe('');
    const afterMidnight = new Date(2026, 11, 1, 1, 5);
    expect(getScheduleStatus(plan, afterMidnight).current?.label).toBe('Work');
  });

  it('rejects two overlapping commitments instead of dropping one', () => {
    expect(() =>
      generatePlan({
        ...initialSettings,
        commitments: [
          { label: 'Class', start: '09:00', end: '11:00', days: [0] },
          { label: 'Work', start: '10:00', end: '12:00', days: [0] },
        ],
      }),
    ).toThrow('Two activities overlap on Monday.');
  });
});
