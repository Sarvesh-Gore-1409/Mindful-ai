import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ArcadeGate } from '@/features/genz/arcade/ArcadeGate';

const { control } = vi.hoisted(() => ({ control: vi.fn() }));
vi.mock('@/features/genz/arcade/allowance', () => ({
  formatAllowance: String,
  useArcadeAccess: () => ({
    data: { unlocked: true, remainingMs: 200, occupied: false },
    demo: false,
    control,
  }),
}));

afterEach(() => vi.useRealTimers());

it('unmounts the game when the cap expires and releases its lease', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
  control.mockResolvedValue({ active: true, remainingMs: 200, leaseMs: 200 });
  render(
    <MemoryRouter>
      <ArcadeGate>{() => <p>Live game</p>}</ArcadeGate>
    </MemoryRouter>,
  );
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Begin timed play' })));
  expect(screen.getByText('Live game')).toBeInTheDocument();
  await act(async () => vi.advanceTimersByTimeAsync(200));
  expect(screen.queryByText('Live game')).not.toBeInTheDocument();
  expect(control).toHaveBeenCalledWith('STOP', expect.any(String));
});
