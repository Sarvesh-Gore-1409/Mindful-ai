import { describe, expect, it } from 'vitest';
import {
  activeQuestions,
  initialRoutine,
  recordRoutineAnswer,
  routineIssue,
  routineSchema,
  type Routine,
  type RoutineAnswers,
} from '@/features/workspace/goalRoutine';
import {
  activityMinutes,
  dayDistribution,
  editScheduledActivity,
  generateGoalPlan,
} from '@/features/workspace/goalScheduler';
import { emptyPlan, rescheduleLog, validateWeek, type Plan } from '@/features/workspace/timetable';
import { learningTrack, matchVideos, videoPlan } from '@/features/genz/mochi/learningCatalog';

const college: RoutineAnswers = {
  goal: 'Software Developer',
  level: 'beginner',
  status: 'college',
  wake: '06:30',
  morning: 45,
  commitments: [{ label: 'College', start: '09:00', end: '15:00', days: [0, 1, 2, 3, 4] }],
  commute: 30,
  home: '15:30',
  lunch: 45,
  coaching: 'selected days',
  sessions: [{ label: 'CCG coaching', start: '17:00', end: '19:00', days: [0, 2], travel: 0 }],
  study: 30,
  exam: false,
  career: 45,
  period: 'evening',
  browsing: 30,
  game: 10,
  personal: { labels: ['Walking'], minutes: 20, period: 'find a time' },
  dinner: '20:00',
  sleep: '22:30',
  weekend: 'custom',
  weekendMinutes: { saturday: 75, sunday: 20 },
};
const ready = (answers: RoutineAnswers = college): Routine => ({
  ...initialRoutine,
  answers,
  cursor: 'preview',
  done: activeQuestions(answers),
  timeZone: 'Asia/Kolkata',
});

describe('goal-oriented routine and scheduling', () => {
  it('branches for travel, coaching and weekends and restores the next unanswered question', () => {
    const values = {
      ...college,
      coaching: 'no' as const,
      commitments: [],
      weekend: 'same' as const,
    };
    expect(activeQuestions(values)).not.toContain('sessions');
    expect(activeQuestions(values)).not.toContain('commute');
    expect(activeQuestions(values)).not.toContain('weekendMinutes');
    const saved = recordRoutineAnswer(ready(), 'coaching', 'no');
    expect(saved.answers.sessions).toBeUndefined();
    expect(saved.done).not.toContain('sessions');
    const change = recordRoutineAnswer(ready(), 'status', 'work');
    expect(change.answers.commitments).toBeUndefined();
    expect(change.done).not.toContain('home');
    expect(change.cursor).toBe('commitments');
    expect(routineSchema.parse(JSON.parse(JSON.stringify(change)))).toEqual(change);
  });

  it('reserves travel, lunch and fixed commitments before planning academic study and career learning', () => {
    const { plan, warnings } = generateGoalPlan(ready());
    const monday = plan.week[0]!;
    expect(warnings).toEqual([]);
    expect(validateWeek(plan.week, plan.settings.wake, plan.settings.sleep)).toBe('');
    expect(monday).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: 'College', start: '09:00', end: '15:00' }),
        expect.objectContaining({ label: 'Travel home', start: '15:00', end: '15:30' }),
        expect.objectContaining({ label: 'Lunch and relaxation', start: '15:30', end: '16:15' }),
        expect.objectContaining({ label: 'CCG coaching', start: '17:00', end: '19:00' }),
        expect.objectContaining({ category: 'golden', start: '19:00', end: '19:45' }),
        expect.objectContaining({ category: 'game' }),
      ]),
    );
    expect(plan.week[1]!.some(({ label }) => label === 'CCG coaching')).toBe(false);
    expect(plan.week[5]!.some(({ label }) => label === 'College')).toBe(false);
    expect(
      [0, 5, 6].map((i) =>
        activityMinutes(
          plan,
          plan.week[i]!.find(({ category }) => category === 'golden')!,
        ),
      ),
    ).toEqual([45, 75, 20]);
    expect(dayDistribution(plan, 0).entries.reduce((sum, [, value]) => sum + value, 0)).toBe(1440);
    expect(plan.settings.goal).toBe('Software Developer');
  });

  it('reports impossible arrival, overlapping classes and insufficient flexible time', () => {
    expect(routineIssue({ ...college, home: '14:30' }, 'home', '06:30')).toContain(
      'finishes after',
    );
    expect(() => generateGoalPlan(ready({ ...college, home: '15:15' }))).toThrow(
      /enough time after College/,
    );
    expect(() =>
      generateGoalPlan(
        ready({
          ...college,
          sessions: [
            { label: 'Conflicting class', start: '14:30', end: '16:00', days: [0], travel: 0 },
          ],
        }),
      ),
    ).toThrow(/overlaps College/);
    const limited = generateGoalPlan(
      ready({
        ...college,
        wake: '07:00',
        sleep: '12:00',
        morning: 15,
        lunch: 15,
        dinner: '',
        career: 240,
        commitments: [],
        sessions: [],
        coaching: 'no',
        study: 180,
        game: 0,
        browsing: 0,
      }),
    );
    expect(limited.warnings).toContainEqual(
      expect.objectContaining({ day: 0, category: 'golden', requested: 240 }),
    );
    expect(validateWeek(limited.plan.week, '07:00', '12:00')).toBe('');
  });

  it('preserves earlier fixed activities and rejects edits that overlap an approved commitment', () => {
    const existing: Plan = {
      ...emptyPlan,
      week: emptyPlan.week.map((rows, day) =>
        day ? rows : [{ label: 'Appointment', start: '07:45', end: '08:10', kind: 'commitment' }],
      ),
      activityLog: { '2026-12-07|07:45|08:10|commitment': 'completed' },
    };
    const { plan } = generateGoalPlan(ready(), existing);
    expect(plan.settings.commitments).toContainEqual(
      expect.objectContaining({ label: 'Appointment' }),
    );
    expect(plan.activityLog).toEqual(existing.activityLog);
    const index = plan.week[0]!.findIndex(({ category }) => category === 'golden');
    expect(() => editScheduledActivity(plan, 0, index, { start: '17:30', end: '18:15' })).toThrow(
      /overlap/,
    );
    const updated = editScheduledActivity(plan, 0, index, { start: '19:05', end: '19:45' });
    expect(rescheduleLog(plan, updated, new Date(2026, 11, 7))).toEqual({ '2026-12-07': 1 });
  });

  it('matches sourced videos against the approved duration and splits longer lectures', () => {
    const track = learningTrack('Software Developer', '');
    expect(matchVideos(track.videos, 'Programming fundamentals', 15)[0]?.id).toBe('DHjqpvDnNGE');
    expect(videoPlan(2897, 25)).toEqual({ fits: false, watch: 20, practice: 5, parts: 3 });
    expect(videoPlan(156, 25)).toEqual({ fits: true, watch: 3, practice: 22, parts: 1 });
    expect(learningTrack('AI/ML Engineer', '').topics).toContain('Model evaluation');
  });
});
