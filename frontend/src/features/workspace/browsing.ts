import { z } from 'zod';

export const browsingSchema = z.object({
  target: z.number().int().min(0).max(1440),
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
