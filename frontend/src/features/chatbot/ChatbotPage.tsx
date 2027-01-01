import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MentorPortrait, mentorImage } from '@/pages/landing/MentorPortrait';
import { VoiceControls } from '@/features/workspace/VoiceControls';
import { Bot } from 'lucide-react';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { accountError } from '@/features/auth/account-api';
import { useAnalytics } from '@/features/analytics/analytics-api';
import { useWorkspace } from '@/features/auth/workspace';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { chatSchema, type Message } from '@/features/adaptive/conversation';
import { useIntervention } from '@/store/intervention-preview.store';
import { useFocus } from '@/store/focus-preview.store';

const samples = {
  'Study assistance':
    'Try a small recall exercise. Close your notes, explain one idea aloud, then check what you missed.',
  'Career exploration':
    'Choose one path that interests you and try a small sample project. Write down what you enjoyed.',
  'Digital wellness':
    'Pick one optional offline break for today. A glass of water or a short walk is a good start.',
  'Productivity suggestions':
    'Choose one concrete outcome for a 25-minute focus block. Leave other tasks for later.',
};
type Topic = keyof typeof samples;
const topics = Object.keys(samples) as Topic[];
const welcome = 'Choose a suggested topic or type a message to see a scripted response.';
const initial = { messages: [] as Message[] };

export function ChatbotPage() {
  const conversation = useWorkspace('companion', chatSchema, initial);
  const sync = useWorkspaceSync();
  const progress = useAnalytics('weekly', false);
  const [draft, setDraft] = useState('');
  const [retryAction, setRetryAction] = useState<(() => Promise<void>) | null>(null);
  const saving = useRef(false);
  const savedMessages = conversation.value.messages;
  const messages = [
    { role: 'Assistant', text: welcome },
    ...savedMessages.map(({ speaker, text }) => ({
      role: speaker === 'user' ? 'You' : 'Assistant',
      text,
    })),
  ];

  const send = async (text: string, topic?: Topic) => {
    const clean = text.trim().slice(0, 240);
    if (!clean || saving.current) return;
    const normalized = clean.toLowerCase();
    const suggestion =
      topic ??
      (['career', 'job', 'roadmap'].some((item) => normalized.includes(item))
        ? 'Career exploration'
        : ['break', 'wellness', 'browsing'].some((item) => normalized.includes(item))
          ? 'Digital wellness'
          : ['study', 'learn', 'exam'].some((item) => normalized.includes(item))
            ? 'Study assistance'
            : 'Productivity suggestions');
    const run = async () => {
      saving.current = true;
      try {
        let reply = samples[suggestion];
        if (sync.signedIn && /\b(?:progress|report|improvement)\b|how am i doing/i.test(clean)) {
          const { data, isError } = await progress.refetch();
          if (isError || !data) {
            reply = 'I couldn’t load your progress right now. Try again or open your progress report.';
          } else {
            const { totals, roadmap, report } = data;
            const counts = [
              totals.learningMinutes > 0 ? `${totals.learningMinutes} min of completed learning` : null,
              totals.focusMinutes > 0 ? `${totals.focusMinutes} min of completed focus` : null,
              totals.completedTasks > 0 ? `${totals.completedTasks} timetable activities completed` : null,
              roadmap.total > 0 ? `${roadmap.completed} of ${roadmap.total} roadmap concepts complete` : null,
            ].filter(Boolean);
            const summary = counts.length
              ? `Your progress report shows ${counts.join(', ')}.`
              : 'Your weekly report has no completed activities yet.';
            reply = [summary, report.recommendations[0]].filter(Boolean).join(' ').slice(0, 400);
          }
        }
        const nextHistory: Message[] = [
          ...savedMessages.slice(-18),
          { speaker: 'user', text: clean },
          { speaker: 'bot', text: reply },
        ];
        await conversation.save({ messages: nextHistory });
        if (!topic) setDraft('');
        setRetryAction(null);
      } catch {
        // Error banner preserves draft and enables retry.
      } finally {
        saving.current = false;
      }
    };
    setRetryAction(() => run);
    await run();
  };

  const resetConversation = async () => {
    if (saving.current) return;
    const run = async () => {
      saving.current = true;
      try {
        await conversation.save({ messages: [] });
        setDraft('');
        setRetryAction(null);
      } catch {
        // Error banner preserves state and enables retry.
      } finally {
        saving.current = false;
      }
    };
    setRetryAction(() => run);
    await run();
  };

  return (
    <div className="stack">
      <PreviewHeading title="MindfulStep AI Assistant">
        {sync.signedIn
          ? 'Scripted guidance for study, career, wellness, and focus. Conversation history is saved to your account.'
          : 'Scripted responses for study, career, wellness, and focus.'}
      </PreviewHeading>
      <section className="panel workspace-companion">
        <div className="workspace-mentor">
          <MentorPortrait source={mentorImage} greeting />
        </div>
        <div className="stack">
          <h2>How can I help?</h2>
          <p>Use the text box, a suggested topic, or optional on-device voice tools.</p>
          <Link to="/dashboard/timetable">Plan or reschedule an activity</Link>
        </div>
      </section>
      <div className="panel glass stack">
        <div className="action-row">
          <button
            className="btn-secondary"
            disabled={conversation.pending}
            onClick={() => void resetConversation()}
          >
            New conversation
          </button>
          <button
            className="btn-secondary"
            onClick={(event) =>
              useIntervention
                .getState()
                .open('preview', event.currentTarget, useFocus.getState().context)
            }
          >
            Open contextual demo
          </button>
        </div>
        <div className="message-log stack" role="log" aria-label="Assistant conversation">
          {messages.map(({ role, text }, index) => (
            <div className="inset" key={index}>
              <p className="inline-icon">
                <Bot aria-hidden="true" /> <strong>{role}</strong>
              </p>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <div aria-label="Suggested topics" className="action-row">
          {topics.map((topic) => (
            <button
              key={topic}
              className="btn-secondary"
              disabled={conversation.pending}
              onClick={() => void send(topic, topic)}
            >
              {topic}
            </button>
          ))}
          {sync.signedIn && (
            <button className="btn-secondary" disabled={conversation.pending || progress.isFetching}
              onClick={() => void send('Show my weekly progress')}>
              Show my weekly progress
            </button>
          )}
        </div>
        <VoiceControls
          text={messages.at(-1)?.text ?? welcome}
          onDictate={(value) => setDraft(value.slice(0, 240))}
        />
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
        >
          <label className="field">
            Message
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={240}
            />
          </label>
          <button
            className="btn-primary self-start"
            type="submit"
            disabled={!draft.trim() || conversation.pending}
          >
            {conversation.pending ? 'Sending…' : 'Send message'}
          </button>
        </form>
        {conversation.error && (
          <div className="inset action-row" role="alert">
            <span>{accountError(conversation.error)}</span>
            {retryAction && (
              <button
                type="button"
                className="btn-secondary"
                disabled={conversation.pending}
                onClick={() => void retryAction()}
              >
                Retry
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
