import { create } from 'zustand';
import { localDayKey } from '@/features/workspace/timetable';
import type { RewardSnapshot } from '@/features/gamification/reward-api';

export const rewards = { focus: 25, quiz: 50, offline: 15, milestone: 30, weekly: 100, game: 20 };
type Reward = keyof typeof rewards;

interface Progress {
  events: Record<string, Reward>;
  owner?: string;
  snapshot?: RewardSnapshot;
  rewardStatus?: 'loading' | 'ready' | 'error';
  timerError?: string;
  points: number;
  milestoneDays: Record<string, string>;
  focusSessions: Record<string, { day: string; minutes: number }>;
  award: (type: Reward, id: string, focusMinutes?: number) => void;
}

export const useRewards = create<Progress>((set) => ({
  events: {},
  owner: undefined,
  snapshot: undefined,
  rewardStatus: undefined,
  timerError: undefined,
  points: 0,
  milestoneDays: {},
  focusSessions: {},
  award: (type, id, focusMinutes) =>
    set((state) => {
      const key = type + ':' + id;
      if (state.events[key]) return state;
      return {
        events: { ...state.events, [key]: type },
        milestoneDays:
          type === 'milestone'
            ? { ...state.milestoneDays, [key]: localDayKey(new Date()) }
            : state.milestoneDays,
        points: state.owner ? state.points : state.points + rewards[type],
        focusSessions:
          type === 'focus' && focusMinutes !== undefined
            ? {
                ...state.focusSessions,
                [key]: { day: localDayKey(new Date()), minutes: focusMinutes },
              }
            : state.focusSessions,
      };
    }),
}));
