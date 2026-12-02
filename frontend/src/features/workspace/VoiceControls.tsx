import { useEffect, useRef, useState } from 'react';
import { Mic, Volume2, VolumeX } from 'lucide-react';

type LocalRecognition = EventTarget & {
  processLocally: boolean;
  lang: string;
  start(): void;
  abort(): void;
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
}: {
  text: string;
  onDictate: (value: string) => void;
  onState?: (state: 'speaking' | 'listening' | undefined) => void;
  allowDictation?: boolean;
}) {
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
    const voice = synth
      ?.getVoices()
      .find((candidate) => candidate.localService && candidate.lang.startsWith('en'));
    if (!synth || !voice) {
      setMessage('An English voice is unavailable on this device. You can read the message here.');
      return;
    }
    stopSpeaking();
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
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
      recognition.current.abort();
      return;
    }
    const API = recognitionApi();
    if (!API || typeof API.available !== 'function') {
      setMessage('On-device dictation is unavailable here. You can type your reply.');
      return;
    }
    const lang = 'en-US';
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
      setMessage('On-device English dictation is unavailable. You can type your reply.');
      setListening(false);
    }
  };

  return (
    <div className="stack">
      <div className="workspace-actions">
        <button type="button" className="landing-chip" onClick={speak} disabled={muted || !text}>
          <Volume2 size={16} aria-hidden="true" /> Read aloud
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
            disabled={listening && message === 'Checking on-device dictation…'}
            onClick={() => void dictate()}
          >
            <Mic size={16} aria-hidden="true" /> {listening ? 'Stop microphone' : 'Use microphone'}
          </button>
        )}
      </div>
      {message && (
        <p className="workspace-muted" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
