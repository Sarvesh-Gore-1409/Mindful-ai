import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CalendarDays, Compass, LayoutDashboard, Sparkles } from 'lucide-react';
import { MentorPortrait, mentorImage } from '@/pages/landing/MentorPortrait';
import { useProfile } from '@/store/onboarding-preview.store';
import { useJourneyIdentity } from '@/features/onboarding/useJourneyIdentity';
import { prepareProfile } from '@/features/onboarding/questionnaire';
import { accountError, useSaveWorkspace } from '@/features/auth/account-api';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';

export function PreparationPage() {
  const { answers, experience, nickname, finish, account, loading } = useJourneyIdentity();
  const update = useProfile((state) => state.update);
  const navigate = useNavigate();
  const { mutate, error, isPending } = useSaveWorkspace();
  const [retry, setRetry] = useState(0);
  const signedIn = Boolean(account);

  useEffect(() => {
    if (!experience || !nickname || !answers.situation) return;
    let active = true;
    const frame = window.requestAnimationFrame(() => {
      const profile = prepareProfile(nickname, experience, answers);
      const open = () => {
        if (!active) return;
        update(profile);
        finish();
        navigate('/dashboard', { replace: true });
      };
      if (signedIn) {
        mutate({ section: 'profile', value: profile }, { onSuccess: open });
      } else {
        open();
      }
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
    };
  }, [answers, experience, finish, mutate, navigate, nickname, retry, signedIn, update]);

  if (loading && !nickname) return <LoadingSpinner label="Checking your account…" />;
  if (!experience || !nickname) return <Navigate to="/onboarding/experience" replace />;
  if (!answers.situation) return <Navigate to="/onboarding/questionnaire" replace />;

  return (
    <section className="auth-interlude" aria-labelledby="preparing">
      <h1 id="preparing">
        Preparing your <em>mindful dashboard.</em>
      </h1>
      <div className="auth-interlude-portrait">
        <MentorPortrait source={mentorImage} greeting />
      </div>
      <ol className="preparation-list" aria-label="Dashboard preparation">
        <li>
          <Compass size={19} aria-hidden="true" /> Understanding your interests
        </li>
        <li>
          <CalendarDays size={19} aria-hidden="true" /> Organizing your preferences
        </li>
        <li>
          <Sparkles size={19} aria-hidden="true" /> Preparing your personalized experience
        </li>
        <li>
          <LayoutDashboard size={19} aria-hidden="true" />{' '}
          {isPending ? 'Saving your dashboard' : 'Creating your dashboard'}
        </li>
      </ol>
      {error && (
        <>
          <p role="alert">{accountError(error)}</p>
          <button className="landing-btn" type="button" onClick={() => setRetry(retry + 1)}>
            Try again
          </button>
          <Link to="/onboarding/questionnaire">Review answers</Link>
        </>
      )}
    </section>
  );
}
