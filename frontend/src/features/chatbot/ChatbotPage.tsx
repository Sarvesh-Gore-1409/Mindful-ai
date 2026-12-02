import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MentorPortrait, mentorImage } from '@/pages/landing/MentorPortrait';
import { VoiceControls } from '@/features/workspace/VoiceControls';
import { Bot } from 'lucide-react';
import { PreviewHeading } from '@/components/common/PreviewHeading';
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

export function ChatbotPage() {
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([
    { role: 'Assistant', text: welcome },
  ]);
  const [draft, setDraft] = useState('');
  const send = (text: string, topic?: Topic) => {
    if (!text.trim()) return;
    const normalized = text.toLowerCase();
    const suggestion =
      topic ??
      (['career', 'job', 'roadmap'].some((item) => normalized.includes(item))
        ? 'Career exploration'
        : ['break', 'wellness', 'browsing'].some((item) => normalized.includes(item))
          ? 'Digital wellness'
          : ['study', 'learn', 'exam'].some((item) => normalized.includes(item))
            ? 'Study assistance'
            : 'Productivity suggestions');
    setMessages((history) => [
      ...history,
      { role: 'You', text: text.trim() },
      { role: 'Assistant', text: samples[suggestion] },
    ]);
    setDraft('');
  };
  return (
    <div className="stack">
      <PreviewHeading title="MindfulStep AI Assistant">
        Scripted responses for study, career, wellness, and focus.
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
            onClick={() => {
              setMessages([{ role: 'Assistant', text: welcome }]);
              setDraft('');
            }}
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
            <button key={topic} className="btn-secondary" onClick={() => send(topic, topic)}>
              {topic}
            </button>
          ))}
        </div>
        <VoiceControls
          text={messages.at(-1)?.text ?? welcome}
          onDictate={(value) => setDraft(value.slice(0, 600))}
        />
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            send(draft);
          }}
        >
          <label className="field">
            Message
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={600}
            />
          </label>
          <button className="btn-primary self-start" type="submit" disabled={!draft.trim()}>
            Send message
          </button>
        </form>
      </div>
    </div>
  );
}
