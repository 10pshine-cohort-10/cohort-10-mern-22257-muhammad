import { z } from 'zod';
import { TITLE_MAX_LENGTH } from '../models/note.model';
import { fitsMaxLength } from '../utils/validate';

// Rich text HTML. Well over any real note, and still under the 1 MB body limit
const MAX_CONTENT_LENGTH = 200_000;

// Used for both create and update. PUT replaces the whole note.
export const noteSchema = z.object({
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    .refine(fitsMaxLength(TITLE_MAX_LENGTH), `Title must be at most ${TITLE_MAX_LENGTH} characters`),
  content: z
    .string({ error: 'Content must be text' })
    .max(MAX_CONTENT_LENGTH, 'Note is too long')
    .default(''),
});

// The updatedAt the client last saw. Sending it stops a save from overwriting newer changes.
export const noteUpdateSchema = noteSchema.extend({
  updatedAt: z.iso
    .datetime({ error: 'updatedAt must be an ISO date' })
    .transform((value) => new Date(value))
    .optional(),
});

export type NoteInput = z.infer<typeof noteSchema>;
export type NoteUpdate = z.infer<typeof noteUpdateSchema>;
