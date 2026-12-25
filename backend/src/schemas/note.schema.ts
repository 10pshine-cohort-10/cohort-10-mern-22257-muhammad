import { z } from 'zod';
import { TITLE_MAX_LENGTH } from '../models/note.model';
import { AppError } from '../utils/AppError';
import { fitsMaxLength, validate } from '../utils/validate';

// Rich text HTML. Well over any real note, and still under the 1 MB body limit
export const MAX_CONTENT_LENGTH = 200_000;
const MAX_SEARCH_LENGTH = 100;
const MAX_IMPORT_NOTES = 1000;

// Used for create, update and each imported note. PUT replaces the whole note.
export const noteSchema = z.object(
  {
    title: z
      .string({ error: 'Title is required' })
      .trim()
      .min(1, 'Title is required')
      .refine(fitsMaxLength(TITLE_MAX_LENGTH), `Title must be at most ${TITLE_MAX_LENGTH} characters`),
    content: z
      .string({ error: 'Content must be text' })
      .max(MAX_CONTENT_LENGTH, 'Note is too long')
      .default(''),
  },
  { error: 'A note must be an object with a title and content' },
);

export const noteQuerySchema = z.object({
  q: z
    .string({ error: 'Search must be a single text value' })
    .trim()
    .max(MAX_SEARCH_LENGTH, `Search must be at most ${MAX_SEARCH_LENGTH} characters`)
    // MongoDB can't store a null byte in a regex and would fail with a 500
    .refine((value) => !value.includes('\0'), 'Search contains an invalid character')
    .optional(),
  period: z.enum(['today', '7d', '30d'], { error: 'Period must be today, 7d or 30d' }).optional(),
  sort: z.enum(['newest', 'oldest'], { error: 'Sort must be newest or oldest' }).default('newest'),
});

// The updatedAt the client last saw. Sending it stops a save from overwriting newer changes.
export const noteUpdateSchema = noteSchema.extend({
  updatedAt: z.iso
    .datetime({ error: 'updatedAt must be an ISO date' })
    .transform((value) => new Date(value))
    .optional(),
});

const importFileSchema = z.object(
  {
    notes: z
      .array(z.unknown(), { error: 'The file must contain a list of notes' })
      .min(1, 'The file has no notes to import')
      .max(MAX_IMPORT_NOTES, `You can import at most ${MAX_IMPORT_NOTES} notes at a time`),
  },
  { error: 'The file must contain a list of notes' },
);

export type NoteInput = z.infer<typeof noteSchema>;
export type NoteUpdate = z.infer<typeof noteUpdateSchema>;
export type NoteQuery = z.infer<typeof noteQuerySchema>;

// Checks every note before any is saved, and says which one is wrong
export function parseImportFile(body: unknown): NoteInput[] {
  const { notes } = validate(importFileSchema, body);
  return notes.map((item, index) => {
    const result = noteSchema.safeParse(item);
    if (!result.success) {
      throw new AppError(`Note ${index + 1}: ${result.error.issues[0].message}`, 400);
    }
    return result.data;
  });
}
