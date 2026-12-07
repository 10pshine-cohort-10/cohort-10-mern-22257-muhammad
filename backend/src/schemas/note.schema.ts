import { z } from 'zod';

const MAX_TITLE_LENGTH = 150;
// Rich text HTML. Well over any real note, and still under the 1 MB body limit
const MAX_CONTENT_LENGTH = 200_000;

// Used for both create and update. PUT replaces the whole note.
export const noteSchema = z.object({
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    .max(MAX_TITLE_LENGTH, `Title must be at most ${MAX_TITLE_LENGTH} characters`),
  content: z
    .string({ error: 'Content must be text' })
    .max(MAX_CONTENT_LENGTH, 'Note is too long')
    .default(''),
});

export type NoteInput = z.infer<typeof noteSchema>;
