import { useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { accountError } from '@/features/auth/account-api';
import { Avatar } from './Avatar';
import { Companion } from './Companion';
import { useGenZWorkspace } from './useGenZWorkspace';
import { VoiceControls } from '@/features/workspace/VoiceControls';

export function BuddyWelcome() {
  const { profile, journey, save, pending, error } = useGenZWorkspace();
  const name = profile.previewName || 'there';
  const greeting =
    'Hi, ' +
    name +
    '! Welcome to MindfulStep AI! I’m your personal growth companion. How are you doing today?';
  const [voice, setVoice] = useState<'speaking' | 'listening'>();
  return (
    <section className="buddy-lobby buddy-interactive-welcome">
      <header className="buddy-welcome-intro">
        <div className="buddy-lobby-stage">
          <Avatar state={voice ?? 'greeting'} appearance={journey.appearance} />
        </div>
        <p className="buddy-lobby-name">Mochi · Guided setup</p>
        <h1>
          Hey, {name}! <em>Ready to make today meaningful?</em>
        </h1>
        <p>{greeting}</p>
        <button
          type="button"
          className="landing-btn"
          disabled={pending}
          onClick={() => void save({ ...journey, started: true }).catch(() => undefined)}
        >
          {pending ? 'Getting ready…' : 'Let’s Get Started'}{' '}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
        {error && <p role="alert">{accountError(error)}</p>}
        <details className="buddy-lobby-audio">
          <summary>
            <Volume2 size={16} aria-hidden="true" /> Hear Mochi’s greeting
          </summary>
          <VoiceControls
            text={greeting}
            allowDictation={false}
            onDictate={() => undefined}
            onState={setVoice}
            buddy
          />
        </details>
      </header>
      <div className="buddy-welcome-conversation">
        <Link to="/dashboard/assistant">Back to Mochi chat</Link>
        <Companion />
      </div>
    </section>
  );
}
