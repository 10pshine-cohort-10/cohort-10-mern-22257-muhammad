import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/user.repository';
import { LoginInput, SignupInput } from '../schemas/auth.schema';
import { AuthResult, User } from '../types';
import { AppError, addContext } from '../utils/AppError';
import { signToken } from '../utils/token';

const SALT_ROUNDS = 10;
// Checked against when the email is unknown, so a failed login takes about the same
// time whether or not the account exists
const DUMMY_HASH = bcrypt.hashSync(randomUUID(), SALT_ROUNDS);

export const authService = {
  async signup(input: SignupInput): Promise<AuthResult> {
    try {
      const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
      const user = await userRepository.create({ name: input.name, email: input.email, passwordHash });
      return { user, token: signToken(user.id) };
    } catch (err) {
      throw addContext(err, 'Signup failed');
    }
  },

  async login(input: LoginInput): Promise<AuthResult> {
    try {
      const found = await userRepository.findByEmailWithPassword(input.email);
      // Same message, and the same bcrypt work, for an unknown email and a wrong password,
      // so neither the response nor its timing reveals which emails exist
      const passwordMatches = await bcrypt.compare(input.password, found?.passwordHash ?? DUMMY_HASH);
      if (!found || !passwordMatches) {
        throw new AppError('Invalid email or password', 401);
      }

      const { passwordHash: _passwordHash, ...user } = found;
      return { user, token: signToken(user.id) };
    } catch (err) {
      throw addContext(err, 'Login failed');
    }
  },

  async getCurrentUser(userId: string): Promise<User> {
    try {
      const user = await userRepository.findById(userId);
      if (!user) {
        // The token is fine but the account no longer exists
        throw new AppError('Invalid or expired token', 401);
      }
      return user;
    } catch (err) {
      throw addContext(err, 'Could not load the current user');
    }
  },
};
