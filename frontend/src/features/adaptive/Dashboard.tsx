import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, Cloud, Feather, Grid3X3, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Robot } from '@/features/genz/Robot';
import { useBuddyAudio } from '@/features/genz/audio';
import { experienceIds, experienceOptions } from '@/features/onboarding/experience-data';
import { useProfile } from '@/store/onboarding-preview.store';
import { AdaptiveCompanion, TodayWidget } from './Companion';
import { DailyAnalytics } from './DailyAnalytics';
import './adaptive.css';
import './RobotTheme.css';

const games = [
  {
    title: 'Snakes & Ladders',
    path: 'snake-ladders',
    text: 'Roll the dice and answer trivia to climb the board.',
    Icon: Grid3X3,
  },
  {
    title: 'Knowledge Flyer',
    path: 'knowledge-flyer',
    text: 'Fly through obstacles and tackle five-second quizzes.',
    Icon: Feather,
  },
  {
    title: 'Cloud Jump Trivia',
    path: 'cloud-jump',
    text: 'Choose the correct concepts to jump across clouds.',
    Icon: Cloud,
  },
];

function useIdentity() {
  const profile = useProfile((state) => state.profile);
  return {
    name: profile.previewName || 'friend',
    hasProfileName: Boolean(profile.previewName),
    cohort:
      experienceIds.find((id) => experienceOptions[id].title === profile.previewExperience) ??
      'freely',
  };
}

export function AdaptiveDashboard({ children }: { children: ReactNode }) {
  const { name, cohort, hasProfileName } = useIdentity();
  return (
    <div className="adaptive-dashboard stack">
      <Welcome name={name} experience={experienceOptions[cohort].title} />
      <div className="adaptive-grid">
        <AdaptiveCompanion name={name} cohort={cohort} />
        <TodayWidget />
      </div>
      <section className="stack" aria-labelledby="adaptive-games-title">
        <div className="adaptive-section-head adaptive-split-heading">
          <h2 id="adaptive-games-title">Learning games</h2>
          <Link to="/dashboard/games">
            All games <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="adaptive-metrics">
          {games.map(({ title, path, text, Icon }) => (
            <Link
              key={path}
              to={'/dashboard/games/' + path}
              className="adaptive-panel adaptive-game"
            >
              <span className="adaptive-icon">
                <Icon aria-hidden="true" />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </Link>
          ))}
        </div>
      </section>
      <DailyAnalytics name={name} />
      {cohort !== 'genZ' && hasProfileName && (
        <Link className="landing-btn secondary self-start" to="/onboarding/welcome">
          Personalize my workspace
        </Link>
      )}
      <Suspense fallback={<LoadingSpinner label="Loading more dashboard tools…" />}>
        {children}
      </Suspense>
    </div>
  );
}

export function AdaptiveAssistantPage() {
  const { name, cohort } = useIdentity();
  return (
    <div className="adaptive-dashboard stack">
      <AdaptiveCompanion name={name} cohort={cohort} />
    </div>
  );
}

function Welcome({ name, experience }: { name: string; experience: string }) {
  const voiceEnabled = useBuddyAudio((state) => state.voice);
  const [speaking, setSpeaking] = useState(false);
  const [feedback, setFeedback] = useState('');
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!stage.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(Boolean(entry?.isIntersecting)),
    );
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);
  const message =
    'Hi ' +
    name +
    '! Welcome to your MindfulStep Dashboard! Let’s make today super productive and fun!';

  const play = useCallback(() => {
    const synthesis = window.speechSynthesis;
    if (!synthesis || active.current || typeof SpeechSynthesisUtterance === 'undefined')
      return false;
    const voices = synthesis.getVoices().filter((voice) => voice.localService);
    const prefs = useBuddyAudio.getState();
    const voice =
      voices.find((voice) => voice.voiceURI === prefs.voiceURI) ??
      voices.find((voice) => voice.lang === prefs.language) ??
      voices.find((voice) => voice.lang.startsWith(prefs.language.slice(0, 2))) ??
      voices.find((voice) => voice.lang.startsWith('en'));
    if (!voice) return false;
    const line = new SpeechSynthesisUtterance(message);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = prefs.rate;
    line.volume = prefs.volume;
    line.onstart = () => setSpeaking(true);
    line.onend = line.onerror = () => {
      if (active.current !== line) return;
      active.current = null;
      setSpeaking(false);
    };
    active.current = line;
    synthesis.speak(line);
    return true;
  }, [message]);

  useEffect(() => {
    const synthesis = window.speechSynthesis;
    if (!synthesis) return;
    let attempted = false;
    const autoplay = () => {
      if (voiceEnabled && !attempted && play()) attempted = true;
    };
    const frame = window.requestAnimationFrame(autoplay);
    synthesis.addEventListener?.('voiceschanged', autoplay);
    return () => {
      window.cancelAnimationFrame(frame);
      synthesis.removeEventListener?.('voiceschanged', autoplay);
      if (active.current) {
        active.current = null;
        synthesis.cancel();
      }
    };
  }, [play, voiceEnabled]);

  const listen = () => {
    if (active.current) {
      active.current = null;
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    if (play()) setFeedback('');
    else setFeedback('A local browser voice is unavailable. Your greeting is shown above.');
  };

  return (
    <section className="adaptive-welcome" aria-label="Dashboard greeting">
      <div className="stack">
        <p className="adaptive-experience">{experience}</p>
        <h1>
          Hi {name}! <em>Welcome to MindfulStep.</em>
        </h1>
        <p>Let’s make today super productive and fun!</p>
        <button type="button" className="landing-btn secondary self-start" onClick={listen}>
          {speaking ? (
            <VolumeX size={18} aria-hidden="true" />
          ) : (
            <Volume2 size={18} aria-hidden="true" />
          )}
          {speaking ? 'Stop greeting' : 'Listen to Greeting'}
        </button>
        {feedback && <p role="status">{feedback}</p>}
      </div>
      <div className="theme-robot adaptive-robot" data-visible={visible} ref={stage}>
        <Robot state={speaking ? 'speaking' : 'greeting'} />
      </div>
    </section>
  );
}
