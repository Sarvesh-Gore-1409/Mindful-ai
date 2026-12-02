import { create } from 'zustand';

export const rewards = { focus: 25, quiz: 50, offline: 15, milestone: 30, weekly: 100, game: 20 };
type Reward = keyof typeof rewards;

interface Progress {
  events: Record<string, Reward>;
  points: number;
  award: (type: Reward, id: string) => void;
}

export const useRewards = create<Progress>((set) => ({
  events: {},
  points: 0,
  award: (type, id) =>
    set((state) => {
      const key = type + ':' + id;
      if (state.events[key]) return state;
      return { events: { ...state.events, [key]: type }, points: state.points + rewards[type] };
    }),
}));
