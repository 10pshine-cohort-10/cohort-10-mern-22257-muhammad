import { InferSchemaType, Schema, model } from 'mongoose';

// Shared with the request schemas so both layers agree on the limits
export const NAME_MAX_LENGTH = 100;
export const EMAIL_MAX_LENGTH = 255;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: NAME_MAX_LENGTH },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: EMAIL_MAX_LENGTH },
    // Left out of query results unless a query asks for it with select('+passwordHash')
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

export type UserDocument = InferSchemaType<typeof userSchema>;

export const UserModel = model('User', userSchema);
