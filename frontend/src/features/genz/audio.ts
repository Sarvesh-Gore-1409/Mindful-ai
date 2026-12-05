import { create } from 'zustand';

type Language = 'en-US' | 'en-IN' | 'hi-IN';

export const useBuddyAudio = create<{
  language: Language;
  volume: number;
  effects: boolean;
  voice: boolean;
  microphone: boolean;
}>(() => ({ language: 'en-US', volume: 0.45, effects: false, voice: true, microphone: true }));

let audio: AudioContext | undefined;

export function buddyChime(complete = false) {
  const { effects, volume } = useBuddyAudio.getState();
  if (!effects || volume === 0 || typeof AudioContext === 'undefined') return;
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
