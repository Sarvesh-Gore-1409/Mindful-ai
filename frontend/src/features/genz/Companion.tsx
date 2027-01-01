import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { accountError } from '@/features/auth/account-api';
import { buddyChime } from './audio';
import { VoiceControls } from '@/features/workspace/VoiceControls';
import {
  generatePlan,
  settingsSchema,
  weekdays,
  type Settings,
} from '@/features/workspace/timetable';
import {
  acceptJourneyAnswer,
  chatSteps,
  initialJourney,
  interestCategories,
  journeyCareers,
  type Journey,
} from './journey';
import { Avatar } from './Avatar';
import { useGenZWorkspace } from './useGenZWorkspace';

const lastStep = chatSteps.length;
type Workspace = ReturnType<typeof useGenZWorkspace>;

export function Companion() {
  const workspace = useGenZWorkspace();
  const { journey, profile } = workspace;
  const [editStep, setEditStep] = useState<number>();
  const [voice, setVoice] = useState<'speaking' | 'listening'>();
  const current = editStep ?? journey.step;
  const prompt = chatSteps[current];
  const editing = editStep !== undefined;
  const save = (next: Journey) => void workspace.save(next).catch(() => undefined);
  const submit = async (value: string, settings: Settings, estimate?: number) => {
    const next = acceptJourneyAnswer({ ...journey, step: current }, value, settings, estimate);
    await workspace.save(
      editing
        ? { ...next, step: journey.step, approved: journey.approved }
        : {
            ...next,
            started: true,
          },
    );
    setEditStep(undefined);
    buddyChime(next.step === chatSteps.length);
  };
  return (
    <section className="genz-companion" aria-label="Guided setup">
      <Avatar
        state={
          voice ??
          (workspace.pending
            ? 'thinking'
            : workspace.error
              ? 'error'
              : journey.paused
                ? 'resting'
                : 'encouraging')
        }
        appearance={journey.appearance}
      />
      <div className="genz-chat">
        <h2>
          {journey.approved && !editing ? 'Your setup is saved' : 'Build your plan with Mochi'}
        </h2>
        {!editing && !journey.approved && (
          <progress
            className="genz-progress"
            aria-label="Setup progress"
            value={journey.step}
            max={chatSteps.length}
          />
        )}
        {journey.paused && !editing ? (
          <>
            <p>Your answers are saved. Pick up where you left off whenever you’re ready.</p>
            <button
              className="btn-primary self-start"
              type="button"
              disabled={workspace.pending}
              onClick={() => save({ ...journey, paused: false })}
            >
              Resume setup
            </button>
          </>
        ) : prompt ? (
          <StepInput
            key={current}
            journey={journey}
            step={current}
            pending={workspace.pending}
            submit={submit}
            onState={setVoice}
          />
        ) : journey.approved ? (
          <Link to="/dashboard">Return to your dashboard</Link>
        ) : (
          <PlanReview
            workspace={workspace}
            name={profile.previewName || 'friend'}
            onDone={() => buddyChime(true)}
          />
        )}
        {workspace.error && <p role="alert">{accountError(workspace.error)}</p>}
        <div className="workspace-actions genz-chat-actions">
          {editing ? (
            <button
              type="button"
              className="genz-text-button"
              onClick={() => setEditStep(undefined)}
            >
              Cancel edit
            </button>
          ) : (
            !journey.paused &&
            !journey.approved && (
              <button
                type="button"
                className="genz-text-button"
                disabled={workspace.pending}
                onClick={() => save({ ...journey, paused: true })}
              >
                Pause setup
              </button>
            )
          )}
        </div>
        <details className="genz-chat-details">
          <summary>Setup answers and mentor settings</summary>
          <div className="stack">
            <label className="field">
              Setup illustration
              <select
                value={journey.appearance ?? 'peach'}
                disabled={workspace.pending}
                onChange={(event) =>
                  save({ ...journey, appearance: event.target.value as Journey['appearance'] })
                }
              >
                <option value="robot">Mint robot</option>
                <option value="peach">Peach studio</option>
                <option value="campus">Campus studio</option>
              </select>
            </label>
            {chatSteps.slice(1, journey.step).map(({ key, label, question }, index) => (
              <div className="genz-answer" key={key}>
                <span>
                  <strong>{label}</strong> {journey.answers[key] || 'Skipped'}
                </span>
                <button
                  type="button"
                  className="genz-text-button"
                  aria-label={'Edit answer: ' + question}
                  onClick={() => setEditStep(index + 1)}
                >
                  Edit
                </button>
              </div>
            ))}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  className="btn-secondary self-start"
                  type="button"
                  disabled={workspace.pending || journey.step === 0}
                >
                  Restart setup
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Restart your setup?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This clears your saved setup answers. Your career, chat and approved timetable
                    are kept.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      setEditStep(undefined);
                      save({
                        ...initialJourney,
                        appearance: journey.appearance,
                        petSkin: journey.petSkin,
                        privacy: journey.privacy,
                        chat: journey.chat,
                        careerNotes: journey.careerNotes,
                        concepts: journey.concepts,
                      });
                    }}
                  >
                    Restart setup
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </details>
      </div>
    </section>
  );
}

function StepInput({
  journey,
  step,
  pending,
  submit,
  onState,
}: {
  journey: Journey;
  step: number;
  pending: boolean;
  submit: (value: string, settings: Settings, estimate: number | undefined) => Promise<void>;
  onState: (state: 'speaking' | 'listening' | undefined) => void;
}) {
  const prompt = chatSteps[step]!;
  const [value, setValue] = useState(journey.answers[prompt.key] ?? '');
  const [settings, setSettings] = useState(journey.settings);
  const [estimate, setEstimate] = useState(journey.estimated);
  const initialCommitment = journey.settings.commitments[0];
  const [commitment, setCommitment] = useState(
    initialCommitment ?? { label: '', start: '09:00', end: '15:00', days: [0, 1, 2, 3, 4] },
  );
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const choice = prompt.key === 'commitments';
  const isText = step < 5;
  const update = (next: Partial<Settings>) => setSettings({ ...settings, ...next });
  const proceed = async (answer: string, skip = false) => {
    if (sending) return;
    const prepared =
      choice && commitment.label.trim()
        ? { ...settings, commitments: [commitment, ...settings.commitments.slice(1)] }
        : choice
          ? { ...settings, commitments: settings.commitments.slice(1) }
          : settings;
    const parsed = settingsSchema.safeParse(skip ? journey.settings : prepared);
    if (
      !parsed.success ||
      (!skip &&
        prompt.key === 'estimate' &&
        (estimate === undefined || !Number.isInteger(estimate) || estimate > 1440 || estimate < 0))
    ) {
      setError('Check the times, days and minute limits before continuing.');
      return;
    }
    try {
      if (!skip && (choice || prompt.key === 'sleep')) generatePlan(parsed.data);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Check your schedule.');
      return;
    }
    const display =
      prompt.key === 'sleep'
        ? settings.wake + ' wake-up · ' + settings.sleep + ' bedtime'
        : choice
          ? commitment.label
            ? commitment.label + ' · ' + commitment.start + '–' + commitment.end
            : 'No fixed commitment'
          : prompt.key === 'learning'
            ? settings.learning + ' minutes · ' + settings.preferred
            : prompt.key === 'estimate'
              ? estimate + ' minutes estimated'
              : prompt.key === 'target'
                ? settings.recreation + ' minutes' + (answer.trim() ? ' · ' + answer : '')
                : answer;
    setError('');
    setSending(true);
    await submit(skip ? '' : display, parsed.data, skip ? journey.estimated : estimate);
    setSending(false);
  };
  return (
    <form
      className="genz-step stack"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void proceed(value);
      }}
    >
      <p className="genz-stage">
        {prompt.label} · Question {step + 1} of {lastStep}
      </p>
      <h3>{prompt.question}</h3>
      {prompt.suggestions.length > 0 && (
        <div className="workspace-actions" aria-label="Suggested replies">
          {prompt.suggestions.map((option) => (
            <button
              type="button"
              className="landing-chip"
              disabled={pending || sending}
              key={option}
              onClick={() => void proceed(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}
      {isText && (
        <label className="field">
          Your reply
          <input
            maxLength={240}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Type your own answer"
          />
        </label>
      )}
      {prompt.key === 'sleep' && (
        <div className="workspace-group">
          <label className="field">
            Wake-up time
            <input
              type="time"
              required
              value={settings.wake}
              onChange={(e) => update({ wake: e.target.value })}
            />
          </label>
          <label className="field">
            Bedtime
            <input
              type="time"
              required
              value={settings.sleep}
              onChange={(e) => update({ sleep: e.target.value })}
            />
          </label>
        </div>
      )}
      {choice && (
        <>
          <div className="workspace-group">
            <label className="field">
              Commitment
              <input
                maxLength={90}
                placeholder="Classes, work, coaching or an assignment"
                value={commitment.label}
                onChange={(e) => setCommitment({ ...commitment, label: e.target.value })}
              />
            </label>
            <label className="field">
              Start
              <input
                type="time"
                value={commitment.start}
                onChange={(e) => setCommitment({ ...commitment, start: e.target.value })}
              />
            </label>
            <label className="field">
              End
              <input
                type="time"
                value={commitment.end}
                onChange={(e) => setCommitment({ ...commitment, end: e.target.value })}
              />
            </label>
            <label className="field">
              Commute each way (min)
              <input
                type="number"
                min={0}
                max={180}
                value={settings.commute}
                onChange={(e) => update({ commute: e.target.valueAsNumber })}
              />
            </label>
          </div>
          <div className="workspace-actions" aria-label="Commitment days">
            {weekdays.map((day, index) => (
              <button
                className="landing-chip"
                type="button"
                key={day}
                aria-pressed={commitment.days.includes(index)}
                onClick={() =>
                  setCommitment({
                    ...commitment,
                    days: commitment.days.includes(index)
                      ? commitment.days.filter((item) => item !== index)
                      : [...commitment.days, index],
                  })
                }
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>
        </>
      )}
      {prompt.key === 'learning' && (
        <div className="workspace-group">
          <label className="field">
            Learning minutes
            <input
              type="number"
              min={0}
              max={240}
              required
              value={settings.learning}
              onChange={(e) => update({ learning: e.target.valueAsNumber })}
            />
          </label>
          <label className="field">
            Preferred time
            <select
              value={settings.preferred}
              onChange={(e) => update({ preferred: e.target.value as Settings['preferred'] })}
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </label>
        </div>
      )}
      {prompt.key === 'estimate' && (
        <label className="field">
          Estimated minutes per day
          <input
            type="number"
            min={0}
            max={1440}
            value={estimate ?? ''}
            required
            onChange={(e) => setEstimate(e.target.valueAsNumber)}
          />
        </label>
      )}
      {prompt.key === 'target' && (
        <div className="workspace-group">
          <label className="field">
            Target minutes
            <input
              type="number"
              min={0}
              max={240}
              value={settings.recreation}
              required
              onChange={(e) => update({ recreation: e.target.valueAsNumber })}
            />
          </label>
          <label className="field">
            Distractions (optional)
            <input
              value={value}
              maxLength={150}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Social feeds, videos or other apps"
            />
          </label>
        </div>
      )}
      <div className="workspace-actions">
        <button
          type="submit"
          className="btn-primary"
          disabled={pending || sending || (isText && !value.trim())}
        >
          <Send aria-hidden="true" size={16} /> {step === lastStep - 1 ? 'Review my plan' : 'Send'}
        </button>
        <button
          type="button"
          className="genz-text-button"
          disabled={pending || sending}
          onClick={() => void proceed('', true)}
        >
          Skip question
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <details className="genz-voice">
        <summary>Voice options</summary>
        <VoiceControls
          buddy
          text={prompt.question}
          onDictate={(text) => isText && setValue(text.slice(0, 240))}
          allowDictation={isText}
          onState={onState}
        />
      </details>
    </form>
  );
}

function PlanReview({
  workspace,
  name,
  onDone,
}: {
  workspace: Workspace;
  name: string;
  onDone: () => void;
}) {
  const { journey } = workspace;
  const options = journeyCareers(journey.answers);
  const preview = (() => {
    try {
      return generatePlan(journey.settings);
    } catch {
      return null;
    }
  })();
  const approve = async () => {
    try {
      await workspace.save(
        { ...journey, approved: true },
        {
          interests: interestCategories(journey.answers),
          skills: journey.answers.skills ?? '',
          cohort: /school|college|exam/i.test(journey.answers.situation ?? '')
            ? 'student'
            : 'professional',
          hours: journey.settings.preferred,
          duration:
            journey.settings.learning >= 30 ? 30 : journey.settings.learning >= 20 ? 20 : 15,
          reduction: journey.settings.recreation,
        },
      );
      onDone();
    } catch {
      /* Keep the proposal available to retry. */
    }
  };
  return (
    <div className="genz-plan stack">
      <p className="genz-chat-line">
        Thanks, {name}! Here’s a first plan based on what you shared. You can change any part as you
        go.
      </p>
      <ul>
        <li>
          <strong>Career ideas</strong> {options.map(({ title }) => title).join(', ')}
        </li>
        <li>
          <strong>Learning</strong> {journey.settings.learning} minutes, preferably in the{' '}
          {journey.settings.preferred}
        </li>
        <li>
          <strong>Browsing target</strong> {journey.settings.recreation} minutes per day
        </li>
        <li>
          <strong>First objective</strong>{' '}
          {options[0]?.topics[0] ?? 'Try one short practice activity'}
        </li>
        <li>
          <strong>Mind game</strong> {options[0]?.id === 'software' ? 'Code Quest' : 'Logic Master'}
        </li>
      </ul>
      {preview && (
        <details>
          <summary>Preview a day from your draft</summary>
          <ol>
            {preview.plan.week[0]?.slice(0, 8).map((row) => (
              <li key={row.start}>
                <time>{row.start}</time>–<time>{row.end}</time> · {row.label}
              </li>
            ))}
          </ol>
        </details>
      )}
      {preview && (
        <p>
          {preview.plan.week.filter((rows) => rows.length).length} days planned around{' '}
          {journey.settings.commitments.length} fixed commitments. Review the proposed times before
          approving your timetable.
        </p>
      )}
      <div className="workspace-actions">
        <button
          className="btn-primary"
          type="button"
          disabled={workspace.pending}
          onClick={() => void approve()}
        >
          <Sparkles size={16} aria-hidden="true" /> Save preferences
        </button>
        <Link to="/dashboard/timetable?proposal=1">Review weekly timetable</Link>
        <Link to="/dashboard/career">Explore career options</Link>
      </div>
    </div>
  );
}
