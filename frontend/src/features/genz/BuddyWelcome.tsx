import { useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import { accountError } from '@/features/auth/account-api';
import { Robot } from './Robot';
import { useGenZWorkspace } from './useGenZWorkspace';
import { VoiceControls } from '@/features/workspace/VoiceControls';

const greeting =
  "Heyyyy! Finally, you're here! Ready to make your life a little more interesting? ✨";

export function BuddyWelcome() {
  const { profile, journey, save, pending, error } = useGenZWorkspace();
  const [voice, setVoice] = useState<'speaking' | 'listening'>();
  return (
    <section className="buddy-lobby">
      <div className="buddy-lobby-stage">
        <Robot state={voice ?? 'greeting'} />
      </div>
      <p className="buddy-lobby-name">Mira · Your MindfulStep buddy</p>
      <h1>Heyyyy{profile.previewName ? ', ' + profile.previewName : ''}!</h1>
      <p>Finally, you're here! Ready to make your life a little more interesting? ✨</p>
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
          <Volume2 size={16} aria-hidden="true" /> Hear Mira’s greeting
        </summary>
        <VoiceControls
          text={greeting}
          allowDictation={false}
          onDictate={() => undefined}
          onState={setVoice}
          buddy
        />
      </details>
    </section>
  );
}
