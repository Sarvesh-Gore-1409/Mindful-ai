import { create } from 'zustand';
import { useFocus } from '@/store/focus-preview.store';

type Language = 'en-US' | 'en-IN' | 'hi-IN';

export const useBuddyAudio = create<{
  language: Language;
  volume: number;
  effects: boolean;
  voice: boolean;
  rate: number;
  voiceURI: string;
  microphone: boolean;
  quietPreference: 'auto' | 'quiet' | 'standard';
}>(() => ({
  language: 'en-US',
  volume: 0.45,
  effects: false,
  voice: true,
  rate: 1,
  voiceURI: '',
  microphone: true,
  quietPreference: 'auto',
}));

export function isQuiet(preference: 'auto' | 'quiet' | 'standard', focusing: boolean) {
  return preference === 'quiet' || (preference === 'auto' && focusing);
}

export function useQuietMode() {
  const preference = useBuddyAudio((state) => state.quietPreference);
  const focusing = useFocus(
    (state) => state.status === 'Running' && state.context.startsWith('Golden Study'),
  );
  return isQuiet(preference, focusing);
}

let audio: AudioContext | undefined;

export function buddyChime(complete = false) {
  const { effects, volume, quietPreference } = useBuddyAudio.getState();
  const { status, context: task } = useFocus.getState();
  if (
    isQuiet(quietPreference, status === 'Running' && task.startsWith('Golden Study')) ||
    !effects ||
    volume === 0 ||
    typeof AudioContext === 'undefined'
  )
    return;
  try {
    audio ??= new AudioContext();
    const context = audio;
    void context
      .resume()
      .then(() => {
        const start = context.currentTime;
        const notes = complete ? [659.25, 880] : [523.25];
        notes.forEach((pitch, index) => {
          const sound = context.createOscillator();
          const gain = context.createGain();
          const at = start + index * 0.065;
          sound.frequency.value = pitch;
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(0.028 * volume, at + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
          sound.connect(gain).connect(context.destination);
          sound.start(at);
          sound.stop(at + 0.18);
        });
      })
      .catch(() => undefined);
  } catch {
    // Text and voice controls work when Web Audio is unavailable.
  }
}
