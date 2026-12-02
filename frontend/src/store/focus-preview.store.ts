import { create } from 'zustand';
import { useRewards } from './gamification-preview.store';

type Status = 'Ready' | 'Running' | 'Paused' | 'Ended' | 'Completed';

interface FocusState {
  id: number;
  minutes: number;
  context: string;
  remaining: number;
  deadline: number | null;
  status: Status;
  configure: (minutes: number, context: string) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  end: () => void;
  reset: () => void;
  tick: () => void;
}

export const useFocus = create<FocusState>((set, get) => ({
  id: 0,
  minutes: 25,
  context: 'Mathematics',
  remaining: 1500000,
  deadline: null,
  status: 'Ready',
  configure: (minutes, context) =>
    set({ minutes, context, remaining: minutes * 60000, status: 'Ready', deadline: null }),
  start: () => {
    const { id, minutes, status } = get();
    if (status === 'Running' || status === 'Paused') return;
    const remaining = minutes * 60000;
    set({ id: id + 1, remaining, deadline: Date.now() + remaining, status: 'Running' });
  },
  pause: () => {
    get().tick();
    if (get().status === 'Running') set({ status: 'Paused', deadline: null });
  },
  resume: () => {
    if (get().status === 'Paused')
      set({ status: 'Running', deadline: Date.now() + get().remaining });
  },
  end: () => {
    get().tick();
    if (get().status === 'Running' || get().status === 'Paused')
      set({ status: 'Ended', deadline: null });
  },
  reset: () => set({ status: 'Ready', remaining: get().minutes * 60000, deadline: null }),
  tick: () => {
    const { deadline, id } = get();
    if (deadline === null) return;
    const remaining = Math.max(0, deadline - Date.now());
    if (remaining > 0) {
      set({ remaining });
      return;
    }
    set({ remaining, status: 'Completed', deadline: null });
    useRewards.getState().award('focus', String(id));
  },
}));
