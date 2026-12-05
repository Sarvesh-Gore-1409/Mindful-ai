import { useEffect, useRef, useState } from 'react';
import { useBuddyAudio, buddyChime } from '@/features/genz/audio';
import { Mic, Volume2, VolumeX } from 'lucide-react';

type LocalRecognition = EventTarget & {
  processLocally: boolean;
  lang: string;
  start(): void;
  abort(): void;
  stop(): void;
};
type LocalRecognitionConstructor = {
  new (): LocalRecognition;
  available(options: {
    langs: string[];
    processLocally: true;
    quality: 'dictation';
  }): Promise<string>;
};
type RecognitionResult = Event & { results: ArrayLike<ArrayLike<{ transcript: string }>> };
const recognitionApi = () =>
  (window as Window & { SpeechRecognition?: LocalRecognitionConstructor }).SpeechRecognition;

export function VoiceControls({
  text,
  onDictate,
  onState,
  allowDictation = true,
  buddy = false,
}: {
  text: string;
  onDictate: (value: string) => void;
  onState?: (state: 'speaking' | 'listening' | undefined) => void;
  allowDictation?: boolean;
  buddy?: boolean;
}) {
  const prefs = useBuddyAudio();
  const [message, setMessage] = useState('');
  const [listening, setListening] = useState(false);
  const [muted, setMuted] = useState(false);
  const recognition = useRef<LocalRecognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      recognition.current?.abort();
      if (utterance.current) window.speechSynthesis?.cancel();
    };
  }, []);

  const stopSpeaking = () => {
    if (utterance.current) window.speechSynthesis?.cancel();
    utterance.current = null;
    onState?.(undefined);
  };
  const speak = () => {
    const synth = window.speechSynthesis;
    const language = buddy ? prefs.language : 'en-US';
    const voices = synth?.getVoices().filter((candidate) => candidate.localService) ?? [];
    const voice =
      voices.find((candidate) => candidate.lang === language) ??
      voices.find((candidate) => candidate.lang.startsWith(language.slice(0, 2)));
    if (!synth || !voice) {
      setMessage(
        'A local voice for this language is unavailable. The full message is shown in text.',
      );
      return;
    }
    stopSpeaking();
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    if (buddy) {
      line.volume = prefs.volume;
      line.rate = 0.96;
      line.pitch = 1.12;
    }
    line.onstart = () => onState?.('speaking');
    const finish = () => {
      if (utterance.current !== line) return;
      utterance.current = null;
      onState?.(undefined);
    };
    line.onend = finish;
    line.onerror = finish;
    utterance.current = line;
    synth.speak(line);
    setMessage('');
  };

  const dictate = async () => {
    if (recognition.current) {
      recognition.current.stop();
      return;
    }
    const API = recognitionApi();
    if (!API || typeof API.available !== 'function') {
      setMessage('On-device dictation is unavailable here. You can type your reply.');
      return;
    }
    const lang = buddy ? prefs.language : 'en-US';
    setListening(true);
    setMessage('Checking on-device dictation…');
    try {
      const capture = new API();
      if (
        !('processLocally' in capture) ||
        (await API.available({ langs: [lang], processLocally: true, quality: 'dictation' })) !==
          'available'
      )
        throw new Error();
      if (!active.current) return;
      capture.processLocally = true;
      capture.lang = lang;
      capture.addEventListener('result', (event) => {
        const transcript = (event as RecognitionResult).results[0]?.[0]?.transcript;
        if (active.current && transcript) onDictate(transcript);
      });
      capture.addEventListener('error', () => {
        if (active.current)
          setMessage('Dictation stopped. You can check microphone permission or type your reply.');
      });
      capture.addEventListener('end', () => {
        recognition.current = null;
        if (active.current) {
          setListening(false);
          onState?.(undefined);
        }
      });
      capture.addEventListener('start', () => onState?.('listening'));
      capture.start();
      recognition.current = capture;
      setMessage('Listening on this device…');
      capture.addEventListener('end', () => {
        if (active.current)
          setMessage((current) => (current === 'Listening on this device…' ? '' : current));
      });
    } catch {
      if (!active.current) return;
      setMessage('On-device dictation is unavailable for this language. You can type your reply.');
      setListening(false);
    }
  };

  return (
    <div className="stack">
      <div className="workspace-actions">
        <button
          type="button"
          className="landing-chip"
          onClick={speak}
          disabled={muted || !text || (buddy && (!prefs.voice || prefs.volume === 0))}
        >
          <Volume2 size={16} aria-hidden="true" /> {buddy ? 'Play or replay voice' : 'Read aloud'}
        </button>
        <button type="button" className="landing-chip" onClick={stopSpeaking}>
          Stop speaking
        </button>
        <button
          type="button"
          className="landing-chip"
          aria-pressed={muted}
          onClick={() => {
            stopSpeaking();
            setMuted(!muted);
          }}
        >
          <VolumeX size={16} aria-hidden="true" /> {muted ? 'Unmute' : 'Mute'}
        </button>
        {allowDictation && (
          <button
            type="button"
            className="landing-chip"
            disabled={
              (buddy && !prefs.microphone) ||
              (listening && message === 'Checking on-device dictation…')
            }
            onClick={() => void dictate()}
          >
            <Mic size={16} aria-hidden="true" /> {listening ? 'Stop microphone' : 'Use microphone'}
          </button>
        )}
      </div>
      {buddy && (
        <div className="buddy-audio-settings">
          <label>
            <input
              type="checkbox"
              checked={prefs.voice}
              onChange={(event) => {
                stopSpeaking();
                useBuddyAudio.setState({ voice: event.target.checked });
              }}
            />{' '}
            Voice on
          </label>
          {allowDictation && (
            <label>
              <input
                type="checkbox"
                checked={prefs.microphone}
                onChange={(event) => {
                  if (!event.target.checked) recognition.current?.abort();
                  useBuddyAudio.setState({ microphone: event.target.checked });
                }}
              />{' '}
              Microphone enabled
            </label>
          )}
          <label>
            Language{' '}
            <select
              aria-label="Language"
              value={prefs.language}
              onChange={(event) => {
                stopSpeaking();
                recognition.current?.abort();
                useBuddyAudio.setState({ language: event.target.value as typeof prefs.language });
              }}
            >
              <option value="en-US">English</option>
              <option value="en-IN">Hinglish (Indian English)</option>
              <option value="hi-IN">Hindi</option>
            </select>
          </label>
          <label>
            Volume{' '}
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={prefs.volume}
              onChange={(event) => {
                stopSpeaking();
                useBuddyAudio.setState({ volume: Number(event.target.value) });
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={prefs.effects}
              onChange={(event) => {
                useBuddyAudio.setState({ effects: event.target.checked });
                if (event.target.checked) buddyChime();
              }}
            />{' '}
            Sound effects
          </label>
        </div>
      )}
      {message && (
        <p className="workspace-muted" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
