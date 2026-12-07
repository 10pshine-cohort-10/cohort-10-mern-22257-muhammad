import { InferSchemaType, Schema, model } from 'mongoose';

// Shared with the request schema so both layers agree on the limit
export const TITLE_MAX_LENGTH = 150;

const noteSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: TITLE_MAX_LENGTH },
    // Not `required`: Mongoose treats '' as missing for required strings, and a note can be empty
    content: { type: String, default: '' },
  },
  { timestamps: true },
);

// The dashboard lists a user's notes, newest first
noteSchema.index({ userId: 1, updatedAt: -1 });

export type NoteDocument = InferSchemaType<typeof noteSchema>;

export const NoteModel = model('Note', noteSchema);
