import { z } from 'zod';

export const appCategories = [
  'Social media',
  'Education',
  'Entertainment',
  'Work',
  'Other',
] as const;
const appEntry = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(60),
  date: z.iso.date(),
  category: z.enum(appCategories),
  minutes: z.number().int().min(1).max(1440),
});
export type AppEntry = z.infer<typeof appEntry>;

export const browsingSchema = z.object({
  target: z.number().int().min(0).max(1440),
  apps: z.array(appEntry).max(90).optional(),
  estimates: z.record(z.string(), z.number().int().min(0).max(1440)),
  recommendation: z.enum(['pending', 'accepted', 'declined']),
  detox: z
    .object({
      targets: z.tuple([
        z.number().int().min(0).max(240),
        z.number().int().min(0).max(240),
        z.number().int().min(0).max(240),
      ]),
      completed: z.array(z.number().int().min(0).max(2)).max(3),
      paused: z.boolean(),
    })
    .optional(),
});
export const baseBrowsing: z.infer<typeof browsingSchema> = {
  target: 30,
  estimates: {},
  recommendation: 'pending',
};
