import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthUser } from '../types';
import { AppError } from './AppError';

const ALGORITHM = 'HS256';
const INVALID_TOKEN = 'Invalid or expired token';

export function signToken(userId: string): string {
  return jwt.sign({}, env.jwtSecret, {
    subject: userId,
    algorithm: ALGORITHM,
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): AuthUser {
  let payload: string | JwtPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] });
  } catch {
    throw new AppError(INVALID_TOKEN, 401);
  }

  if (typeof payload === 'string' || !payload.sub) {
    throw new AppError(INVALID_TOKEN, 401);
  }
  return { id: payload.sub };
}
