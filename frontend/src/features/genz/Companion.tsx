import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Send, Sparkles } from 'lucide-react';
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
import { useRewards } from '@/store/gamification-preview.store';
import { accountError } from '@/features/auth/account-api';
import { buddyChime, useBuddyAudio } from './audio';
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
  type AvatarState,
  type Journey,
} from './journey';
import { Avatar } from './Avatar';
import { actions, getGuidedReply } from './assistant';
import { useGenZWorkspace } from './useGenZWorkspace';

const lastStep = chatSteps.length;
type Workspace = ReturnType<typeof useGenZWorkspace>;
export function Companion({
  compact = false,
  floating = false,
}: {
  compact?: boolean;
  floating?: boolean;
}) {
  const workspace = useGenZWorkspace();
  const { journey, profile } = workspace;
  const events = useRewards((state) => state.events);
  const [params] = useSearchParams();
  const [editStep, setEditStep] = useState<number>();
  const [chat, setChat] = useState(() => params.has('topic'));
  const lines = journey.chat ?? [];
  const [voice, setVoice] = useState<'speaking' | 'listening'>();
  const [feedback, setFeedback] = useState<AvatarState>();
  const current = editStep ?? journey.step;
  const prompt = chatSteps[current];
  const topic = params.get('topic')?.slice(0, 100) || '';
  const talk = floating || chat || (journey.approved && editStep === undefined);
  const latest = lines.at(-1)?.content;
  const state: AvatarState =
    voice ??
    (workspace.pending
      ? 'thinking'
      : workspace.error
        ? 'error'
        : journey.paused && !talk
          ? 'resting'
          : (feedback ??
            (journey.step === 0 ? 'greeting' : journey.approved ? 'idle' : 'encouraging')));
  const name = profile.previewName || 'there';
  const pause = async (value: boolean) => {
    try {
      await workspace.save({ ...journey, paused: value });
      setChat(false);
    } catch {
      /* A failed save keeps the current step open. */
    }
  };
  const record = async (value: string) => {
    const clean = value.trim().slice(0, 240);
    if (!clean || workspace.pending) return false;
    buddyChime();
    const reply = getGuidedReply({
      message: clean,
      topic,
      hinglish: useBuddyAudio.getState().language !== 'en-US',
      previous: [...lines].reverse().find((line) => line.role === 'You')?.content,
      career: profile.target,
      completedFocus: Object.values(events).filter((kind) => kind === 'focus').length,
      milestones: Object.values(events).filter((kind) => kind === 'milestone').length,
    });
    try {
      await workspace.save({
        ...journey,
        chat: [
          ...lines.slice(-14),
          { role: 'You', content: clean },
          { role: 'Mira', content: reply.content.slice(0, 400), actionId: reply.actionId },
        ],
      });
      setFeedback(reply.avatar);
      buddyChime(true);
      return true;
    } catch {
      return false;
    }
  };
  const submit = async (value: string, settings: Settings, estimate: number | undefined) => {
    const next = acceptJourneyAnswer({ ...journey, step: current }, value, settings, estimate);
    try {
      await workspace.save(
        editStep === undefined ? next : { ...next, step: journey.step, approved: journey.approved },
      );
      setEditStep(undefined);
      setFeedback(next.step === lastStep ? 'celebrating' : 'encouraging');
      buddyChime(next.step === lastStep);
    } catch {
      /* The saved step stays on screen when the write fails. */
    }
  };
  const reset = async () => {
    try {
      await workspace.save({
        ...initialJourney,
        appearance: journey.appearance,
        privacy: journey.privacy,
        chat: journey.chat,
        careerNotes: journey.careerNotes,
      });
      setEditStep(undefined);
      setChat(false);
      setFeedback(undefined);
    } catch {
      /* Keep answers if the reset request fails. */
    }
  };
  const context =
    journey.step === 0
      ? 'Hey, ' +
        name +
        '! It’s so nice to meet you. Welcome to MindfulStep AI! I can help you explore careers, plan your day, and build healthier digital habits.'
      : journey.step === 2 && /gam/i.test(journey.answers.interests ?? '')
        ? 'Games can involve strategy, creativity, teamwork, or building things. Which part pulls you in?'
        : journey.step === 4 && journey.answers.situation
          ? 'I’ll keep “' + journey.answers.situation + '” in mind while we explore your options.'
          : '';
  return (
    <section className="genz-companion" aria-label="Mira, MindfulStep companion">
      <Avatar state={state} appearance={journey.appearance} />
      <div className="genz-chat">
        <header className="genz-card-head">
          <div>
            <span className="genz-kicker">MindfulStep companion · Guided replies</span>
            <h2>
              {talk
                ? 'Chat with Mira'
                : journey.paused
                  ? 'Your setup is paused'
                  : 'Build your plan with Mira'}
            </h2>
          </div>
          {compact && (
            <Link
              className="genz-icon-link"
              to="/dashboard/assistant"
              aria-label="Expand conversation"
            >
              <ArrowUpRight size={19} />
            </Link>
          )}
        </header>
        {!talk && !journey.paused && editStep === undefined && (
          <progress
            className="genz-progress"
            aria-label="Setup progress"
            value={journey.step}
            max={lastStep}
          />
        )}
        {talk ? (
          <>
            <div className="genz-chat-log" role="log" aria-label="Conversation">
              {lines.length ? (
                lines.map(({ role, content, actionId }, index) => (
                  <p key={index} className={role === 'You' ? 'genz-chat-user' : 'genz-chat-line'}>
                    <strong>{role}</strong>
                    {content}
                    {actionId && (
                      <Link className="genz-card-link" to={actions[actionId].path}>
                        {actions[actionId].label}
                      </Link>
                    )}
                  </p>
                ))
              ) : (
                <p className="genz-chat-line">
                  <strong>Mira</strong>Hi, {name}!{' '}
                  {topic
                    ? 'Let’s talk about ' + topic + '. What would you like help with?'
                    : 'What would you like to work on today?'}
                </p>
              )}
            </div>
            <ChatInput
              key={topic}
              send={record}
              pending={workspace.pending}
              text={latest ?? 'Hi, ' + name + '! What would you like to work on today?'}
              onState={setVoice}
            />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  className="genz-text-button"
                  disabled={!lines.length || workspace.pending}
                >
                  Clear this chat
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear saved chat?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes these messages from your workspace.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      void workspace.save({ ...journey, chat: [] }).catch(() => undefined)
                    }
                  >
                    Clear messages
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : journey.paused && editStep === undefined ? (
          <>
            <p>Your answers are saved. Pick up where you left off whenever you’re ready.</p>
            <button
              type="button"
              className="btn-primary self-start"
              disabled={workspace.pending}
              onClick={() => void pause(false)}
            >
              Resume setup
            </button>
          </>
        ) : prompt ? (
          <>
            {context && editStep === undefined && <p className="genz-chat-line">{context}</p>}
            <StepInput
              key={current}
              journey={journey}
              step={current}
              pending={workspace.pending}
              submit={submit}
              onState={setVoice}
            />
          </>
        ) : (
          <PlanReview workspace={workspace} name={name} onDone={() => setFeedback('celebrating')} />
        )}
        {workspace.error && (
          <p role="alert" className="auth-error">
            {accountError(workspace.error)}
          </p>
        )}
        {!floating && (
          <>
            <div className="workspace-actions genz-chat-actions">
              {editStep !== undefined ? (
                <button
                  type="button"
                  className="genz-text-button"
                  onClick={() => setEditStep(undefined)}
                >
                  Cancel edit
                </button>
              ) : (
                <>
                  {chat && !journey.approved && (
                    <button
                      type="button"
                      className="genz-text-button"
                      onClick={() => setChat(false)}
                    >
                      Back to setup
                    </button>
                  )}
                  {!talk && !journey.paused && (
                    <button
                      type="button"
                      className="genz-text-button"
                      disabled={workspace.pending}
                      onClick={() => void pause(true)}
                    >
                      Pause setup
                    </button>
                  )}
                  {!talk && (
                    <button
                      type="button"
                      className="genz-text-button"
                      onClick={() => setChat(true)}
                    >
                      Ask another topic
                    </button>
                  )}
                </>
              )}
            </div>
            <details className="genz-chat-details">
              <summary>Setup answers and companion settings</summary>
              <div className="stack">
                <label className="field">
                  Companion appearance
                  <select
                    value={journey.appearance ?? 'robot'}
                    disabled={workspace.pending}
                    onChange={(e) =>
                      void workspace
                        .save({
                          ...journey,
                          appearance:
                            e.target.value === 'robot'
                              ? undefined
                              : (e.target.value as Journey['appearance']),
                        })
                        .catch(() => undefined)
                    }
                  >
                    <option value="robot">Mint robot</option>
                    <option value="peach">Peach studio</option>
                    <option value="campus">Campus studio</option>
                  </select>
                </label>
                <p className="workspace-muted">
                  Setup preferences and recent messages are saved with your account, and voice
                  controls only use supported on-device tools.
                </p>
                {chatSteps.slice(1, journey.step).map(({ key, label, question }, index) => (
                  <div className="genz-answer" key={key}>
                    <span>
                      <strong>{label}</strong> {journey.answers[key] || 'Skipped'}
                    </span>
                    <button
                      className="genz-text-button"
                      type="button"
                      aria-label={'Edit answer: ' + question}
                      onClick={() => {
                        setEditStep(index + 1);
                        setChat(false);
                      }}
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
                      Restart conversation
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Restart your setup?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This clears your saved conversation answers. Your selected career and
                        approved timetable are kept.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => void reset()}>
                        Restart setup
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </details>
          </>
        )}
      </div>
    </section>
  );
}

function ChatInput({
  send,
  pending,
  text,
  onState,
}: {
  send: (value: string) => Promise<boolean>;
  pending: boolean;
  text: string;
  onState: (state: 'speaking' | 'listening' | undefined) => void;
}) {
  const [value, setValue] = useState('');
  return (
    <form
      className="genz-chat-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending)
          void send(value).then((saved) => {
            if (saved) setValue('');
          });
      }}
    >
      <label className="field">
        Message Mira
        <input
          value={value}
          maxLength={240}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Ask about a plan, career or learning goal"
        />
      </label>
      <button type="submit" className="btn-primary genz-send" disabled={pending || !value.trim()}>
        <Send size={16} aria-hidden="true" /> Send
      </button>
      <details className="genz-voice">
        <summary>Voice options</summary>
        <VoiceControls
          buddy
          text={text}
          onDictate={(value) => setValue(value.slice(0, 240))}
          onState={onState}
        />
      </details>
    </form>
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
    const career = options.find(
      ({ title }) => title.toLowerCase() === journey.answers.career?.trim().toLowerCase(),
    );
    try {
      await workspace.save(
        { ...journey, approved: true },
        {
          interests: interestCategories(journey.answers),
          skills: journey.answers.skills ?? '',
          cohort: /school|college|exam/i.test(journey.answers.situation ?? '')
            ? 'student'
            : 'professional',
          target: workspace.profile.target || career?.title || '',
          path: workspace.profile.path || career?.id || '',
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
