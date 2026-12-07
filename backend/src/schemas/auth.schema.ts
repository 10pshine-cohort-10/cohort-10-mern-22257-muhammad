import { z } from 'zod';
import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH } from '../models/user.model';
import { fitsMaxLength } from '../utils/validate';

// bcrypt only looks at the first 72 bytes of a password
const MAX_PASSWORD_LENGTH = 72;

const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .refine(fitsMaxLength(EMAIL_MAX_LENGTH), 'Email is too long')
  .pipe(z.email('Email is not valid'));

export const signupSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(1, 'Name is required')
    .refine(fitsMaxLength(NAME_MAX_LENGTH), 'Name is too long'),
  email,
  password: z
    .string({ error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(MAX_PASSWORD_LENGTH, `Password must be at most ${MAX_PASSWORD_LENGTH} characters`),
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
