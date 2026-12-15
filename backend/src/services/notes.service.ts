import { noteRepository } from '../repositories/note.repository';
import { NoteInput } from '../schemas/note.schema';
import { Note } from '../types';
import { AppError, addContext } from '../utils/AppError';
import { sanitizeNoteHtml } from '../utils/sanitize';

const NOT_FOUND = 'Note not found';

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

  async list(userId: string): Promise<Note[]> {
    try {
      return await noteRepository.findAllByUser(userId);
    } catch (err) {
      throw addContext(err, 'Could not list notes');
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

  async update(userId: string, noteId: string, input: NoteInput): Promise<Note> {
    try {
      const note = await noteRepository.updateOwned(noteId, userId, cleanFields(input));
      if (!note) throw new AppError(NOT_FOUND, 404);
      return note;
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
