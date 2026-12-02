import bcrypt from 'bcryptjs';
import { userRepository } from '../repositories/user.repository';
import { LoginInput, SignupInput } from '../schemas/auth.schema';
import { AuthResult, User } from '../types';
import { AppError, addContext } from '../utils/AppError';
import { signToken } from '../utils/token';

const SALT_ROUNDS = 10;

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
      // Same message for an unknown email and a wrong password, so the response doesn't reveal which emails exist
      const passwordMatches = found ? await bcrypt.compare(input.password, found.passwordHash) : false;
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
