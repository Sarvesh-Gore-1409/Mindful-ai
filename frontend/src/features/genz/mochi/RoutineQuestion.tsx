import { useState, type FormEvent } from 'react';
import {
  personalOptions,
  statuses,
  statusLabels,
  studyPeriods,
  workDays,
  type RoutineAnswers,
  type RoutineKey,
} from '@/features/workspace/goalRoutine';
import { weekdays } from '@/features/workspace/timetable';

const careerChoices = [
  'Software Developer',
  'Game Developer',
  'AI/ML Engineer',
  'Cybersecurity Professional',
  'UI/UX Designer',
  'Doctor',
  'Engineer',
  'Entrepreneur',
  'Content Creator',
  'Researcher',
];
function questionText(key: RoutineKey, goal: string, status: RoutineAnswers['status']) {
  const fixed =
    status === 'school' || status === 'college'
      ? 'What are your school or college hours?'
      : status === 'work'
        ? 'What hours do you usually work?'
        : 'What regular commitments should we work around?';
  return {
    goal: goal
      ? 'Would you like to plan around ' + goal + '?'
      : 'What would you love to become or achieve?',
    interests: 'What subjects, hobbies, or problems would you enjoy exploring?',
    level: 'How much experience do you already have with your goal?',
    status: 'Are you studying, working, or exploring something new?',
    wake: 'What time do you usually wake up?',
    morning: 'How long do you need to get ready and eat breakfast?',
    commitments: fixed,
    commute: 'How many minutes do you need to reach your first commitment?',
    home: 'What time do you usually reach home?',
    lunch: 'How much time would you like for lunch and rest?',
    coaching: 'Do you attend coaching, tuition, CCG or online classes?',
    sessions: 'When are your extra classes? Choose times and the days they repeat.',
    study: 'How much time do you want for assignments and self-study?',
    exam: 'Would you like extra revision time for an upcoming exam?',
    career: 'How much time would you like for ' + (goal || 'career skills') + '?',
    period: 'When do you prefer to learn a new skill?',
    browsing: 'How much time would you like for social media or other digital downtime?',
    game: 'Would you like to plan a short educational game?',
    personal: 'Which offline activities would you like to protect?',
    dinner: 'When do you usually eat dinner?',
    sleep: 'What time would you like to go to sleep?',
    weekend: 'How would you like your weekends to feel?',
    weekendMinutes: 'How much career learning fits each weekend day?',
  }[key];
}

const timingPresets: Partial<Record<RoutineKey, string[]>> = {
  wake: ['05:30', '06:00', '06:30', '07:00', '07:30', '08:00'],
  home: ['14:30', '15:00', '15:30', '16:00', '16:30'],
  dinner: ['18:30', '19:00', '19:30', '20:00', '20:30'],
  sleep: ['21:30', '22:00', '22:30', '23:00', '23:30'],
};
const durations: Partial<Record<RoutineKey, number[]>> = {
  morning: [30, 45, 60, 90],
  commute: [0, 15, 30, 45, 60],
  lunch: [30, 45, 60, 90],
  study: [0, 30, 60, 90, 120, 180],
  career: [15, 30, 45, 60, 90],
  browsing: [0, 15, 30, 45, 60, 90],
  game: [0, 5, 10, 15],
};
type Window = NonNullable<RoutineAnswers['sessions']>[number];
const startTimes = [
  ['07:30', '13:30'],
  ['08:00', '14:00'],
  ['08:30', '14:30'],
  ['09:00', '15:00'],
  ['10:00', '16:00'],
];
const coachingTimes = [
  ['15:00', '17:00'],
  ['16:00', '18:00'],
  ['17:00', '19:00'],
  ['18:00', '20:00'],
];

export function RoutineQuestion({
  field,
  answers,
  suggestedGoal,
  baseline,
  pending,
  back,
  answer,
}: {
  field: RoutineKey;
  answers: Required<RoutineAnswers>;
  suggestedGoal: string;
  baseline?: number;
  pending: boolean;
  back: () => void;
  answer: (value: unknown) => void;
}) {
  const [entry, setEntry] = useState(() => String(answers[field] ?? ''));
  const [windows, setWindows] = useState<Window[]>(() =>
    field === 'sessions'
      ? answers.sessions
      : answers.commitments.map((item) => ({ ...item, travel: 0 })),
  );
  const [personal, setPersonal] = useState(
    answers.personal.labels.filter((item) => personalOptions.some((option) => option === item)),
  );
  const day = field === 'sessions' || field === 'commitments';
  const optional: Partial<Record<RoutineKey, unknown>> = {
    goal: '',
    interests: '',
    home: '',
    dinner: '',
    sessions: [],
    commitments: [],
    game: 0,
    personal: { labels: [], minutes: 0, period: 'find a time' },
  };
  const suggestion = field === 'goal' ? answers.goal || suggestedGoal : answers.goal;
  const options: Partial<Record<RoutineKey, [string, string][]>> = {
    goal: [
      ...(suggestion ? [[suggestion, 'Continue with ' + suggestion] as [string, string]] : []),
      ...careerChoices.map((name): [string, string] => [name, name]),
      ['', 'I’m still deciding'],
    ],
    status: statuses.map((value) => [value, statusLabels[value]]),
    level: [
      ['beginner', 'I’m getting started'],
      ['some practice', 'I’ve practiced a little'],
      ['project experience', 'I’ve completed a project'],
    ],
    coaching: [
      ['no', 'No extra classes'],
      ['in person', 'In-person coaching'],
      ['online', 'Online classes'],
      ['selected days', 'Selected days'],
    ],
    exam: [
      ['true', 'Include 20 minutes of revision'],
      ['false', 'Keep my usual study time'],
    ],
    period: studyPeriods.map((option) => [
      option,
      option === 'find a time' ? 'Find a suitable time' : option,
    ]),
    weekend: [
      ['same', 'Same routine'],
      ['more learning', 'More career learning'],
      ['more rest', 'More downtime'],
      ['custom', 'Different Saturday and Sunday'],
    ],
  };
  const minuteOptions = durations[field];
  const timeOptions = timingPresets[field];
  const defaultLabel =
    field === 'sessions'
      ? answers.coaching === 'online'
        ? 'Online class'
        : 'Coaching or tuition'
      : answers.status === 'work'
        ? 'Work'
        : answers.status === 'school'
          ? 'School'
          : answers.status === 'college'
            ? 'College'
            : 'Fixed commitment';
  const submitted = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (day) {
      answer(
        field === 'sessions'
          ? windows
          : windows.map(({ label, start, end, days }) => ({ label, start, end, days })),
      );
    } else if (field === 'personal') {
      const other = String(data.get('other') ?? '').trim();
      const labels = [...personal, ...(other ? [other] : [])].slice(0, 6);
      answer({
        labels,
        minutes: labels.length ? Number(data.get('personalMinutes')) : 0,
        period: String(data.get('personalPeriod')),
      });
    } else if (field === 'weekendMinutes') {
      answer({ saturday: Number(data.get('saturday')), sunday: Number(data.get('sunday')) });
    } else if (minuteOptions) answer(Number(entry));
    else if (field === 'exam') answer(entry === 'true');
    else answer(entry.trim());
  };
  const add = (start: string, end: string) =>
    setWindows([
      ...windows,
      {
        label: defaultLabel,
        start,
        end,
        days: [...workDays],
        travel: 0,
      },
    ]);
  const update = (index: number, patch: Partial<Window>) =>
    setWindows(windows.map((item, at) => (at === index ? { ...item, ...patch } : item)));

  return (
    <form className="routine-question stack" onSubmit={submitted}>
      <strong>{questionText(field, suggestion, answers.status)}</strong>
      {field === 'browsing' && baseline !== undefined && (
        <p>
          Your manual estimates averaged {baseline} min on logged days this week. You can keep that
          target or try a small reduction.
        </p>
      )}
      {(options[field] || minuteOptions || timeOptions) && (
        <div className="mochi-card-actions routine-pills">
          {(
            options[field] ??
            minuteOptions?.map((value): [string, string] => [String(value), value + ' min']) ??
            timeOptions?.map((value): [string, string] => [value, value]) ??
            []
          ).map(([value, label], index) => (
            <button
              type="button"
              key={label + index}
              aria-pressed={entry.toLowerCase() === value.toLowerCase()}
              onClick={() => setEntry(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {field === 'browsing' && baseline !== undefined && (
        <div className="mochi-card-actions">
          {[0, 15, 30].map((cut) => (
            <button
              key={cut}
              type="button"
              onClick={() => setEntry(String(Math.max(0, Math.min(240, baseline - cut))))}
            >
              {cut ? 'Reduce by ' + cut + ' min' : 'Keep my current routine'}
            </button>
          ))}
        </div>
      )}
      {timeOptions && (
        <label className="field">
          Custom time
          <input
            type="time"
            required={field === 'wake' || field === 'sleep'}
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
          />
        </label>
      )}
      {minuteOptions && (
        <label className="field">
          Custom minutes
          <input
            type="number"
            required
            min={0}
            max={field === 'game' ? 30 : field === 'commute' ? 180 : 240}
            value={entry}
            onChange={(event) => setEntry(event.target.value)}
          />
        </label>
      )}
      {(field === 'goal' || field === 'interests') && (
        <label className="field">
          {field === 'goal' ? 'Write your own goal' : 'Tell Mochi what you enjoy'}
          <input
            value={entry}
            maxLength={field === 'goal' ? 80 : 160}
            onChange={(event) => setEntry(event.target.value)}
          />
        </label>
      )}
      {day && (
        <>
          <div className="mochi-card-actions">
            {(field === 'sessions' ? coachingTimes : startTimes).map(
              ([start = '09:00', end = '15:00']) => (
                <button
                  key={start}
                  type="button"
                  disabled={windows.length >= 6}
                  onClick={() => add(start, end)}
                >
                  {start}–{end}
                </button>
              ),
            )}
          </div>
          {windows.map((item, index) => (
            <fieldset className="routine-window stack" key={index}>
              <legend>{index === 0 ? 'First time range' : 'Time range ' + (index + 1)}</legend>
              <label className="field">
                Activity name
                <input
                  required
                  maxLength={70}
                  value={item.label}
                  onChange={(e) => update(index, { label: e.target.value })}
                />
              </label>
              <div className="mochi-card-actions">
                <label className="field">
                  Start time
                  <input
                    required
                    type="time"
                    value={item.start}
                    onChange={(e) => update(index, { start: e.target.value })}
                  />
                </label>
                <label className="field">
                  End time
                  <input
                    required
                    type="time"
                    value={item.end}
                    onChange={(e) => update(index, { end: e.target.value })}
                  />
                </label>
                {field === 'sessions' && (
                  <label className="field">
                    Commute each way (min)
                    <input
                      required
                      type="number"
                      min={0}
                      max={120}
                      value={item.travel}
                      onChange={(e) => update(index, { travel: Number(e.target.value) })}
                    />
                  </label>
                )}
              </div>
              <div className="mochi-card-actions" aria-label="Applicable weekdays">
                {weekdays.map((name, pos) => (
                  <label key={name}>
                    <input
                      type="checkbox"
                      checked={item.days.includes(pos)}
                      onChange={(e) =>
                        update(index, {
                          days: e.target.checked
                            ? [...item.days, pos].sort()
                            : item.days.filter((value) => value !== pos),
                        })
                      }
                    />{' '}
                    {name.slice(0, 3)}
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setWindows(windows.filter((_, pos) => pos !== index))}
              >
                Remove time range
              </button>
            </fieldset>
          ))}
          <button
            type="button"
            disabled={windows.length >= 6}
            onClick={() => add('09:00', '15:00')}
          >
            Add custom timings or different days
          </button>
        </>
      )}
      {field === 'personal' && (
        <>
          <div className="mochi-card-actions routine-pills">
            {personalOptions.map((name) => (
              <button
                type="button"
                key={name}
                aria-pressed={personal.includes(name)}
                disabled={personal.length >= 6 && !personal.includes(name)}
                onClick={() =>
                  setPersonal(
                    personal.includes(name)
                      ? personal.filter((item) => item !== name)
                      : [...personal, name],
                  )
                }
              >
                {name}
              </button>
            ))}
          </div>
          <label className="field">
            Other activity
            <input
              name="other"
              maxLength={30}
              defaultValue={answers.personal.labels.find(
                (item) => !personalOptions.some((option) => option === item),
              )}
            />
          </label>
          <label className="field">
            Time for these activities (min)
            <input
              name="personalMinutes"
              type="number"
              min={0}
              max={240}
              required
              defaultValue={answers.personal.minutes || 20}
            />
          </label>
          <label className="field">
            Preferred time
            <select name="personalPeriod" defaultValue={answers.personal.period}>
              {studyPeriods.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {field === 'weekendMinutes' && (
        <div className="mochi-card-actions">
          <label className="field">
            Saturday (min)
            <input
              name="saturday"
              required
              type="number"
              min={0}
              max={240}
              defaultValue={answers.weekendMinutes.saturday}
            />
          </label>
          <label className="field">
            Sunday (min)
            <input
              name="sunday"
              required
              type="number"
              min={0}
              max={240}
              defaultValue={answers.weekendMinutes.sunday}
            />
          </label>
        </div>
      )}
      <div className="mochi-card-actions">
        <button type="button" onClick={back}>
          Back
        </button>
        {field in optional && (
          <button disabled={pending} type="button" onClick={() => answer(optional[field])}>
            Skip
          </button>
        )}
        <button type="submit" disabled={pending}>
          {pending ? 'Saving answer…' : 'Continue'}
        </button>
      </div>
    </form>
  );
}
