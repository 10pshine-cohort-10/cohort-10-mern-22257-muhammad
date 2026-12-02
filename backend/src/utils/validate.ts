import { ZodType } from 'zod';
import { AppError } from './AppError';

// Parses input with a zod schema, or throws a 400 with the first problem found
export function validate<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? 'Invalid request';
    throw new AppError(message, 400);
  }
  return result.data;
}
