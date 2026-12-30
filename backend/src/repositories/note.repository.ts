import mongoose, { Types, isValidObjectId } from 'mongoose';
import { NoteDocument, NoteModel } from '../models/note.model';
import { Note, NoteFilter } from '../types';
import { addContext } from '../utils/AppError';
import { htmlTextPattern, plainTextPattern } from '../utils/searchPattern';

type NoteRecord = NoteDocument & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };

interface NoteFields {
  title: string;
  content: string;
}

function toNote(record: NoteRecord): Note {
  return {
    id: record._id.toString(),
    title: record.title,
    content: record.content,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// Every lookup is scoped to the owner. A note that belongs to someone else is treated as missing.
export const noteRepository = {
  async create(userId: string, fields: NoteFields): Promise<Note> {
    try {
      const created = await NoteModel.create({ userId, ...fields });
      return toNote(created.toObject());
    } catch (err) {
      throw addContext(err, 'Failed to create note');
    }
  },

  // Saves all the notes in one insert. Mongoose validates every one before writing any.
  async createMany(userId: string, notes: NoteFields[]): Promise<number> {
    try {
      const created = await NoteModel.insertMany(notes.map((fields) => ({ userId, ...fields })));
      return created.length;
    } catch (err) {
      throw addContext(err, 'Failed to create notes');
    }
  },

  async findAllByUser(userId: string, filter: NoteFilter = {}): Promise<Note[]> {
    const { search, updatedSince, oldestFirst = false } = filter;
    const direction = oldestFirst ? 1 : -1;
    try {
      const records = await NoteModel.find({
        userId,
        ...(search && { $or: [{ title: plainTextPattern(search) }, { content: htmlTextPattern(search) }] }),
        // sanitizeFilter would treat $gte as unsafe input. This date is ours, so it's marked as trusted
        ...(updatedSince && { updatedAt: mongoose.trusted({ $gte: updatedSince }) }),
      })
        // _id settles the order of notes saved in the same millisecond, such as an import
        .sort({ updatedAt: direction, _id: direction })
        .lean<NoteRecord[]>()
        .exec();
      return records.map(toNote);
    } catch (err) {
      throw addContext(err, 'Failed to list notes');
    }
  },

  async findOwned(noteId: string, userId: string): Promise<Note | null> {
    if (!isValidObjectId(noteId)) return null;
    try {
      const record = await NoteModel.findOne({ _id: noteId, userId }).lean<NoteRecord>().exec();
      return record ? toNote(record) : null;
    } catch (err) {
      throw addContext(err, `Failed to load note ${noteId}`);
    }
  },

  // With lastSeen, the note is only updated if nobody has changed it since then
  async updateOwned(noteId: string, userId: string, fields: NoteFields, lastSeen?: Date): Promise<Note | null> {
    if (!isValidObjectId(noteId)) return null;
    const filter = { _id: noteId, userId, ...(lastSeen && { updatedAt: lastSeen }) };
    try {
      const record = await NoteModel.findOneAndUpdate(filter, fields, {
        returnDocument: 'after',
        runValidators: true,
      })
        .lean<NoteRecord>()
        .exec();
      return record ? toNote(record) : null;
    } catch (err) {
      throw addContext(err, `Failed to update note ${noteId}`);
    }
  },

  async deleteOwned(noteId: string, userId: string): Promise<boolean> {
    if (!isValidObjectId(noteId)) return false;
    try {
      const result = await NoteModel.deleteOne({ _id: noteId, userId }).exec();
      return result.deletedCount === 1;
    } catch (err) {
      throw addContext(err, `Failed to delete note ${noteId}`);
    }
  },
};
