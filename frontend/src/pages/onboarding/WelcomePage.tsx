import { AccountProgress } from '@/features/auth/components/AccountProgress';
import { VoiceControls } from '@/features/workspace/VoiceControls';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { MentorPortrait, mentorImage } from '@/pages/landing/MentorPortrait';
import { useJourney } from '@/features/onboarding/journey.store';
import { useJourneyIdentity } from '@/features/onboarding/useJourneyIdentity';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';

export function WelcomePage() {
  const { nickname, loading } = useJourneyIdentity();
  const feeling = useJourney((state) => state.answers.feeling);
  const answer = useJourney((state) => state.answer);
  if (loading && !nickname) return <LoadingSpinner label="Checking your account…" />;
  if (!nickname) return <Navigate to="/onboarding/experience" replace />;
  return (
    <section className="auth-interlude">
      <p className="auth-tag">
        <Sparkles size={16} aria-hidden="true" /> MindfulStep companion
      </p>
      <h1>
        Hi, {nickname}! <em>It’s wonderful to meet you.</em>
      </h1>
      <AccountProgress current={2} />
      <div className="auth-interlude-portrait">
        <MentorPortrait source={mentorImage} greeting />
      </div>
      <div className="auth-speech">
        <p>
          I’m your MindfulStep companion. I’d love to understand your interests, goals and the
          things that matter to you.
        </p>
        <p>Shall we get to know each other?</p>
      </div>
      <div className="auth-speech stack">
        <label className="auth-field">
          Before we begin, how are you doing today?
          <input
            value={feeling}
            maxLength={120}
            onChange={(event) => answer({ feeling: event.target.value })}
            placeholder="Share a little, if you like"
          />
        </label>
        <div className="landing-actions">
          {['Ready to go', 'Taking it slowly', 'Curious about what’s next'].map((feelingOption) => (
            <button
              className="landing-chip"
              key={feelingOption}
              type="button"
              aria-pressed={feeling === feelingOption}
              onClick={() => answer({ feeling: feelingOption })}
            >
              {feelingOption}
            </button>
          ))}
        </div>
      </div>
      <VoiceControls
        text={'Hi, ' + nickname + '! How are you doing today?'}
        onDictate={(value) => answer({ feeling: value.slice(0, 120) })}
      />
      <Link className="landing-btn" to="/onboarding/questionnaire">
        Let’s Get Started <ArrowRight size={17} aria-hidden="true" />
      </Link>
      <Link to="/onboarding/questionnaire">Skip introduction</Link>
    </section>
  );
}
