import { lazy, Suspense, useState } from 'react';
import { CalendarDays, Compass, Moon, Sparkles, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useWorkspace } from '@/features/auth/workspace';
import { emptyPlan, planSchema } from '@/features/workspace/timetable';
import { VoiceControls } from '@/features/workspace/VoiceControls';
import { useQuietMode } from './audio';
import { MochiAvatar } from './mochi/Characters';
import './nextDashboard.css';

const LearningSession = lazy(() =>
  import('./mochi/LearningSession').then(({ LearningSession }) => ({ default: LearningSession })),
);

export function DashboardWelcome({
  name,
  hasPlan,
  goal,
  streak,
}: {
  name: string;
  hasPlan: boolean;
  goal?: string;
  streak: number;
}) {
  const quiet = useQuietMode();
  const [speaking, setSpeaking] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const firstName = name.trim().split(/\s+/)[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const heading = firstName ? greeting + ', ' + firstName + '.' : greeting + '.';
  const message = hasPlan
    ? 'Your routine is here when you’re ready. Let’s take one step at a time.'
    : 'Start with something you enjoy. We can make a plan from there.';
  return (
    <header className="next-welcome" data-quiet={quiet}>
      <div className="stack next-welcome-copy">
        <p className="next-welcome-status">
          {quiet ? <Moon size={16} /> : <Sparkles size={16} />}{' '}
          {quiet ? 'Quiet mode' : 'Your Gen Z dashboard'}
        </p>
        <h1>{heading}</h1>
        <p>{message}</p>
        {(goal || streak > 0) && (
          <p className="next-welcome-goal">
            {goal && <strong>{goal}</strong>}
            {goal && streak > 0 ? ' · ' : ''}
            {streak > 0 &&
              streak +
                (streak === 1
                  ? ' day of recorded learning'
                  : ' consecutive days of recorded learning')}
          </p>
        )}
        <div className="workspace-actions">
          <Link
            className="btn-primary"
            to={hasPlan ? '/dashboard/golden-study' : '/dashboard/assistant?topic=timetable'}
          >
            <CalendarDays size={17} /> {hasPlan ? 'Golden Study Block' : 'Plan my day'}
          </Link>
          <Link className="btn-secondary" to="/dashboard/degree-courses">
            <Compass size={17} /> Explore pathways
          </Link>
        </div>
        <button
          type="button"
          className="next-welcome-voice"
          aria-expanded={showVoice && !quiet}
          disabled={quiet}
          onClick={() => setShowVoice(!showVoice)}
        >
          <Volume2 size={16} /> Welcome voice
        </button>
        {showVoice && !quiet && (
          <VoiceControls
            text={heading + ' ' + message}
            onDictate={() => {}}
            allowDictation={false}
            buddy
            onState={(state) => setSpeaking(state === 'speaking')}
          />
        )}
      </div>
      <div className="next-welcome-mochi" aria-hidden="true">
        <span className="next-welcome-orbit" />
        <MochiAvatar pose={quiet ? 'resting' : showVoice && speaking ? 'speaking' : 'greeting'} />
      </div>
    </header>
  );
}

export function GoldenStudyPage() {
  const plan = useWorkspace('timetable', planSchema, emptyPlan);
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Golden <em>Study Block.</em>
        </h1>
        <p>Make time for one skill, practice it and record what you finish.</p>
      </header>
      {plan.present ? (
        <Suspense fallback={<p role="status">Loading your learning block…</p>}>
          <LearningSession plan={plan.value} approved />
        </Suspense>
      ) : (
        <section className="panel stack">
          <h2>Plan your Golden Study Block</h2>
          <p>Add focused learning to your weekly timetable and approve the plan to start.</p>
          <Link className="btn-primary self-start" to="/dashboard/assistant?topic=timetable">
            Plan with Mochi
          </Link>
        </section>
      )}
      <section className="panel stack">
        <h2>Practice offline</h2>
        <p>
          Put away your screen after today’s lesson. Explain one idea on paper, then write a
          question to revisit next time.
        </p>
        <Link to="/dashboard/offline">Find another offline activity</Link>
      </section>
    </div>
  );
}
