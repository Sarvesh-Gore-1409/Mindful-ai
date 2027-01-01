import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, CalendarDays, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { accountError } from '@/features/auth/account-api';
import { ConversationGuidance } from '@/features/career/GuidancePanels';
import { useWorkspace } from '@/features/auth/workspace';
import type { Experience } from '@/features/onboarding/experience-data';
import {
  emptyPlan,
  generatePlan,
  localDayKey,
  planSchema,
  settingsSchema,
  weekdays,
  type Plan,
} from '@/features/workspace/timetable';
import { chatSchema, coaching, makeReply, type Message } from './conversation';
import { RoadmapCard } from './RoadmapCard';

const initial = { messages: [] as Message[] };

export function AdaptiveCompanion({ name, cohort }: { name: string; cohort: Experience }) {
  const conversation = useWorkspace('companion', chatSchema, initial);
  const [text, setText] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const { messages } = conversation.value;
  const last = messages.at(-1);
  const actions =
    last?.action === 'interests'
      ? coaching[cohort].interests
      : ['Build a roadmap', 'Explore interests', 'Make a timetable'];

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  const send = async (value: string) => {
    const clean = value.trim();
    if (!clean || saving.current) return;
    saving.current = true;
    try {
      await conversation.save({
        messages: [
          ...messages.slice(-18),
          { speaker: 'user', text: clean },
          makeReply(clean, name, cohort, last?.action),
        ],
      });
      setText('');
    } catch {
      // Keep the draft available for retry.
    } finally {
      saving.current = false;
    }
  };

  return (
    <section className="adaptive-panel adaptive-companion" aria-labelledby="adaptive-chat-title">
      <header className="adaptive-section-head">
        <span className="adaptive-icon">
          <Bot size={21} aria-hidden="true" />
        </span>
        <div>
          <h2 id="adaptive-chat-title">Mindful Bot</h2>
          <p>Guided companion</p>
        </div>
      </header>
      <div
        className="adaptive-chat-log"
        role="log"
        aria-label="Conversation with Mindful Bot"
        ref={log}
        tabIndex={0}
      >
        <p className="adaptive-message" aria-label="Mindful Bot">
          Hi {name}! {coaching[cohort].goal}
        </p>
        {messages.map((message, index) => (
          <div key={index}>
            <p className="adaptive-message" data-speaker={message.speaker}>
              <strong>{message.speaker === 'bot' ? 'Mindful Bot' : 'You'}</strong>
              {message.text}
            </p>
            {message.action === 'roadmap' && message.subject && (
              <>
                <RoadmapCard subject={message.subject} />
                {index === messages.length - 1 && <ConversationGuidance roadmap />}
              </>
            )}
            {message.action === 'interests' && index === messages.length - 1 && <ConversationGuidance />}
            {message.action === 'schedule' && index === messages.length - 1 && (
              <ScheduleCard key={index} cohort={cohort} />
            )}
          </div>
        ))}
      </div>
      <div className="adaptive-pills" aria-label="Ideas for your next message">
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            className="landing-chip"
            disabled={conversation.pending}
            onClick={() => void send(action)}
          >
            {action}
          </button>
        ))}
      </div>
      <form
        className="adaptive-compose"
        onSubmit={(event) => {
          event.preventDefault();
          void send(text);
        }}
      >
        <label className="sr-only" htmlFor="adaptive-message">
          Message Mindful Bot
        </label>
        <input
          id="adaptive-message"
          placeholder="Tell me what’s on your mind…"
          value={text}
          maxLength={240}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          type="submit"
          className="landing-btn"
          aria-label="Send message"
          disabled={conversation.pending || !text.trim()}
        >
          <Send size={18} aria-hidden="true" />
        </button>
      </form>
      {conversation.error && <p role="alert">{accountError(conversation.error)}</p>}
    </section>
  );
}

function ScheduleCard({ cohort }: { cohort: Experience }) {
  const timetable = useWorkspace('timetable', planSchema, emptyPlan);
  const [draft, setDraft] = useState<{ plan: Plan; omitted: string[] }>();
  const [day, setDay] = useState(0);
  const [error, setError] = useState('');
  const [showPlan, setShowPlan] = useState(() => timetable.present);
  const propose = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const days = form.getAll('days').map(Number);
    const config = settingsSchema.safeParse({
      ...timetable.value.settings,
      commitments: [
        ...timetable.value.settings.commitments,
        { label: form.get('label'), start: form.get('start'), end: form.get('end'), days },
      ],
    });
    if (!config.success) {
      setError(
        'Add a name, a start and end time, and at least one day. The timetable supports up to 14 commitments.',
      );
      return;
    }
    try {
      const next = generatePlan(config.data);
      setDay(days[0] ?? 0);
      setDraft(next);
      setError('');
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Choose non-overlapping times within your awake hours.',
      );
    }
  };

  return (
    <article className="adaptive-chat-card stack">
      <h3>
        <CalendarDays size={19} aria-hidden="true" />{' '}
        {showPlan ? 'Timetable saved' : 'Build your daily schedule'}
      </h3>
      {showPlan ? (
        <div className="adaptive-pills">
          <Link to="/dashboard/timetable">Open your updated timetable</Link>
          <button type="button" className="landing-chip" onClick={() => setShowPlan(false)}>
            Add a commitment
          </button>
        </div>
      ) : draft ? (
        <>
          <div className="field">
            <label htmlFor="preview-timetable-day">Preview day</label>
            <select
              id="preview-timetable-day"
              value={day}
              onChange={(event) => setDay(Number(event.target.value))}
            >
              {weekdays.map((label, index) => (
                <option key={label} value={index}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <ScheduleRows rows={draft.plan.week[day] ?? []} />
          {draft.omitted.length > 0 && (
            <details>
              <summary>Blocks that didn’t fit</summary>
              <ul>
                {draft.omitted.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </details>
          )}
          {timetable.present && (
            <p>
              Saving replaces the scheduled blocks with this generated week and keeps your activity
              history.
            </p>
          )}
          <div className="adaptive-pills">
            <button
              type="button"
              className="landing-btn"
              disabled={timetable.pending}
              onClick={() => {
                void timetable
                  .save({ ...draft.plan, activityLog: timetable.value.activityLog })
                  .then(() => {
                    setError('');
                    setDraft(undefined);
                    setShowPlan(true);
                  })
                  .catch((error: unknown) => setError(accountError(error)));
              }}
            >
              {timetable.pending ? 'Saving…' : 'Save timetable'}
            </button>
            <button
              type="button"
              className="landing-btn secondary"
              onClick={() => {
                setDraft(undefined);
                setError('');
              }}
            >
              Change timings
            </button>
          </div>
        </>
      ) : (
        <form className="stack" onSubmit={propose}>
          <label className="field">
            Commitment{' '}
            <input
              name="label"
              required
              maxLength={90}
              defaultValue={coaching[cohort].commitment}
            />
          </label>
          <div className="adaptive-pills">
            <label className="field">
              Start time <input name="start" type="time" required />
            </label>
            <label className="field">
              End time <input name="end" type="time" required />
            </label>
          </div>
          <fieldset className="adaptive-days">
            <legend>Repeats on</legend>
            {weekdays.map((label, index) => (
              <label key={label}>
                <input name="days" type="checkbox" value={index} defaultChecked={index < 5} />{' '}
                {label.slice(0, 3)}
              </label>
            ))}
          </fieldset>
          <p>
            Uses your current awake hours ({timetable.value.settings.wake}–
            {timetable.value.settings.sleep}).{' '}
            <Link to="/dashboard/timetable">Adjust awake hours</Link>
          </p>
          <button className="landing-btn secondary self-start" type="submit">
            Preview my schedule
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

export function ScheduleRows({ rows }: { rows: Plan['week'][number] }) {
  if (!rows.length) return <p>No blocks scheduled for this day.</p>;
  return (
    <ul className="adaptive-schedule">
      {rows.map((row) => (
        <li key={row.start + row.end + row.kind}>
          <span>
            <time>{row.start}</time>–<time>{row.end}</time>
          </span>
          <span>{row.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function TodayWidget() {
  const timetable = useWorkspace('timetable', planSchema, emptyPlan);
  const now = new Date();
  const today = timetable.value.week[(now.getDay() + 6) % 7] ?? [];
  return (
    <section className="adaptive-panel stack" aria-labelledby="adaptive-today-title">
      <header className="adaptive-section-head">
        <span className="adaptive-icon">
          <CalendarDays size={21} aria-hidden="true" />
        </span>
        <div>
          <h2 id="adaptive-today-title">Today’s timetable</h2>
          <p>
            <time dateTime={localDayKey(now)}>
              {new Intl.DateTimeFormat(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }).format(now)}
            </time>
          </p>
        </div>
      </header>
      {timetable.present ? (
        <ScheduleRows rows={today} />
      ) : (
        <p>Ask Mindful Bot for a timetable or add your first commitments in the planner.</p>
      )}
      <Link to="/dashboard/timetable">Open timetable</Link>
    </section>
  );
}
