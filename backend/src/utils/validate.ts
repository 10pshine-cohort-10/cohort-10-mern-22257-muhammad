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

// zod's .max() counts characters, but Mongoose's maxlength counts UTF-16 units, where an
// emoji counts as 2. Checking the same way Mongoose does means a value that passes here
// can't fail later in the model and turn into a 500.
export function fitsMaxLength(max: number): (value: string) => boolean {
  return (value) => value.length <= max;
}
