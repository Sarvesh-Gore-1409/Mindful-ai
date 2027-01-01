import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { useBuddyAudio, buddyChime, useQuietMode } from '@/features/genz/audio';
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

export type VoiceHandle = {
  speak: (message: string) => void;
  stop: () => void;
  dictate: () => void;
};

export function VoiceControls({
  text,
  onDictate,
  onState,
  allowDictation = true,
  buddy = false,
  controls,
  onFeedback,
}: {
  text: string;
  onDictate: (value: string) => void;
  onState?: (state: 'speaking' | 'listening' | undefined) => void;
  allowDictation?: boolean;
  buddy?: boolean;
  controls?: Ref<VoiceHandle>;
  onFeedback?: (message: string) => void;
}) {
  const prefs = useBuddyAudio();
  const quiet = useQuietMode();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!buddy || !window.speechSynthesis) return;
    const synthesis = window.speechSynthesis;
    const sync = () => setVoices(synthesis.getVoices().filter((voice) => voice.localService));
    sync();
    synthesis.addEventListener?.('voiceschanged', sync);
    return () => synthesis.removeEventListener?.('voiceschanged', sync);
  }, [buddy]);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (message) onFeedback?.(message);
  }, [message, onFeedback]);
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

  useEffect(() => {
    if (buddy && quiet && utterance.current) window.speechSynthesis?.cancel();
  }, [buddy, quiet]);

  const stopSpeaking = () => {
    if (utterance.current) window.speechSynthesis?.cancel();
    utterance.current = null;
    onState?.(undefined);
  };
  const speak = (message = text) => {
    if (buddy && quiet) {
      setMessage('Quiet mode is active. The message is available in text.');
      return;
    }
    if (muted || !message || (buddy && (!prefs.voice || prefs.volume === 0))) {
      setMessage('Turn on voice playback to hear this message.');
      return;
    }
    const synth = window.speechSynthesis;
    const language = buddy ? prefs.language : 'en-US';
    const available = synth?.getVoices().filter((candidate) => candidate.localService) ?? [];
    const voice =
      (buddy ? available.find((candidate) => candidate.voiceURI === prefs.voiceURI) : undefined) ??
      available.find((candidate) => candidate.lang === language) ??
      available.find((candidate) => candidate.lang.startsWith(language.slice(0, 2)));
    if (!synth || !voice) {
      setMessage(
        'A local voice for this language is unavailable. The full message is shown in text.',
      );
      return;
    }
    stopSpeaking();
    const line = new SpeechSynthesisUtterance(message);
    line.voice = voice;
    line.lang = voice.lang;
    if (buddy) {
      line.volume = prefs.volume;
      line.rate = prefs.rate;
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
    if (!allowDictation || (buddy && !prefs.microphone)) {
      setMessage('Enable the microphone in voice settings to dictate.');
      return;
    }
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

  useImperativeHandle(controls, () => ({
    speak,
    stop: stopSpeaking,
    dictate: () => void dictate(),
  }));

  return (
    <div className="stack">
      <div className="workspace-actions">
        <button
          type="button"
          className="landing-chip"
          onClick={() => speak()}
          disabled={muted || !text || (buddy && (quiet || !prefs.voice || prefs.volume === 0))}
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
                useBuddyAudio.setState({
                  language: event.target.value as typeof prefs.language,
                  voiceURI: '',
                });
              }}
            >
              <option value="en-US">English</option>
              <option value="en-IN">Hinglish (Indian English)</option>
              <option value="hi-IN">Hindi</option>
            </select>
          </label>
          {voices.length > 0 && (
            <label>
              Voice
              <select
                aria-label="Voice"
                value={prefs.voiceURI}
                onChange={(e) => {
                  stopSpeaking();
                  useBuddyAudio.setState({ voiceURI: e.target.value });
                }}
              >
                <option value="">Automatic</option>
                {voices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Speech rate{' '}
            <input
              aria-label="Speech rate"
              type="range"
              min="0.65"
              max="1.45"
              step="0.05"
              value={prefs.rate}
              onChange={(e) => {
                stopSpeaking();
                useBuddyAudio.setState({ rate: Number(e.target.value) });
              }}
            />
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
