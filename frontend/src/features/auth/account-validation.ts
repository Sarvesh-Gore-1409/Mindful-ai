import { z } from 'zod';

const credentialsSchema = z.object({
  email: z.email('Enter a valid email address.').max(254),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      'Enter a password of 72 UTF-8 bytes or fewer.',
    ),
});

export const nameLoginSchema = credentialsSchema.pick({ password: true }).extend({
  identifier: z
    .string()
    .trim()
    .min(1, 'Enter your full name.')
    .max(80, 'Use 80 characters or fewer.'),
});

export const emailLoginSchema = nameLoginSchema.extend({
  identifier: z.string().trim().pipe(z.email('Enter a valid email address.').max(254)),
});

const newPasswordSchema = z
  .string()
  .min(12, 'Use at least 12 characters.')
  .refine(
    (value) => new TextEncoder().encode(value).length <= 72,
    'Enter a password of 72 UTF-8 bytes or fewer.',
  );

export const recoveryEmailSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address.').max(254)),
});

export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema.refine((value) => value.trim().length > 0, 'Enter a password.'),
    confirm: z.string(),
  })
  .refine(({ password, confirm }) => password === confirm, {
    path: ['confirm'],
    message: 'Passwords must match.',
  });

export const registrationSchema = credentialsSchema
  .extend({
    nickname: z
      .string()
      .trim()
      .min(1, 'Enter your preferred name.')
      .max(80, 'Use 80 characters or fewer.'),
    password: newPasswordSchema,
    confirm: z.string(),
    eligible: z.boolean().refine(Boolean, 'Confirm that you’re 18 or older to continue.'),
    agreed: z.boolean().refine(Boolean, 'Accept the terms and privacy notice to continue.'),
  })
  .refine(({ password, confirm }) => password === confirm, {
    path: ['confirm'],
    message: 'Passwords must match.',
  });
