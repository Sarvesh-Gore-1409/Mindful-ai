import { zodResolver } from '@hookform/resolvers/zod';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it, vi } from 'vitest';
import {
  focusGoalSchema,
  type FocusGoalFormValues,
  type FocusGoalInput,
} from '@/lib/validation/sample.schema';

function SampleGoalForm({ onValidSubmit }: { onValidSubmit: (data: FocusGoalFormValues) => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FocusGoalInput, unknown, FocusGoalFormValues>({
    resolver: zodResolver(focusGoalSchema),
    defaultValues: { title: '', dailyMinutes: 60 },
  });

  return (
    <form onSubmit={handleSubmit(onValidSubmit)} noValidate>
      <label htmlFor="goal-title">Goal Title</label>
      <input id="goal-title" {...register('title')} />
      {errors.title ? <p role="alert">{errors.title.message}</p> : null}

      <label htmlFor="goal-minutes">Daily Minutes</label>
      <input id="goal-minutes" type="number" {...register('dailyMinutes')} />
      {errors.dailyMinutes ? <p role="alert">{errors.dailyMinutes.message}</p> : null}

      <button type="submit">Save Goal</button>
    </form>
  );
}

describe('React Hook Form + Zod validation', () => {
  it('displays validation errors for invalid inputs', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SampleGoalForm onValidSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /Save Goal/i }));

    expect(
      await screen.findByText(/Goal title must be at least 3 characters/i),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid parsed form values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SampleGoalForm onValidSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/Goal Title/i), 'Deep Work');
    await user.click(screen.getByRole('button', { name: /Save Goal/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      { title: 'Deep Work', dailyMinutes: 60 },
      expect.anything(),
    );
  });
});
