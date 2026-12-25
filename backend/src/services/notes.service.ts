import { noteRepository } from '../repositories/note.repository';
import { NoteInput, NoteQuery, NoteUpdate } from '../schemas/note.schema';
import { ExportedNote, Note } from '../types';
import { AppError, addContext } from '../utils/AppError';
import { sanitizeNoteHtml } from '../utils/sanitize';

const NOT_FOUND = 'Note not found';

// "today" starts at midnight in the server's time zone, the others count back from now
function periodStart(period: NonNullable<NoteQuery['period']>): Date {
  const start = new Date();
  if (period === 'today') {
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - (period === '7d' ? 7 : 30));
  }
  return start;
}

function cleanFields(input: NoteInput): NoteInput {
  return { title: input.title, content: sanitizeNoteHtml(input.content) };
}

export const notesService = {
  async create(userId: string, input: NoteInput): Promise<Note> {
    try {
      return await noteRepository.create(userId, cleanFields(input));
    } catch (err) {
      throw addContext(err, 'Could not create the note');
    }
  },

  async list(userId: string, query: NoteQuery): Promise<Note[]> {
    try {
      return await noteRepository.findAllByUser(userId, {
        search: query.q,
        updatedSince: query.period && periodStart(query.period),
        oldestFirst: query.sort === 'oldest',
      });
    } catch (err) {
      throw addContext(err, 'Could not list notes');
    }
  },

  async exportAll(userId: string): Promise<ExportedNote[]> {
    try {
      const notes = await noteRepository.findAllByUser(userId);
      return notes.map(({ id: _id, ...note }) => note);
    } catch (err) {
      throw addContext(err, 'Could not export notes');
    }
  },

  async importAll(userId: string, inputs: NoteInput[]): Promise<number> {
    try {
      // An export lists the newest note first. Saving in reverse keeps that order on the dashboard
      return await noteRepository.createMany(userId, inputs.map(cleanFields).reverse());
    } catch (err) {
      throw addContext(err, 'Could not import notes');
    }
  },

  async get(userId: string, noteId: string): Promise<Note> {
    try {
      const note = await noteRepository.findOwned(noteId, userId);
      if (!note) throw new AppError(NOT_FOUND, 404);
      return note;
    } catch (err) {
      throw addContext(err, 'Could not load the note');
    }
  },

  async update(userId: string, noteId: string, input: NoteUpdate): Promise<Note> {
    try {
      const note = await noteRepository.updateOwned(noteId, userId, cleanFields(input), input.updatedAt);
      if (note) return note;

      // Nothing matched: either the note is gone, or it's a newer version than the one being edited
      if (input.updatedAt && (await noteRepository.findOwned(noteId, userId))) {
        throw new AppError('This note was changed somewhere else after you opened it. Copy your changes, then open the note again', 409);
      }
      throw new AppError(NOT_FOUND, 404);
    } catch (err) {
      throw addContext(err, 'Could not update the note');
    }
  },

  async remove(userId: string, noteId: string): Promise<void> {
    try {
      const deleted = await noteRepository.deleteOwned(noteId, userId);
      if (!deleted) throw new AppError(NOT_FOUND, 404);
    } catch (err) {
      throw addContext(err, 'Could not delete the note');
    }
  },
};
