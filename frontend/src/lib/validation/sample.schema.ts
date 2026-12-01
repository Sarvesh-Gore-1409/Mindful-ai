import { z } from 'zod';

export const focusGoalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Goal title must be at least 3 characters')
    .max(100, 'Goal title must not exceed 100 characters'),
  dailyMinutes: z.coerce
    .number()
    .int('Daily minutes must be a whole number')
    .min(10, 'Minimum focus goal is 10 minutes')
    .max(480, 'Maximum focus goal is 480 minutes'),
});

export type FocusGoalInput = z.input<typeof focusGoalSchema>;
export type FocusGoalFormValues = z.output<typeof focusGoalSchema>;
