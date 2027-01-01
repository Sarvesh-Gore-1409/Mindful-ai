import { useState } from 'react';
import { useProfile } from '@/store/onboarding-preview.store';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, BookOpenCheck, Coffee, Lightbulb } from 'lucide-react';
import { PreviewDialog } from './PreviewDialog';
import { OfflineMatcher } from '@/features/offline-activities/OfflineMatcher';
import { useIntervention } from '@/store/intervention-preview.store';
import { useRewards } from '@/store/gamification-preview.store';

export function InterventionOverlay() {
  const active = useIntervention((state) => state.active);
  const close = useIntervention((state) => state.close);
  if (!active) return null;

  return (
    <PreviewDialog
      title="MindfulStep AI Assistant"
      description="Simulated browser intervention"
      onClose={close}
      returnFocus={active.trigger}
    >
      <Conversation reason={active.reason} context={active.context} close={close} />
    </PreviewDialog>
  );
}

function Conversation({
  reason,
  context,
  close,
}: {
  reason: 'focus' | 'restricted' | 'preview';
  context: string;
  close: () => void;
}) {
  const { pathname } = useLocation();
  const name = useProfile((state) => state.profile.previewName);
  const navigate = useNavigate();
  const [view, setView] = useState<'choice' | 'tutor' | 'reflection' | 'break'>('choice');
  const [summary, setSummary] = useState('');
  const [topic, setTopic] = useState('');
  const [question, setQuestion] = useState('');
  const [explained, setExplained] = useState(false);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState('');
  const alreadyCompleted = useRewards((state) => Boolean(state.events['quiz:focus-recall']));
  const submitQuiz = () => {
    if (answer !== 'recall') {
      setFeedback('Try again. Which option asks you to retrieve an idea from memory?');
      return;
    }
    setFeedback(
      alreadyCompleted
        ? 'Correct. This sample quiz is already completed.'
        : 'Correct. You earned 50 demonstration points and completed the learning reflection milestone.',
    );
    useRewards.getState().award('quiz', 'focus-recall');
  };

  return (
    <div className="stack">
      <p className="inline-icon">
        <Bot aria-hidden="true" /> Focus context: <strong>{context}</strong>
      </p>
      {view === 'choice' && (
        <>
          <p className="inset">
            {reason === 'restricted'
              ? (name ? 'Hi, ' + name + '! ' : '') +
                'You simulated opening Instagram during your ' +
                context +
                ' focus block. How is your session going?'
              : 'Would you like to review what you learned, get help with a topic, or take a short break?'}
          </p>
          {reason === 'restricted' && (
            <p>
              Would you like to review what you learned, get help with a topic, or take a short
              break?
            </p>
          )}
          <label className="field">
            What have you worked on so far? (optional)
            <textarea value={summary} onChange={(event) => setSummary(event.target.value)} />
          </label>
          <div className="stack">
            <button className="btn-secondary action-option" onClick={() => setView('tutor')}>
              <Lightbulb aria-hidden="true" /> I Need Help with a Topic
            </button>
            <button className="btn-secondary action-option" onClick={() => setView('reflection')}>
              <BookOpenCheck aria-hidden="true" /> I Completed My Study Topic!
            </button>
            <button className="btn-secondary action-option" onClick={() => setView('break')}>
              <Coffee aria-hidden="true" /> I Need a Short Break
            </button>
            <div className="workspace-actions">
              <button className="btn-secondary" onClick={close}>
                Continue Learning
              </button>
              <button
                className="btn-secondary"
                onClick={() => {
                  close();
                  navigate('/dashboard/games');
                }}
              >
                Play a Mind Game
              </button>
              <button
                className="btn-secondary"
                onClick={() => {
                  close();
                  navigate('/dashboard/timetable');
                }}
              >
                Reschedule My Activity
              </button>
              {reason === 'restricted' && (
                <button className="btn-secondary" onClick={close}>
                  Continue Browsing
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {view === 'tutor' && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (topic.trim() && question.trim()) setExplained(true);
          }}
        >
          <h3>AI Tutor preview</h3>
          <label className="field">
            Topic
            <input
              required
              value={topic}
              onChange={(event) => {
                setTopic(event.target.value);
                setExplained(false);
              }}
            />
          </label>
          <label className="field">
            Question
            <textarea
              required
              value={question}
              onChange={(event) => {
                setQuestion(event.target.value);
                setExplained(false);
              }}
            />
          </label>
          <button
            type="button"
            className="btn-secondary self-start"
            onClick={() => {
              setTopic(context === 'Mathematics' ? 'Linear equations' : context);
              setQuestion('Can you show me a beginner example?');
              setExplained(false);
            }}
          >
            Use a suggested question
          </button>
          <div className="action-row">
            <button className="btn-primary" type="submit">
              Show sample explanation
            </button>
            <button className="btn-secondary" type="button" onClick={close}>
              Continue studying
            </button>
          </div>
          {explained && (
            <p className="inset" role="status">
              {context === 'Mathematics'
                ? 'Scripted example: To solve 2x + 4 = 10, subtract 4 from both sides, then divide each side by 2. Check x = 3 by substituting it back.'
                : 'Scripted example: Work through one small example, explain each step aloud, then try a similar example from memory.'}
            </p>
          )}
        </form>
      )}
      {view === 'reflection' && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            submitQuiz();
          }}
        >
          <h3>Learning reflection</h3>
          <label className="field">
            What topic did you complete?
            <input defaultValue={topic} />
          </label>
          <label className="field">
            What did you understand?
            <textarea defaultValue={summary} />
          </label>
          <label className="field">
            Can you explain the main concept briefly?
            <textarea />
          </label>
          <fieldset className="stack">
            <legend>Sample quiz · Which option practices active recall?</legend>
            <label className="choice">
              <input
                type="radio"
                name="recall"
                checked={answer === 'reread'}
                onChange={() => setAnswer('reread')}
              />{' '}
              Reread the notes without looking away
            </label>
            <label className="choice">
              <input
                type="radio"
                name="recall"
                checked={answer === 'recall'}
                onChange={() => setAnswer('recall')}
              />{' '}
              Explain the idea from memory, then check your notes
            </label>
          </fieldset>
          <p>Points apply to the sample quiz. Reflection text stays local and ungraded.</p>
          <button className="btn-primary self-start" type="submit" disabled={!answer}>
            Check sample answer
          </button>
          {feedback && (
            <p
              className={
                'inset ' +
                (answer === 'recall' && alreadyCompleted ? 'reward-text reward-feedback' : '')
              }
              role="status"
            >
              {feedback}
            </p>
          )}
        </form>
      )}
      {view === 'break' && <OfflineMatcher onStarted={close} onSkip={close} />}
      <div className="action-row">
        {view !== 'choice' && (
          <button className="btn-secondary" onClick={() => setView('choice')}>
            Back to options
          </button>
        )}
        <button
          className="btn-secondary"
          onClick={() => {
            close();
            if (view !== 'choice' && pathname !== '/dashboard') {
              navigate('/dashboard');
              window.requestAnimationFrame(() => document.getElementById('main-content')?.focus());
            }
          }}
        >
          {view === 'choice' ? 'Continue Without Assistance' : 'Return to dashboard'}
        </button>
      </div>
    </div>
  );
}
