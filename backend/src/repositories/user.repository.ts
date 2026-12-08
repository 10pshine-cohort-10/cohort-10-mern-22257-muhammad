import { Types, isValidObjectId } from 'mongoose';
import { UserDocument, UserModel } from '../models/user.model';
import { User, UserWithPassword } from '../types';
import { AppError, addContext } from '../utils/AppError';

const DUPLICATE_KEY_ERROR = 11000;

type UserRecord = UserDocument & { _id: Types.ObjectId; createdAt: Date };

interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
}

function toUser(record: UserRecord): User {
  return {
    id: record._id.toString(),
    name: record.name,
    email: record.email,
    createdAt: record.createdAt,
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: unknown }).code === DUPLICATE_KEY_ERROR;
}

export const userRepository = {
  async create(data: NewUser): Promise<User> {
    try {
      const created = await UserModel.create(data);
      return toUser(created.toObject());
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        throw new AppError('An account with this email already exists', 409);
      }
      throw addContext(err, 'Failed to create user');
    }
  },

  async findByEmailWithPassword(email: string): Promise<UserWithPassword | null> {
    try {
      const record = await UserModel.findOne({ email }).select('+passwordHash').lean<UserRecord>().exec();
      return record ? { ...toUser(record), passwordHash: record.passwordHash } : null;
    } catch (err) {
      throw addContext(err, 'Failed to look up user by email');
    }
  },

  async findById(id: string): Promise<User | null> {
    if (!isValidObjectId(id)) return null;
    try {
      const record = await UserModel.findById(id).lean<UserRecord>().exec();
      return record ? toUser(record) : null;
    } catch (err) {
      throw addContext(err, `Failed to look up user ${id}`);
    }
  },
};
